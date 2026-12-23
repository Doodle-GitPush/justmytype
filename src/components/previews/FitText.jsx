import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * A line of type sized to run the width of its container, whatever the
 * face's own width. `max` caps it in px; `watch` re-fits when it changes;
 * `sizeRef` is an element told the size it came to.
 */
export default function FitText({ children, style, watch, max = 420, fill = 0.95, sizeRef, className, lineClassName }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const box = el.parentElement;
    const fit = () => {
      el.style.fontSize = '100px';
      const size = Math.min(max, (100 * box.clientWidth * fill) / el.offsetWidth);
      el.style.fontSize = `${size}px`;
      if (sizeRef?.current) sizeRef.current.textContent = Math.round(size);
    };
    fit();
    document.fonts.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    // A face that's still on its way in changes the width when it lands.
    document.fonts.addEventListener('loadingdone', fit);
    return () => { ro.disconnect(); document.fonts.removeEventListener('loadingdone', fit); };
  }, [watch, children, max, fill, sizeRef]);
  // min-w-0: in a grid or flex row the box must not grow to suit the text.
  return (
    <div className={cn('min-w-0 whitespace-nowrap', className)}>
      <span ref={ref} className={cn('inline-block', lineClassName)} style={style}>{children}</span>
    </div>
  );
}
