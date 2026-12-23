import { cn } from '@/lib/utils';
import { FOCUS, letGo, ROW } from './row';

/** One on/off. The whole tile is the switch, and it fills when it's on. `count` is how many it would leave. */
export default function DialSwitch({ label, on, onToggle, title, count, disabled = false, className }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!on}
      title={title}
      disabled={disabled}
      onClick={(e) => { onToggle(); letGo(e); }}
      className={cn(ROW, FOCUS, 'group relative overflow-hidden w-full flex items-center gap-1.5 pl-2.5 pr-2 text-[11.5px] text-left disabled:opacity-40 disabled:cursor-not-allowed', className)}
    >
      <span aria-hidden="true" className={cn('absolute inset-0 origin-left bg-foreground/[0.1] motion-safe:transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]', on ? 'scale-x-100' : 'scale-x-0')} />
      <span className={cn('relative flex-1 min-w-0 truncate transition-colors', on ? 'text-foreground' : 'text-foreground/60 group-hover:text-foreground')}>{label}</span>
      {count !== undefined && <span className="relative shrink-0 text-[11px] font-normal text-foreground/45 tabular-nums">{count.toLocaleString()}</span>}
      <span aria-hidden="true" className={cn('relative shrink-0 w-[22px] h-[13px] rounded-full transition-colors duration-200', on ? 'bg-foreground' : 'bg-foreground/20')}>
        <span className={cn('absolute top-[2px] left-[2px] w-[9px] h-[9px] rounded-full bg-background motion-safe:transition-transform duration-300 ease-[cubic-bezier(0.3,1.5,0.5,1)]', on && 'translate-x-[9px]')} />
      </span>
    </button>
  );
}
