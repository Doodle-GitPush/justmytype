import { useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * Words set as large as they'll go, up to `max` px, without standing taller
 * than `height` or breaking a word: for text of any length in a space that
 * doesn't move. `watch` re-fits when it changes (the face, the weight).
 */
export default function FitBlock({ children, style, watch, max, min = 11, height, className }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    let width = 0;
    const fit = () => {
      el.style.overflowWrap = 'normal';
      let size = max;
      el.style.fontSize = `${size}px`;
      while (size > min && (el.offsetHeight > height || el.scrollWidth > el.clientWidth + 1)) {
        size = Math.max(min, size * 0.95);
        el.style.fontSize = `${size}px`;
      }
      // Down to the smallest and still a word too long: then it may break.
      if (size <= min) el.style.overflowWrap = 'anywhere';
      width = el.clientWidth;
    };
    fit();
    const ro = new ResizeObserver(() => { if (el.clientWidth !== width) fit(); });
    ro.observe(el);
    // A face that's still on its way in changes the fit when it lands.
    document.fonts.addEventListener('loadingdone', fit);
    return () => { ro.disconnect(); document.fonts.removeEventListener('loadingdone', fit); };
  }, [children, watch, max, min, height]);
  return <div ref={ref} className={cn('min-w-0 [text-wrap:balance]', className)} style={style}>{children}</div>;
}
