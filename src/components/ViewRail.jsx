import { TABS } from '../data/constants';
import { cn } from '@/lib/utils';
import { FOCUS, letGo } from './dial/row';

const STEP = 40;

/**
 * The views, down the left edge on desktop: icons at rest, names and their
 * number keys when you point at it. Phones have no edge to spare, so there
 * they're in the Typeface menu instead.
 *
 * `tucked` slides it away on narrower windows while the type editor is open
 * and the type has moved over to this side.
 */
export default function ViewRail({ value, onChange, tucked }) {
  const index = Math.max(0, TABS.findIndex((t) => t.id === value));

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
      role="radiogroup"
      aria-label="View"
      aria-orientation="vertical"
      onKeyDown={onKeyDown}
      className={cn(
        'group/rail hidden lg:block fixed z-40 left-8 top-1/2 -translate-y-1/2 w-[46px] p-[2px] rounded-[23px] bg-card border border-border overflow-hidden',
        // A beat before opening, so passing over it doesn't set it off.
        'motion-safe:transition-[width,translate,opacity,box-shadow,visibility] duration-300 ease-[cubic-bezier(0.3,1.1,0.4,1)] hover:delay-75',
        'hover:w-[156px] has-[:focus-visible]:w-[156px] hover:shadow-[0_24px_60px_-20px_rgb(0_0_0/0.25)]',
        'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-6',
        tucked && 'max-xl:-translate-x-[90px] max-xl:opacity-0 max-xl:invisible'
      )}
    >
      <span
        aria-hidden="true"
        className="absolute left-[2px] right-[2px] top-[2px] h-10 rounded-[20px] bg-foreground motion-safe:transition-transform duration-300 ease-[cubic-bezier(0.3,1.2,0.5,1)]"
        style={{ transform: `translateY(${index * STEP}px)` }}
      />
      {TABS.map(({ id, label, icon: Icon }, i) => {
        const on = i === index;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={label}
            tabIndex={on ? 0 : -1}
            onClick={(e) => { onChange(id); letGo(e); }}
            className={cn('relative w-full h-10 rounded-[20px] flex items-center text-[13px] font-medium transition-colors duration-200', FOCUS, on ? 'text-background' : 'text-foreground/60 hover:text-foreground')}
          >
            <span className="shrink-0 w-10 flex justify-center"><Icon size={16} strokeWidth={1.9} /></span>
            <span className="flex-1 flex items-center justify-between pr-4 whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover/rail:opacity-100 group-has-[:focus-visible]/rail:opacity-100">
              {label}
              <kbd className="font-sans text-[11px] font-normal opacity-50 tabular-nums">{i + 1}</kbd>
            </span>
          </button>
        );
      })}
    </div>
  );
}
