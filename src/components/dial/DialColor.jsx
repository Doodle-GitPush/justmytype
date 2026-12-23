import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FOCUS, ROW } from './row';

/** '#abc', 'abc' or 'aabbcc' → '#aabbcc'; anything else → null. */
const readHex = (text) => {
  const hex = text.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{6}$/.test(hex)) return `#${hex}`;
  if (/^[0-9a-f]{3}$/.test(hex)) return `#${[...hex].map((c) => c + c).join('')}`;
  return null;
};

/**
 * A colour: pick it from the swatch or type the hex. `undefined` means
 * automatic — black on light, white on dark.
 */
export default function DialColor({ label, value, onChange }) {
  const [draft, setDraft] = useState(null);
  const finish = (keep) => {
    const hex = keep && readHex(draft);
    setDraft(null);
    if (hex) onChange(hex);
  };
  return (
    <div className={cn(ROW, 'flex items-center gap-1 pl-3 pr-2')}>
      <span className="flex-1 min-w-0 truncate text-foreground/70">{label}</span>
      {value && draft === null && (
        <button type="button" onClick={() => onChange(undefined)} aria-label={`Back to automatic ${label.toLowerCase()}`} title="Back to automatic" className={cn('w-6 h-6 rounded-md flex items-center justify-center text-foreground/50 hover:text-foreground hover:bg-foreground/10', FOCUS)}>
          <RotateCcw size={11} />
        </button>
      )}
      {draft === null ? (
        <button type="button" onClick={() => setDraft(value ?? '')} title="Click to type a hex colour" className={cn('h-6 px-1 rounded-md text-foreground/70 hover:text-foreground hover:bg-foreground/10 cursor-text tabular-nums', FOCUS)}>
          {value ? value.toUpperCase() : 'Auto'}
        </button>
      ) : (
        <input
          autoFocus
          type="text"
          spellCheck={false}
          placeholder="#000000"
          aria-label={`${label} hex`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={() => finish(true)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') finish(true);
            if (e.key === 'Escape') finish(false);
          }}
          className="w-[76px] h-6 px-1.5 rounded-md bg-card text-right text-foreground tabular-nums outline-none ring-1 ring-foreground/25"
        />
      )}
      <span className={cn('relative shrink-0 w-[22px] h-[22px] rounded-[7px] ring-1 ring-inset ring-foreground/15 focus-within:ring-2 focus-within:ring-foreground/60', !value && 'bg-foreground')} style={{ backgroundColor: value }}>
        <input
          type="color"
          value={value ?? '#0a0a0a'}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          title="Pick a colour"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </span>
    </div>
  );
}
