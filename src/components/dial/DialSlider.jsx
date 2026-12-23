import { useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { prefersReducedMotion } from '@/lib/gsap';
import { cn } from '@/lib/utils';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const CLICK_SLOP = 3;
const CLICK_SPRING = { type: 'spring', stiffness: 300, damping: 25, mass: 0.8 };
const STRETCH_SPRING = { type: 'spring', visualDuration: 0.35, bounce: 0.15 };
const HANDLE_SPRING = { type: 'spring', visualDuration: 0.25, bounce: 0.15 };
// Pulling past an end stretches the bar a little, after some slack.
const SLACK = 32;
const PULL_RANGE = 200;
const MAX_STRETCH = 8;

/**
 * A slider in the manner of DialKit (joshpuckett.me/dialkit): the whole row
 * is the track, with the name on the left, the number on the right and the
 * fill running behind both.
 *
 * Drag anywhere, click to spring to a spot, click the number to type one,
 * or use the arrow keys (Shift for ten at a time). With `values` it stops
 * at just those — font weights a family actually ships. `marks` are values
 * worth landing on: they're drawn, and a click close to one goes to it.
 */
export default function DialSlider({
  label, value, onChange,
  min = 0, max = 100, step = 1, precision = 0, suffix = '',
  /** The highest number that can be typed, when it's more than the track shows. */
  inputMax,
  values, marks, defaultValue, disabled = false,
}) {
  const discrete = values?.length > 0;
  const lo = discrete ? 0 : min;
  const hi = discrete ? values.length - 1 : max;
  const position = discrete ? Math.max(0, values.indexOf(value)) : value;
  const toPercent = (v) => (hi > lo ? clamp(((v - lo) / (hi - lo)) * 100, 0, 100) : 100);
  const percent = toPercent(position);

  const rootRef = useRef(null);
  const labelRef = useRef(null);
  const valueRef = useRef(null);
  const gesture = useRef(null);
  const springTo = useRef(null);
  const [hovered, setHovered] = useState(false);
  const [phase, setPhase] = useState('idle'); // idle | pressed | dragging
  const [draft, setDraft] = useState(null);
  // Where the label ends and the number starts, in percent: the handle
  // steps back rather than striking through either.
  const [clear, setClear] = useState([30, 78]);

  // Starts empty and fills to its value as the row appears.
  const fill = useMotionValue(prefersReducedMotion() ? percent : 0);
  const fillWidth = useTransform(fill, (p) => `${p}%`);
  const handleLeft = useTransform(fill, (p) => `max(5px, calc(${p}% - 9px))`);
  const stretch = useMotionValue(0);
  const width = useTransform(stretch, (s) => `calc(100% + ${Math.abs(s)}px)`);
  const x = useTransform(stretch, (s) => Math.min(0, s));

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    springTo.current = percent;
    const run = animate(fill, percent, { type: 'spring', visualDuration: 0.6, bounce: 0.1, delay: 0.12 });
    return () => run.stop();
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The fill follows the value, except while it leads: in a drag, or
  // springing to where a click sent it.
  useEffect(() => {
    if (gesture.current) return;
    if (fill.isAnimating() && springTo.current === percent) return;
    fill.jump(percent);
  }, [percent, fill]);

  const settle = (v) => Number(clamp(Math.round(v / step) * step, min, max).toFixed(precision + 2));
  const commit = (pos) => {
    const next = discrete ? values[clamp(Math.round(pos), 0, hi)] : settle(pos);
    if (next !== value) onChange(next);
    return discrete ? values.indexOf(next) : next;
  };

  const measure = () => {
    const w = rootRef.current?.offsetWidth;
    if (!w || !labelRef.current || !valueRef.current) return;
    setClear([
      ((labelRef.current.offsetWidth + 20) / w) * 100,
      ((w - valueRef.current.offsetWidth - 20) / w) * 100,
    ]);
  };

  const at = (clientX) => {
    const { rect } = gesture.current;
    return lo + clamp((clientX - rect.left) / (rect.width || 1), 0, 1) * (hi - lo);
  };

  const onPointerDown = (e) => {
    if (disabled || draft !== null || gesture.current || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = {
      rect: rootRef.current.getBoundingClientRect(),
      x: e.clientX, y: e.clientY, from: value, moved: false,
      onNumber: valueRef.current?.contains(e.target),
    };
    measure();
    setPhase('pressed');
  };

  const onPointerMove = (e) => {
    const g = gesture.current;
    if (!g) return;
    if (!g.moved) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) <= CLICK_SLOP) return;
      g.moved = true;
      setPhase('dragging');
    }
    const past = e.clientX < g.rect.left ? e.clientX - g.rect.left : Math.max(0, e.clientX - g.rect.right);
    const pull = Math.min(Math.max(0, Math.abs(past) - SLACK) / PULL_RANGE, 1);
    if (!prefersReducedMotion()) stretch.jump(Math.sign(past) * MAX_STRETCH * Math.sqrt(pull));
    const raw = at(e.clientX);
    fill.jump(toPercent(raw));
    commit(raw);
  };

  const finish = (e, cancelled) => {
    const g = gesture.current;
    if (!g) return;
    let landed = null;
    if (cancelled) {
      // The browser took over (scrolling the panel): put things back.
      if (g.moved) { onChange(g.from); landed = discrete ? values.indexOf(g.from) : g.from; }
    } else if (!g.moved && g.onNumber) {
      setDraft(discrete ? String(value) : Number(value).toFixed(precision));
    } else {
      let raw = at(e.clientX);
      if (!g.moved && marks) {
        const near = marks.find((m) => Math.abs(m - raw) <= (hi - lo) * 0.03);
        if (near !== undefined) raw = near;
      }
      landed = commit(raw);
    }
    gesture.current = null;
    setPhase('idle');
    if (landed !== null) {
      springTo.current = toPercent(landed);
      if (prefersReducedMotion()) fill.jump(springTo.current);
      else animate(fill, springTo.current, CLICK_SPRING);
    }
    if (stretch.get()) animate(stretch, 0, STRETCH_SPRING);
  };

  const onKeyDown = (e) => {
    if (disabled || draft !== null) return;
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (by) commit(position + by * (discrete ? 1 : step) * (e.shiftKey && !discrete ? 10 : 1));
    else if (e.key === 'Home') commit(lo);
    else if (e.key === 'End') commit(hi);
    else if (e.key === 'Enter') setDraft(discrete ? String(value) : Number(value).toFixed(precision));
    else return;
    // Handled here; the page has shortcuts of its own.
    e.preventDefault();
    e.stopPropagation();
  };

  const finishTyping = (keep) => {
    const typed = parseFloat(draft);
    setDraft(null);
    if (!keep || Number.isNaN(typed)) return;
    if (discrete) onChange(values.reduce((best, v) => (Math.abs(v - typed) < Math.abs(best - typed) ? v : best)));
    else onChange(Number(clamp(typed, min, inputMax ?? max).toFixed(precision + 2)));
  };

  const shown = discrete ? String(value) : Number(value).toFixed(precision);
  const active = !disabled && (hovered || phase !== 'idle');
  const dodging = percent < clear[0] || percent > clear[1];

  const ticks = discrete
    ? values.slice(1, -1).map((_, i) => toPercent(i + 1))
    : marks
      ? marks.filter((m) => m > min && m < max).map(toPercent)
      : [10, 20, 30, 40, 50, 60, 70, 80, 90];

  return (
    <div ref={rootRef} className="dial-row relative h-9">
      <motion.div
        role="slider"
        tabIndex={disabled || draft !== null ? -1 : 0}
        aria-label={label}
        aria-valuemin={discrete ? values[0] : min}
        aria-valuemax={discrete ? values[hi] : max}
        aria-valuenow={value}
        aria-valuetext={`${shown}${suffix}`}
        aria-disabled={disabled || undefined}
        onPointerEnter={() => { setHovered(true); measure(); }}
        onPointerLeave={() => setHovered(false)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finish(e, false)}
        onPointerCancel={(e) => finish(e, true)}
        onDoubleClick={() => { if (defaultValue !== undefined && !disabled && draft === null) onChange(defaultValue); }}
        onKeyDown={onKeyDown}
        style={{ width, x }}
        className={cn(
          // pan-y: a vertical swipe still scrolls the panel on phones.
          'absolute inset-y-0 left-0 flex items-center gap-2 pl-3 pr-2 rounded-xl overflow-hidden select-none touch-pan-y bg-muted text-[12px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground/60',
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
        )}
      >
        <motion.span
          aria-hidden="true"
          style={{ width: fillWidth }}
          className={cn('absolute inset-y-0 left-0 pointer-events-none transition-colors duration-150', active ? 'bg-foreground/[0.17]' : 'bg-foreground/[0.1]')}
        />
        <span aria-hidden="true" className={cn('absolute inset-0 pointer-events-none transition-opacity duration-200', active ? 'opacity-100' : 'opacity-0')}>
          {ticks.map((p) => (
            <span key={p} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-px h-2 rounded-full bg-foreground/20" style={{ left: `${p}%` }} />
          ))}
        </span>
        <motion.span
          aria-hidden="true"
          initial={false}
          animate={{
            opacity: !active ? 0 : dodging ? 0.1 : phase === 'dragging' ? 0.9 : 0.5,
            scaleX: active ? 1 : 0.25,
            scaleY: active && dodging ? 0.75 : 1,
          }}
          transition={{ ...HANDLE_SPRING, opacity: { duration: 0.15 } }}
          style={{ left: handleLeft }}
          className="absolute top-2 w-[3px] h-5 rounded-full bg-foreground pointer-events-none"
        />

        <span ref={labelRef} className="relative min-w-0 truncate text-foreground/70 pointer-events-none">{label}</span>
        {draft === null ? (
          <span
            ref={valueRef}
            title={disabled ? undefined : 'Click to type a number'}
            className={cn('relative ml-auto shrink-0 px-1 py-1 rounded-md tabular-nums transition-colors', active ? 'text-foreground' : 'text-foreground/70', !disabled && 'hover:bg-foreground/10 cursor-text')}
          >
            {shown}{suffix && <span className="ml-px text-foreground/50">{suffix}</span>}
          </span>
        ) : (
          <input
            autoFocus
            type="text"
            inputMode="decimal"
            aria-label={`${label} value`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={(e) => e.target.select()}
            onBlur={() => finishTyping(true)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') finishTyping(true);
              if (e.key === 'Escape') { e.nativeEvent.stopImmediatePropagation(); finishTyping(false); }
            }}
            className="relative ml-auto w-16 h-6 px-1.5 rounded-md bg-card text-right text-foreground tabular-nums outline-none ring-1 ring-foreground/25"
          />
        )}
      </motion.div>
    </div>
  );
}
