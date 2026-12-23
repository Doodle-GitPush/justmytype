import { cn } from '@/lib/utils';
import { FOCUS, letGo, ROW } from './row';

/**
 * One choice out of a few, with a marker that slides to it. Give it a
 * `label` for a settings row, or leave it off for full-width tabs.
 *
 * options: [{ id, label, Icon?, badge? }] — with an Icon, `label` is its name,
 * shown beside it only `withNames`, and then only where there's room.
 */
export default function DialSegmented({ label, name = label, options, value, onChange, tabs = false, withNames = false }) {
  const index = Math.max(0, options.findIndex((o) => o.id === value));
  const step = (e) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    const next = (index + by + options.length) % options.length;
    onChange(options[next].id);
    e.currentTarget.querySelectorAll('button')[next].focus();
  };
  return (
    <div className={cn(ROW, 'flex items-center p-[3px]', label && 'pl-3')}>
      {label && <span className="flex-1 min-w-0 truncate text-foreground/70">{label}</span>}
      <div role={tabs ? 'tablist' : 'radiogroup'} aria-label={name} onKeyDown={step} className={cn('relative flex h-full', label ? 'w-[60%]' : 'w-full')}>
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 rounded-[9px] bg-foreground motion-safe:transition-transform duration-300 ease-[cubic-bezier(0.3,1.25,0.5,1)]"
          style={{ width: `${100 / options.length}%`, transform: `translateX(${index * 100}%)` }}
        />
        {options.map((o, i) => {
          const on = i === index;
          return (
            <button
              key={o.label}
              type="button"
              role={tabs ? 'tab' : 'radio'}
              aria-selected={tabs ? on : undefined}
              aria-checked={tabs ? undefined : on}
              aria-label={o.Icon ? o.label : undefined}
              title={o.Icon ? o.label : undefined}
              tabIndex={on ? 0 : -1}
              onClick={(e) => { onChange(o.id); letGo(e); }}
              className={cn('relative flex-1 min-w-0 rounded-[9px] flex items-center justify-center gap-1 transition-colors duration-200', FOCUS, on ? 'text-background' : 'text-foreground/60 hover:text-foreground')}
            >
              {o.Icon ? <o.Icon size={withNames ? 14 : 15} className="shrink-0" /> : o.label}
              {o.Icon && withNames && <span className="hidden sm:inline ml-0.5">{o.label}</span>}
              {o.badge ? <span className={cn('min-w-[15px] h-[15px] px-1 rounded-full text-[9px] leading-[15px] tabular-nums', on ? 'bg-background text-foreground' : 'bg-foreground text-background')}>{o.badge}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
