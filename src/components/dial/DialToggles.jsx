import { cn } from '@/lib/utils';
import { FOCUS, letGo, ROW } from './row';

/** Several small on/offs in one row — italic and underline, or numbered sets. */
export default function DialToggles({ label, options }) {
  return (
    <div role="group" aria-label={label} className={cn(ROW, 'flex items-center p-[3px] pl-3')}>
      <span className="flex-1 min-w-0 truncate text-foreground/70">{label}</span>
      <div className="flex gap-[3px] h-full w-[60%]">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={!!o.on}
            aria-label={o.label}
            title={o.title ?? o.label}
            onClick={(e) => { o.onToggle(); letGo(e); }}
            className={cn('flex-1 min-w-0 rounded-[9px] flex items-center justify-center tabular-nums transition-[background-color,color,scale] duration-150 active:scale-95', FOCUS, o.on ? 'bg-foreground text-background' : 'text-foreground/60 hover:text-foreground hover:bg-foreground/10')}
          >
            {o.Icon ? <o.Icon size={13} /> : o.text}
          </button>
        ))}
      </div>
    </div>
  );
}
