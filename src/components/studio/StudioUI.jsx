import { ArrowLeft } from 'lucide-react';
import { readHex } from '../../lib/color';
import { cn } from '@/lib/utils';
import DialColor from '../dial/DialColor';
import DialSegmented from '../dial/DialSegmented';
import { FOCUS, letGo, ROW } from '../dial/row';

/**
 * The studios' shared parts, in the same dial controls as the type editor.
 */

/** Text boxes and quiet buttons, shaped like the rows around them. */
export const FIELD = 'w-full rounded-xl bg-muted px-3 text-[13px] text-foreground placeholder:text-foreground/40 outline-none focus:ring-1 focus:ring-inset focus:ring-foreground/25';
export const PILL = 'h-9 rounded-full border border-border bg-card text-foreground text-[13px] font-medium flex items-center justify-center gap-2 transition-all hover:border-foreground/30 active:scale-95';

/** Top bar shared by every full-screen studio. */
export function StudioHeader({ title, subtitle, subtitleStyle, onExit, children }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-6 pt-4 pb-2 shrink-0">
      <button onClick={onExit} aria-label="Back to editor" className={cn(PILL, 'justify-self-start px-3 sm:pr-4')}>
        <ArrowLeft size={15} />
        <span className="hidden sm:inline">Back</span>
      </button>
      <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground min-w-0">
        <span className="hidden sm:inline">{title}</span>
        {subtitle && <span className="text-foreground font-medium truncate max-w-[40vw]" style={subtitleStyle}>{subtitle}</span>}
      </div>
      <div className="flex items-center gap-2 justify-self-end">{children}</div>
    </div>
  );
}

/**
 * The inspector every studio uses: a card beside the stage (a sheet under it
 * on phones), with an optional switcher on top, groups that scroll, and a
 * footer that stays put so the main action never scrolls out of reach.
 */
export function StudioPanel({ top, footer, children }) {
  return (
    <aside className="flex-1 lg:flex-none lg:w-[320px] min-h-0 shrink-0 lg:mt-2 lg:mb-5 lg:mr-6 rounded-t-[24px] lg:rounded-[24px] border border-border bg-card overflow-hidden flex flex-col lg:shadow-[0_24px_60px_-20px_rgb(0_0_0/0.25)]">
      {top && <div className="px-3 pt-3 pb-1 shrink-0">{top}</div>}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide px-3 py-1.5">{children}</div>
      {footer && <div className="shrink-0 border-t border-border p-3 flex flex-col gap-1.5">{footer}</div>}
    </aside>
  );
}

/** The stage beside a StudioPanel — fixed share of the screen on mobile, the rest on desktop. Transparent, so the dotted page shows. */
export const stageClass = 'h-[46vh] lg:h-auto flex-none lg:flex-1 min-h-0';

export function Group({ title, children, aside }) {
  return (
    <section className="flex flex-col gap-1.5 py-2.5">
      <div className="flex items-center justify-between min-h-[20px] px-0.5">
        <h3 className="text-[12px] font-medium text-foreground">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** One choice out of a few. `fit` sizes each option to its label, for a strip that scrolls. */
export function Segmented({ options, value, onChange, className, name, fit = false }) {
  if (!fit) return <DialSegmented tabs name={name} options={options} value={value} onChange={onChange} className={className} />;
  return (
    <div role="tablist" aria-label={name} className={cn(ROW, 'flex p-[3px] gap-[3px]', className)}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          onClick={(e) => { onChange(o.id); letGo(e); }}
          className={cn('shrink-0 whitespace-nowrap px-3 rounded-[9px] transition-colors', FOCUS, value === o.id ? 'bg-foreground text-background' : 'text-foreground/60 hover:text-foreground')}
          style={o.style}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A tile that's on or off, or that just does something. */
export function Chip({ active, onClick, children, className, ...props }) {
  return (
    <button
      type="button"
      onClick={(e) => { onClick?.(e); letGo(e); }}
      aria-pressed={active}
      className={cn(
        ROW, FOCUS,
        'px-3 truncate transition-[background-color,color,scale] duration-150 active:scale-[0.97] disabled:opacity-50',
        active ? 'bg-foreground text-background' : 'text-foreground/70 hover:text-foreground hover:bg-foreground/10',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Swatches({ palettes, value, onChange }) {
  return (
    <div role="group" aria-label="Colours" className="grid gap-1.5 p-0.5" style={{ gridTemplateColumns: `repeat(${palettes.length}, minmax(0, 1fr))` }}>
      {palettes.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={(e) => { onChange(p.id); letGo(e); }}
          aria-pressed={value === p.id}
          aria-label={p.label}
          title={p.label}
          className={cn('h-9 rounded-[10px] flex items-center justify-center text-[12px] font-bold transition-[box-shadow,scale] duration-150 active:scale-95 ring-offset-2 ring-offset-card', FOCUS, value === p.id ? 'ring-2 ring-foreground' : 'ring-1 ring-foreground/15 ring-offset-0 hover:ring-foreground/40')}
          style={{ background: p.bg, color: p.fg }}
        >
          Aa
        </button>
      ))}
    </div>
  );
}

/** A colour that always has a value of its own. */
export function ColorField({ label, value, onChange }) {
  return <DialColor label={label} value={readHex(String(value ?? '')) ?? '#000000'} onChange={onChange} auto={false} />;
}
