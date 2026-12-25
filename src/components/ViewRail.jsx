import { useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionTemplate, useMotionValue, useSpring, useTransform, useVelocity } from 'framer-motion';
import { TABS } from '../data/constants';
import { prefersReducedMotion } from '@/lib/gsap';
import { cn } from '@/lib/utils';
import { FOCUS, letGo } from './dial/row';

const STEP = 40;
const HEIGHT = TABS.length * STEP;
const SHUT = 46;
const OPEN = 156;

// The marker is a drop: its front edge is keen and its back edge heavy, so
// it stretches as it sets off, catches itself up, and wobbles to rest.
const FRONT = { type: 'spring', stiffness: 520, damping: 29 };
const BACK = { type: 'spring', stiffness: 200, damping: 19 };
const BODY = { type: 'spring', stiffness: 320, damping: 22 };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Icons and names, drawn twice: once plain, once inside the drop. */
function Row({ tab: { label, icon: Icon }, i, open }) {
  return (
    <>
      <span className="shrink-0 w-10 flex justify-center"><Icon size={16} strokeWidth={1.9} /></span>
      <span className={cn('flex-1 flex items-center justify-between pr-4 whitespace-nowrap transition-opacity duration-200', open ? 'opacity-100' : 'opacity-0')}>
        {label}
        <span className="text-[11px] font-normal opacity-50 tabular-nums">{i + 1}</span>
      </span>
    </>
  );
}

/**
 * The views, down the left edge on desktop: icons at rest, names and their
 * number keys when you point at it. Click one, or take hold of the drop and
 * pull it to another. Phones have no edge to spare, so there they're in the
 * Filters panel instead.
 *
 * `tucked` slides it away on narrower windows while the type editor is open
 * and the type has moved over to this side. `still` keeps it to its icons,
 * for when there's a panel right beside it.
 */
export default function ViewRail({ value, onChange, tucked, still }) {
  const index = Math.max(0, TABS.findIndex((t) => t.id === value));
  const [near, setNear] = useState(false);
  const open = near && !still;
  const [dragging, setDragging] = useState(false);
  const wait = useRef(0);
  const press = useRef(null);
  const listRef = useRef(null);

  // ── The drop ──
  const top = useMotionValue(index * STEP);
  const bottom = useMotionValue(index * STEP + STEP);
  // Same water, different shape: longer means thinner.
  const pinch = useTransform([top, bottom], ([a, b]) => clamp((b - a - STEP) * 0.075, 0, 9));
  const below = useTransform([top, bottom], ([a, b]) => HEIGHT - Math.max(b, a + STEP * 0.6));
  const drop = useMotionTemplate`inset(${top}px ${pinch}px ${below}px ${pinch}px round 20px)`;

  const flow = (y) => {
    if (prefersReducedMotion()) { top.jump(y); bottom.jump(y + STEP); return; }
    const down = y + STEP / 2 > (top.get() + bottom.get()) / 2;
    animate(top, y, down ? BACK : FRONT);
    animate(bottom, y + STEP, down ? FRONT : BACK);
  };

  useEffect(() => {
    if (!press.current?.moved) flow(index * STEP);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // ── The body it sits in ──
  const width = useMotionValue(SHUT);
  useEffect(() => {
    const to = open ? OPEN : SHUT;
    if (prefersReducedMotion()) { width.jump(to); return undefined; }
    // Opening may overshoot; closing only just, or it would nip the icons.
    const run = animate(width, to, open ? BODY : { ...BODY, damping: 30 });
    return () => run.stop();
  }, [open, width]);
  // Filling out sideways draws it in top and bottom, and the drop's weight
  // carries it a little way along.
  const squash = useTransform(useVelocity(width), [-1600, 0, 1600], [1.025, 1, 0.965], { clamp: true });
  const scaleY = useSpring(squash, { stiffness: 420, damping: 20 });
  const pull = useTransform(useVelocity(bottom), [-2200, 0, 2200], [-7, 0, 7], { clamp: true });
  const y = useSpring(pull, { stiffness: 260, damping: 14 });

  const openSoon = (on) => {
    clearTimeout(wait.current);
    // A beat before opening, so passing over it doesn't set it off.
    wait.current = setTimeout(() => setNear(on), on ? 70 : 0);
  };
  useEffect(() => () => clearTimeout(wait.current), []);

  // ── Taking hold of it ──
  const localY = (e) => e.clientY - listRef.current.getBoundingClientRect().top;
  const onPointerDown = (e) => {
    if (e.button === 0) press.current = { y: e.clientY, moved: false };
  };
  const onPointerMove = (e) => {
    const p = press.current;
    if (!p) return;
    if (!p.moved) {
      if (Math.abs(e.clientY - p.y) < 5) return;
      p.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
    }
    flow(clamp(localY(e) - STEP / 2, -8, HEIGHT - STEP + 8));
  };
  const release = (e) => {
    const p = press.current;
    press.current = null;
    if (!p?.moved) return;
    setDragging(false);
    const next = e.type === 'pointerup' ? clamp(Math.floor(localY(e) / STEP), 0, TABS.length - 1) : index;
    flow(next * STEP);
    if (next !== index) onChange(TABS[next].id);
  };

  const onKeyDown = (e) => {
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    const next = (index + by + TABS.length) % TABS.length;
    onChange(TABS[next].id);
    e.currentTarget.querySelectorAll('button')[next].focus();
  };

  return (
    <div
      className={cn(
        'hidden lg:block fixed z-40 left-8 top-1/2 -translate-y-1/2',
        'motion-safe:transition-[translate,opacity,visibility] duration-300 ease-out',
        'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-6',
        tucked && 'max-xl:-translate-x-[90px] max-xl:opacity-0 max-xl:invisible'
      )}
    >
      <motion.div
        role="radiogroup"
        aria-label="View"
        aria-orientation="vertical"
        onKeyDown={onKeyDown}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') openSoon(true); }}
        onPointerLeave={() => openSoon(false)}
        onFocus={(e) => { if (e.target.matches(':focus-visible')) openSoon(true); }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget) && !e.currentTarget.matches(':hover')) openSoon(false); }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        style={{ width, scaleY, y, originX: 0 }}
        className={cn(
          'p-[2px] rounded-[23px] bg-card border border-border overflow-hidden touch-none select-none transition-shadow duration-300',
          open && 'shadow-[0_24px_60px_-20px_rgb(0_0_0/0.25)]',
          dragging && 'cursor-grabbing [&_button]:cursor-grabbing'
        )}
      >
        <div ref={listRef} className="relative text-[13px] font-medium">
          {TABS.map((tab, i) => (
            <button
              key={tab.id}
              type="button"
              role="radio"
              aria-checked={i === index}
              aria-label={tab.label}
              title={still ? tab.label : undefined}
              tabIndex={i === index ? 0 : -1}
              onClick={(e) => { onChange(tab.id); letGo(e); }}
              className={cn('w-full h-10 rounded-[20px] flex items-center text-foreground/60 hover:text-foreground transition-colors duration-200', FOCUS)}
            >
              <Row tab={tab} i={i} open={open} />
            </button>
          ))}
          {/* The drop is a window onto an inverted copy, so whatever it
              passes over turns with it, letter by letter. */}
          <motion.div aria-hidden="true" style={{ clipPath: drop }} className="absolute inset-0 bg-foreground text-background pointer-events-none">
            {TABS.map((tab, i) => <div key={tab.id} className="h-10 flex items-center"><Row tab={tab} i={i} open={open} /></div>)}
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
