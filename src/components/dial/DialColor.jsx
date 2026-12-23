import { useEffect, useRef, useState } from 'react';
import { Check, Pipette, RotateCcw } from 'lucide-react';
import { contrastOn, hexToHsv, hexToRgb, hsvToHex, readHex, rgbToHex } from '../../lib/color';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { FOCUS, letGo, ROW } from './row';

const PRESETS = [
  '#0a0a0a', '#6b7280', '#b8bcc4', '#ffffff', '#e5361f', '#f97316', '#f5b80b',
  '#3f9b46', '#0f766e', '#0ea5e9', '#2348e8', '#6d3bea', '#c02fc9', '#ec4886', '#7a3e1d',
];

const RECENT_KEY = 'jmt:recent-colours';
const readRecent = () => {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]').map((c) => readHex(String(c))).filter(Boolean).slice(0, 8); } catch { return []; }
};
const remember = (hex) => {
  if (!hex || PRESETS.includes(hex)) return;
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([hex, ...readRecent().filter((c) => c !== hex)].slice(0, 8))); } catch { /* a nicety */ }
};

/** What `automatic` comes out as, and what it sits on, in this theme. */
const readTheme = () => {
  const { color, backgroundColor } = getComputedStyle(document.body);
  const rgb = (c, fallback) => {
    const n = c.startsWith('rgb') ? c.match(/[\d.]+/g).slice(0, 3).map(Number) : null;
    return n?.length === 3 ? n : fallback;
  };
  return { ink: rgb(color, [10, 10, 10]), page: rgb(backgroundColor, [241, 241, 241]) };
};

const clamp01 = (n) => Math.min(1, Math.max(0, n));

// Markers stop this far short of the edges, so they're never cut off.
const INSET = 10;
const place = (n) => `calc(${INSET}px + (100% - ${INSET * 2}px) * ${n})`;

/** Follow the pointer over an element as 0–1 across and down. */
const usePad = (onMove) => {
  const [dragging, setDragging] = useState(false);
  const report = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    onMove(clamp01((e.clientX - r.left - INSET) / (r.width - INSET * 2)), clamp01((e.clientY - r.top - INSET) / (r.height - INSET * 2)));
  };
  return {
    dragging,
    handlers: {
      onPointerDown: (e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); report(e); },
      onPointerMove: (e) => { if (dragging) report(e); },
      onPointerUp: () => setDragging(false),
      onPointerCancel: () => setDragging(false),
    },
  };
};

/** Arrow keys as a step across and down; Shift goes ten times as far. */
const arrows = (move) => (e) => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!d) return;
  e.preventDefault();
  e.stopPropagation();
  move(d[0] * (e.shiftKey ? 10 : 1), d[1] * (e.shiftKey ? 10 : 1));
};

const THUMB = 'absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-white shadow-[0_0_0_1px_rgb(0_0_0/0.25),0_2px_6px_rgb(0_0_0/0.3)] pointer-events-none';
const GLIDE = 'motion-safe:transition-[left,top] duration-200 ease-out';

function Swatch({ hex, on, onPick, name = hex.toUpperCase() }) {
  const light = hex && contrastOn([255, 255, 255], hexToRgb(hex)) < 2;
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={on}
      title={name}
      onClick={(e) => { onPick(hex); letGo(e); }}
      className={cn('relative aspect-square rounded-[8px] flex items-center justify-center ring-1 ring-inset ring-foreground/15 transition-[scale] duration-150 hover:scale-110 active:scale-95', FOCUS, light ? 'text-black' : 'text-white')}
      style={hex ? { backgroundColor: hex } : { background: 'linear-gradient(135deg, #0a0a0a 50%, #fff 50%)' }}
    >
      {on && (hex
        ? <Check size={12} strokeWidth={3} />
        : <span className="w-4 h-4 rounded-full bg-white text-black ring-1 ring-black/20 flex items-center justify-center"><Check size={10} strokeWidth={3.5} /></span>)}
    </button>
  );
}

/** The picker itself. Mounted only while open, so it starts from the current colour. */
function ColorPanel({ value, onChange, alpha, auto }) {
  const [theme] = useState(readTheme);
  const shown = value ?? rgbToHex(theme.ink);
  // Hue and saturation live here, not in the hex: black has neither, and
  // the picker shouldn't forget where you were when you pass through it.
  const [hsv, setHsv] = useState(() => hexToHsv(shown));
  const [draft, setDraft] = useState(null);
  const [recent] = useState(readRecent);

  const latest = useRef(value);
  useEffect(() => { latest.current = value; }, [value]);
  useEffect(() => () => remember(latest.current), []);

  const mix = (patch) => {
    const next = { ...hsv, ...patch };
    setHsv(next);
    onChange(hsvToHex(next));
  };
  const pick = (hex) => {
    // Greys have no hue of their own; keep the one on the slider.
    const next = hexToHsv(hex ?? rgbToHex(theme.ink));
    setHsv(next.s ? next : { ...next, h: hsv.h });
    onChange(hex);
  };
  const turn = (h) => {
    // From automatic, any hue would still be black or white: start vivid.
    if (value === undefined && (hsv.s < 0.05 || hsv.v < 0.05)) mix({ h, s: 0.85, v: 0.9 });
    else mix({ h });
  };

  const plane = usePad((x, y) => mix({ s: x, v: 1 - y }));
  const hue = usePad((x) => turn(x * 359.9));

  const typed = (keep) => {
    const hex = keep && draft !== null && readHex(draft);
    setDraft(null);
    if (hex) pick(hex);
  };
  const dropper = async () => {
    try { pick((await new window.EyeDropper().open()).sRGBHex.toLowerCase()); } catch { /* cancelled */ }
  };

  const ratio = contrastOn(hexToRgb(shown), theme.page, alpha);
  const grade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'Large text only' : 'Hard to read';

  return (
    <div className="flex flex-col gap-1.5">
      <div
        {...plane.handlers}
        role="slider"
        tabIndex={0}
        aria-label="Saturation and brightness"
        aria-valuenow={Math.round(hsv.s * 100)}
        aria-valuetext={`Saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
        onKeyDown={arrows((x, y) => mix({ s: clamp01(hsv.s + x / 100), v: clamp01(hsv.v - y / 100) }))}
        className={cn('relative h-[148px] rounded-xl cursor-crosshair touch-none select-none', FOCUS)}
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))` }}
      >
        <span className={cn(THUMB, 'w-[18px] h-[18px]', !plane.dragging && GLIDE)} style={{ left: place(hsv.s), top: place(1 - hsv.v), backgroundColor: hsvToHex(hsv) }} />
      </div>

      <div
        {...hue.handlers}
        role="slider"
        tabIndex={0}
        aria-label="Hue"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        onKeyDown={arrows((x, y) => turn((hsv.h + (x - y) + 360) % 360))}
        className={cn('relative h-5 my-0.5 rounded-full cursor-ew-resize touch-none select-none', FOCUS)}
        style={{ background: 'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)' }}
      >
        <span className={cn(THUMB, 'top-1/2 w-5 h-5', !hue.dragging && GLIDE)} style={{ left: place(hsv.h / 360), backgroundColor: `hsl(${hsv.h} 100% 50%)` }} />
      </div>

      <div className="flex gap-1.5">
        <label className={cn(ROW, 'flex-1 min-w-0 flex items-center gap-2 pl-3 pr-2 cursor-text focus-within:ring-1 focus-within:ring-inset focus-within:ring-foreground/25')}>
          <span className="text-foreground/70">Hex</span>
          <input
            type="text"
            spellCheck={false}
            autoComplete="off"
            aria-label="Colour hex"
            value={draft ?? shown.toUpperCase()}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={(e) => e.target.select()}
            onBlur={() => typed(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { typed(true); e.currentTarget.select(); }
              if (e.key === 'Escape' && draft !== null) { e.preventDefault(); e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); typed(false); }
            }}
            className="flex-1 min-w-0 bg-transparent text-right text-foreground tabular-nums outline-none"
          />
        </label>
        {'EyeDropper' in window && (
          <button type="button" onClick={dropper} aria-label="Pick from the screen" title="Pick from the screen" className={cn(ROW, FOCUS, 'w-9 shrink-0 flex items-center justify-center text-foreground/70 hover:text-foreground hover:bg-foreground/10 transition-colors')}>
            <Pipette size={14} />
          </button>
        )}
      </div>

      <div role="group" aria-label="Colours" className="grid grid-cols-8 gap-1.5 pt-0.5">
        {auto && <Swatch name="Automatic — black on light, white on dark" on={value === undefined} onPick={() => pick(undefined)} />}
        {PRESETS.map((c) => <Swatch key={c} hex={c} on={value === c} onPick={pick} />)}
      </div>
      {recent.length > 0 && (
        <div role="group" aria-label="Recent colours" className="flex flex-col gap-1.5">
          <span className="text-[10px] font-medium text-muted-foreground pt-0.5">Recent</span>
          <div className="grid grid-cols-8 gap-1.5">
            {recent.map((c) => <Swatch key={c} hex={c} on={value === c} onPick={pick} />)}
          </div>
        </div>
      )}

      {auto && <div className="flex items-center gap-2 px-1.5 pt-1 pb-0.5 text-[11px] text-foreground/60" title="How clearly the text stands out from the page (WCAG)">
        <span className="flex-1">Contrast</span>
        <span className="tabular-nums">{ratio.toFixed(1)}</span>
        <span className={cn('px-1.5 rounded-md leading-[18px] font-medium', ratio >= 4.5 ? 'bg-foreground text-background' : 'ring-1 ring-inset ring-foreground/25 text-foreground')}>{grade}</span>
      </div>}
    </div>
  );
}

/**
 * A colour row that opens the picker. `undefined` means automatic — black on
 * light, white on dark. `alpha` is the text's opacity, for the contrast.
 * Without `auto` there's always a colour, and no page to contrast it with.
 */
export default function DialColor({ label, value, onChange, alpha = 1, auto = true }) {
  return (
    <Popover>
      <div className={cn(ROW, 'group relative flex items-center gap-1.5 pl-3 pr-[7px] transition-colors hover:bg-foreground/10 has-[[data-state=open]]:bg-foreground/10')}>
        <PopoverTrigger asChild>
          <button type="button" aria-label={`${label}: ${value ? value.toUpperCase() : 'automatic'}`} className={cn('absolute inset-0 rounded-xl', FOCUS)} />
        </PopoverTrigger>
        <span className="flex-1 min-w-0 truncate text-foreground/70 pointer-events-none">{label}</span>
        {auto && value && (
          <button type="button" onClick={(e) => { onChange(undefined); letGo(e); }} aria-label={`Back to automatic ${label.toLowerCase()}`} title="Back to automatic" className={cn('relative w-6 h-6 rounded-md flex items-center justify-center text-foreground/50 hover:text-foreground hover:bg-foreground/10', FOCUS)}>
            <RotateCcw size={11} />
          </button>
        )}
        <span className="text-foreground/70 group-hover:text-foreground tabular-nums pointer-events-none">{value ? value.toUpperCase() : 'Auto'}</span>
        <span className={cn('shrink-0 w-[22px] h-[22px] rounded-[7px] ring-1 ring-inset ring-foreground/15 pointer-events-none', !value && 'bg-foreground')} style={{ backgroundColor: value }} />
      </div>
      <PopoverContent
        align="end"
        sideOffset={6}
        collisionPadding={12}
        className="z-[120] w-[262px] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto scrollbar-hide p-1.5 rounded-[18px] bg-card border-border shadow-[0_24px_60px_-20px_rgb(0_0_0/0.35)]"
      >
        <ColorPanel value={value} onChange={onChange} alpha={alpha} auto={auto} />
      </PopoverContent>
    </Popover>
  );
}
