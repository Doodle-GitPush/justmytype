import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * A line of type sized to run the width of its container, whatever the
 * face's own width. `max` caps it in px; `watch` re-fits when it changes.
 */
export default function FitText({ children, style, watch, max = 420, fill = 0.95, className, lineClassName }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const box = el.parentElement;
    const fit = () => {
      el.style.fontSize = '100px';
      el.style.fontSize = `${Math.min(max, (100 * box.clientWidth * fill) / el.offsetWidth)}px`;
    };
    fit();
    document.fonts.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    // A face that's still on its way in changes the width when it lands.
    document.fonts.addEventListener('loadingdone', fit);
    return () => { ro.disconnect(); document.fonts.removeEventListener('loadingdone', fit); };
  }, [watch, children, max, fill]);
  return (
    <div className={cn('whitespace-nowrap', className)}>
      <span ref={ref} className={cn('inline-block', lineClassName)} style={style}>{children}</span>
    </div>
  );
}
