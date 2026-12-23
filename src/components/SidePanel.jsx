import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/gsap';

/**
 * The floating column the app's tools open in: beside the type on desktop,
 * a sheet along the bottom on phones. The page behind stays live.
 *
 * It leaves on Esc or a click on the empty page. Anything matching `keep`
 * can be clicked without closing it, as can buttons, which have jobs of
 * their own. Mount it always and drive it with `open`, so it can animate out.
 */
export default function SidePanel({ open, ...props }) {
  return <AnimatePresence>{open && <Panel key="panel" {...props} />}</AnimatePresence>;
}

/**
 * How it arrives: the panel springs in from its edge, its rows follow one
 * after another and the sliders fill to their values. It leaves faster than
 * it came, the way it came.
 */
const entrance = (side) => {
  if (prefersReducedMotion()) return { initial: false, exit: { opacity: 0, transition: { duration: 0 } } };
  const beside = window.matchMedia('(min-width: 1024px)').matches;
  const way = side === 'left' ? -1 : 1;
  return {
    initial: beside ? { opacity: 0, x: 48 * way, scale: 0.96 } : { opacity: 0, y: 90 },
    exit: {
      ...(beside ? { opacity: 0, x: 32 * way, scale: 0.98 } : { opacity: 0, y: 70 }),
      transition: { duration: 0.2, ease: [0.4, 0, 1, 1] },
    },
  };
};

function Panel({ side = 'right', label, header, onClose, keep, className, children }) {
  const [motionProps] = useState(() => entrance(side));
  const ref = useRef(null);

  useEffect(() => {
    const spared = ['[data-radix-popper-content-wrapper]', 'button', 'a', keep].filter(Boolean).join(', ');
    const onDown = (e) => {
      if (ref.current?.contains(e.target) || e.target.closest?.(spared)) return;
      onClose();
    };
    const onKey = (e) => {
      if (e.key !== 'Escape' || document.querySelector('[data-radix-popper-content-wrapper]')) return;
      onClose();
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, keep]);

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
      aria-label={label}
      className={cn(
        'fixed z-[45] flex flex-col bg-card border border-border overflow-hidden shadow-[0_24px_60px_-20px_rgb(0_0_0/0.25)]',
        'inset-x-0 bottom-0 max-h-[44vh] rounded-t-[24px]',
        'lg:inset-x-auto lg:top-[72px] lg:bottom-auto lg:max-h-[calc(100vh-130px)] lg:rounded-[24px]',
        side === 'left' ? 'lg:left-[90px] lg:origin-left' : 'lg:right-8 lg:origin-right',
        className
      )}
    >
      <header className="shrink-0 flex items-center gap-1 pl-3 pr-2 pt-3 pb-2">{header}</header>
      <div className="min-h-0 overflow-y-auto scrollbar-hide px-3 pb-4 pt-1">{children}</div>
    </motion.section>
  );
}

/** A round button for a panel's header. */
export function PanelButton({ label, onClick, className, children }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cn('w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted', className)}>
      {children}
    </button>
  );
}
