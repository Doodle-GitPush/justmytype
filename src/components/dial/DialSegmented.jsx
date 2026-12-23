import { cn } from '@/lib/utils';
import { FOCUS, letGo, ROW } from './row';

/**
 * One choice out of a few, with a marker that slides to it. Give it a
 * `label` for a settings row, or leave it off for full-width tabs.
 *
 * options: [{ id, label, Icon?, badge? }] — with an Icon, `label` is its name,
 * shown beside it only `withNames`, and then only where there's room.
 */
export default function DialSegmented({ label, name = label, options, value, onChange, tabs = false, withNames = false, wide = false, className }) {
  // Nothing chosen (-1) hides the marker.
  const index = options.findIndex((o) => o.id === value);
  const step = (e) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    const next = (Math.max(0, index) + by + options.length) % options.length;
    onChange(options[next].id);
    e.currentTarget.querySelectorAll('button')[next].focus();
  };
  return (
    <div className={cn(ROW, 'flex items-center p-[3px]', label && 'pl-3', className)}>
      {label && <span className="flex-1 min-w-0 truncate text-foreground/70">{label}</span>}
      <div role={tabs ? 'tablist' : 'radiogroup'} aria-label={name} onKeyDown={step} className={cn('relative flex h-full', label ? (wide ? 'w-[74%]' : 'w-[60%]') : 'w-full')}>
        <span
          aria-hidden="true"
          className={cn("absolute inset-y-0 left-0 rounded-[9px] bg-foreground motion-safe:transition-transform duration-300 ease-[cubic-bezier(0.3,1.25,0.5,1)]", index < 0 && "opacity-0")}
          style={{ width: `${100 / options.length}%`, transform: `translateX(${index * 100}%)` }}
        />
        {options.map((o, i) => {
          const on = i === index;
          return (
            <button
              key={o.id ?? i}
              type="button"
              role={tabs ? 'tab' : 'radio'}
              aria-selected={tabs ? on : undefined}
              aria-checked={tabs ? undefined : on}
              aria-label={o.Icon ? o.label : undefined}
              title={o.Icon ? o.label : undefined}
              tabIndex={i === Math.max(0, index) ? 0 : -1}
              onClick={(e) => { onChange(o.id); letGo(e); }}
              className={cn('relative flex-1 min-w-0 px-1 rounded-[9px] flex items-center justify-center gap-1 transition-colors duration-200', FOCUS, on ? 'text-background' : 'text-foreground/60 hover:text-foreground')}
            >
              {o.Icon ? <o.Icon size={withNames ? 14 : 15} className="shrink-0" /> : <span className="min-w-0 truncate" style={o.style}>{o.label}</span>}
              {o.Icon && withNames && <span className="hidden sm:inline ml-0.5">{o.label}</span>}
              {o.badge ? <span className={cn('min-w-[15px] h-[15px] px-1 rounded-full text-[9px] leading-[15px] tabular-nums', on ? 'bg-background text-foreground' : 'bg-foreground text-background')}>{o.badge}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
