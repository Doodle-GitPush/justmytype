import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/gsap';
import { cn } from '@/lib/utils';

// 8×8 Bayer matrix, as thresholds from 0 to 255.
const BAYER = (() => {
  let m = [[0]];
  while (m.length < 8) {
    const n = m.length;
    m = Array.from({ length: n * 2 }, (_, y) => Array.from({ length: n * 2 }, (_, x) => 4 * m[y % n][x % n] + [[0, 2], [3, 1]][y < n ? 0 : 1][x < n ? 0 : 1]));
  }
  return Uint8Array.from(m.flat(), (v) => ((v + 0.5) / 64) * 255);
})();

const FPS = 16;
const GLOW = 150; // px, how far the pointer's light reaches

/**
 * A picture redrawn in one ink, as ordered dither, live.
 *
 * It develops out of the page when it first comes into view, its tones drift
 * like weather, and the pointer carries a light over it. The ink is the
 * element's own text colour; the paper is whatever's behind. On dark (or
 * with `negative`) the dots are the light instead of the shade.
 *
 * pixel   size of a dot, in px
 * focus   [x, y] 0–1, what to keep when the picture is cropped to fit
 * fade    { top, bottom } share of the height that melts into the page
 */
export default function Dither({ src, className, pixel = 2, focus = [0.5, 0.5], fade = {}, negative = false }) {
  const ref = useRef(null);
  const [fx, fy] = focus;
  const { top = 0, bottom = 0 } = fade;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const still = prefersReducedMotion();
    const img = new Image();
    let tones = null, out = null, w = 0, h = 0;
    let raf = 0, last = 0, seen = 0, visible = false, alive = true;
    const light = { x: -999, y: -999, tx: 0, ty: 0, on: 0, want: 0 };

    // The picture at one value per dot, cropped to cover.
    const lay = () => {
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      if (!img.naturalWidth || !cw || !ch) return;
      w = Math.ceil(cw / pixel); h = Math.ceil(ch / pixel);
      canvas.width = w; canvas.height = h;
      const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const sw = w / k, sh = h / k;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (img.naturalWidth - sw) * fx, (img.naturalHeight - sh) * fy, sw, sh, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);
      tones = new Float32Array(w * h);
      for (let i = 0; i < tones.length; i += 1) tones[i] = data[i * 4];
      out = ctx.createImageData(w, h);
      paint(performance.now());
    };

    const paint = (now) => {
      if (!tones) return;
      const asLight = negative || document.documentElement.classList.contains('dark');
      const [r, g, b] = (getComputedStyle(canvas).color.match(/[\d.]+/g) ?? [0, 0, 0]).map(Number);
      const ink = (255 << 24) | (b << 16) | (g << 8) | r;
      const px = new Uint32Array(out.data.buffer);
      const t = still ? 0 : now / 1000;
      const age = still ? 9 : seen ? (now - seen) / 1000 : 0;
      const paper = asLight ? 0 : 255;

      // Weather, cheaply: slow waves along each axis, added together.
      const wx = new Float32Array(w), wy = new Float32Array(h);
      if (!still) {
        for (let x = 0; x < w; x += 1) wx[x] = 7 * Math.sin(x * 0.021 + t * 0.5) + 5 * Math.sin(x * 0.047 - t * 0.31);
        for (let y = 0; y < h; y += 1) wy[y] = 7 * Math.sin(y * 0.033 - t * 0.42) + 4 * Math.sin(y * 0.071 + t * 0.6);
      }
      light.x += (light.tx - light.x) * 0.22; light.y += (light.ty - light.y) * 0.22;
      light.on += (light.want - light.on) * 0.14;
      const reach = GLOW / pixel, r2 = reach * reach, lx = light.x / pixel, ly = light.y / pixel;

      for (let y = 0; y < h; y += 1) {
        const fy01 = y / h;
        let melt = 0;
        if (top && fy01 < top) melt = 1 - fy01 / top;
        if (bottom && fy01 > 1 - bottom) melt = Math.max(melt, 1 - (1 - fy01) / bottom);
        melt *= melt * (3 - 2 * melt);
        const dy2 = (y - ly) ** 2;
        for (let x = 0; x < w; x += 1) {
          const i = y * w + x;
          let v = tones[i] + wx[x] + wy[y];
          if (light.on > 0.01) {
            const d2 = (x - lx) ** 2 + dy2;
            if (d2 < r2) v += 120 * light.on * (1 - d2 / r2) ** 2;
          }
          // Develops from the bottom up, unevenly.
          const come = Math.min(1, Math.max(0, age * 0.95 - (1 - fy01) * 0.55 - BAYER[((y >> 3) & 7) * 8 + ((x >> 3) & 7)] / 900));
          const gone = Math.max(melt, 1 - come);
          v += (paper - v) * gone;
          const limit = BAYER[(y & 7) * 8 + (x & 7)];
          px[i] = (asLight ? v > limit : v < limit) ? ink : 0;
        }
      }
      ctx.putImageData(out, 0, 0);
    };

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS - 2) return;
      last = now;
      paint(now);
    };
    const run = () => { cancelAnimationFrame(raf); if (visible && !still && tones) raf = requestAnimationFrame(loop); };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !seen && tones) seen = performance.now();
      run();
    }, { threshold: 0.05 });
    const ro = new ResizeObserver(lay);
    const theme = new MutationObserver(() => requestAnimationFrame((now) => paint(now)));
    img.onload = () => {
      if (!alive) return;
      lay();
      if (visible && !seen) seen = performance.now();
      run();
    };
    img.src = src;
    io.observe(canvas);
    ro.observe(canvas);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    // Listened for on the section around it, so words on top don't block it.
    const area = canvas.closest('section') ?? canvas;
    const move = (e) => {
      if (e.pointerType !== 'mouse') return;
      const rect = canvas.getBoundingClientRect();
      light.tx = e.clientX - rect.left; light.ty = e.clientY - rect.top;
      if (!light.want) { light.x = light.tx; light.y = light.ty; }
      light.want = 1;
    };
    const leave = () => { light.want = 0; };
    if (!still) { area.addEventListener('pointermove', move); area.addEventListener('pointerleave', leave); }

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect(); theme.disconnect();
      area.removeEventListener('pointermove', move); area.removeEventListener('pointerleave', leave);
    };
  }, [src, pixel, fx, fy, top, bottom, negative]);

  return <canvas ref={ref} aria-hidden="true" className={cn('block w-full h-full [image-rendering:pixelated]', className)} />;
}
