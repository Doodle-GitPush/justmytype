import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';
import FontSection from './FontSection';
import { CONTROL_DEFAULTS } from '../lib/typeStyles';
import { cn } from '@/lib/utils';
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/gsap';

const TARGETS = [
  { id: 'heading', label: 'Heading' },
  { id: 'subtext', label: 'Subtext' },
];

/**
 * The editor that opens beside the type when you click it: everything
 * about that line — font, size, weight, spacing, case, colour, axes and
 * OpenType — in one column on the right (a bottom sheet on phones).
 *
 * It stays while you work, New Pair included, and leaves on ×, Esc or a
 * click on the empty page.
 */
export default function TypeEditor(props) {
  return <AnimatePresence>{props.target && <Panel key="type-editor" {...props} />}</AnimatePresence>;
}

/**
 * How it arrives: the panel springs in from its edge, its rows follow one
 * after another and the sliders fill to their values. It leaves faster than
 * it came, the way it came.
 */
const entrance = () => {
  if (prefersReducedMotion()) return { initial: false, exit: { opacity: 0, transition: { duration: 0 } } };
  const side = window.matchMedia('(min-width: 1024px)').matches;
  return {
    initial: side ? { opacity: 0, x: 48, scale: 0.96 } : { opacity: 0, y: 90 },
    exit: {
      ...(side ? { opacity: 0, x: 32, scale: 0.98 } : { opacity: 0, y: 70 }),
      transition: { duration: 0.2, ease: [0.4, 0, 1, 1] },
    },
  };
};

function Panel({ target, setTarget, heading, subtext, fontList }) {
  const [motionProps] = useState(entrance);
  const ref = useRef(null);
  const line = target === 'subtext' ? subtext : heading;
  const defaults = CONTROL_DEFAULTS[target];

  useEffect(() => {
    if (!target) return undefined;
    const onDown = (e) => {
      if (ref.current?.contains(e.target)) return;
      // Its own font list is portalled; buttons have jobs of their own;
      // and clicking the other line switches rather than closes.
      if (e.target.closest?.('[data-radix-popper-content-wrapper], [data-type-target], button, a')) return;
      setTarget(null);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape' || document.querySelector('[data-radix-popper-content-wrapper]')) return;
      setTarget(null);
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [target, setTarget]);

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    // Only what's in view; the rest is there when you scroll to it.
    const limit = window.innerHeight + 40;
    const rows = [...ref.current.querySelectorAll('.dial-row, h3')].filter((el) => el.getBoundingClientRect().top < limit);
    gsap.from(rows, { opacity: 0, y: 14, duration: 0.45, ease: 'power3.out', delay: 0.08, stagger: 0.028, clearProps: 'opacity,transform' });
  }, { scope: ref });

  return (
    <motion.section
      {...motionProps}
      animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      transition={{ type: 'spring', visualDuration: 0.42, bounce: 0.16, opacity: { duration: 0.2 } }}
      ref={ref}
      aria-label="Type editor"
      className={cn(
        'fixed z-[45] flex flex-col bg-card border border-border overflow-hidden shadow-[0_24px_60px_-20px_rgb(0_0_0/0.25)]',
        'inset-x-0 bottom-0 max-h-[44vh] rounded-t-[24px]',
        'lg:inset-x-auto lg:right-8 lg:top-[72px] lg:bottom-auto lg:w-[288px] lg:max-h-[calc(100vh-130px)] lg:rounded-[24px]',
        'lg:origin-right'
      )}
    >
      <header className="shrink-0 flex items-center gap-1 pl-3 pr-2 pt-3 pb-2">
        <div role="tablist" aria-label="Line to edit" className="flex p-0.5 rounded-full bg-muted">
          {TARGETS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === target}
              onClick={() => setTarget(t.id)}
              className={cn('h-7 px-3 rounded-full text-[12px] font-medium transition-colors', t.id === target ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground')}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            // Back to how it started, keeping the font and its weight.
            line.setControls({ ...defaults, weight: line.controls.weight });
            line.setLh(defaults.lh);
          }}
          aria-label="Reset styling"
          title="Reset styling (keeps the font and weight)"
          className="ml-auto w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted"
        >
          <RotateCcw size={13} />
        </button>
        <button type="button" onClick={() => setTarget(null)} aria-label="Close type editor" className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted">
          <X size={15} />
        </button>
      </header>
      <div className="min-h-0 overflow-y-auto scrollbar-hide px-3 pb-4 pt-1">
        <FontSection
          key={target}
          font={line.font}
          setFont={line.setFont}
          controls={line.controls}
          setControls={line.setControls}
          lhValue={line.lh}
          setLh={line.setLh}
          sizeBase={target === 'heading' ? defaults.size : undefined}
          fontList={fontList}
        />
      </div>
    </motion.section>
  );
}
