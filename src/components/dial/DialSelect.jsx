import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { FOCUS, ROW } from './row';

/**
 * One choice out of many, as a row that opens a grouped list.
 *
 * groups: [{ label, options: [{ id, label, hint? }] }]. `onPreview` hears
 * which option is being pointed at (null when none), to try it out live.
 */
export default function DialSelect({ label, groups, value, onChange, onPreview }) {
  const [open, setOpen] = useState(false);
  const options = groups.flatMap((g) => g.options);
  const chosen = options.find((o) => o.id === value);
  const [active, setActive] = useState(value);
  const listId = useId();
  const listRef = useRef(null);

  const toggle = (next) => {
    setOpen(next);
    if (next) setActive(value);
    else onPreview?.(null);
  };
  const point = (id) => {
    if (id === active) return;
    setActive(id);
    onPreview?.(id);
  };
  const pick = (id) => { onChange(id); toggle(false); };

  // Open with the current choice in view.
  useEffect(() => {
    if (open) requestAnimationFrame(() => listRef.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'center' }));
  }, [open]);

  const onKeyDown = (e) => {
    const at = options.findIndex((o) => o.id === active);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: options.length - 1 }[e.key];
    if (to !== undefined) {
      const next = options[Math.min(options.length - 1, Math.max(0, to))];
      point(next.id);
      listRef.current?.querySelector(`[data-id="${next.id}"]`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' || e.key === ' ') pick(active);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={`${label}: ${chosen?.label ?? 'none'}`}
          className={cn(ROW, FOCUS, 'group w-full pl-3 pr-2.5 flex items-center gap-3 transition-colors hover:bg-foreground/10 aria-expanded:bg-foreground/10')}
        >
          <span className="text-foreground/70">{label}</span>
          <span className="flex-1 min-w-0 truncate text-right text-foreground">{chosen?.label}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-foreground/50 group-hover:text-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        collisionPadding={12}
        className="z-[120] w-[var(--radix-popover-trigger-width)] p-0 rounded-[18px] bg-card border-border overflow-hidden shadow-[0_24px_60px_-20px_rgb(0_0_0/0.35)]"
        onOpenAutoFocus={(e) => { e.preventDefault(); listRef.current?.focus(); }}
      >
        <div
          ref={listRef}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${listId}-${active}`}
          onKeyDown={onKeyDown}
          className="max-h-[min(440px,var(--radix-popover-content-available-height))] overflow-y-auto overscroll-contain scrollbar-hide p-1.5 outline-none"
        >
          {groups.map((g) => (
            <div key={g.label} role="group" aria-label={g.label} className="pb-1.5 last:pb-0">
              {groups.length > 1 && <div className="px-3 pt-2 pb-1 text-[11px] font-medium text-foreground/45">{g.label}</div>}
              {g.options.map((o) => (
                <div
                  key={o.id}
                  id={`${listId}-${o.id}`}
                  data-id={o.id}
                  role="option"
                  aria-selected={o.id === value}
                  aria-label={o.label}
                  onPointerMove={(e) => { if (e.pointerType === 'mouse') point(o.id); }}
                  onClick={() => pick(o.id)}
                  className={cn('flex items-center gap-2 px-3 py-1.5 rounded-xl cursor-pointer', o.id === active && 'bg-foreground/[0.07]')}
                >
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-medium text-foreground">{o.label}</span>
                    {o.hint && <span className="block text-[11px] leading-snug text-foreground/50">{o.hint}</span>}
                  </span>
                  {o.id === value && <Check size={14} className="shrink-0" />}
                </div>
              ))}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
