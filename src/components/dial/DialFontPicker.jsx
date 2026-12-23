import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronsUpDown, Search, Upload } from 'lucide-react';
import { FONTS, loadCustomFont } from '../../data/fonts';
import { loadFont, previewFont, readyPreview } from '../../lib/fontLoader';
import { stack } from '../../lib/typeStyles';
import { track } from '../../lib/achievements';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { FOCUS, ROW } from './row';

const ROW_H = 36;
const VISIBLE = 9;
const OVERSCAN = 4;

/** One font, in its own letters once they've arrived. */
function FontRow({ family, top, id, active, selected, note, onHover, onPick }) {
  const [face, setFace] = useState(() => readyPreview(family));
  useEffect(() => {
    if (face) return undefined;
    let alive = true;
    // A short wait, so flying past a font doesn't fetch it.
    const t = setTimeout(() => previewFont(family).then((f) => { if (alive && f) setFace(f); }), 90);
    return () => { alive = false; clearTimeout(t); };
  }, [family, face]);

  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      aria-label={family}
      title={family}
      onPointerMove={onHover}
      onClick={onPick}
      style={{ top, height: ROW_H }}
      className={cn('absolute inset-x-0 flex items-center gap-2 px-3 rounded-xl cursor-pointer', active && 'bg-foreground/[0.07]')}
    >
      <span
        className={cn('flex-1 min-w-0 whitespace-nowrap text-ellipsis overflow-x-clip leading-[34px] transition-opacity duration-200', face ? 'text-[15px] text-foreground' : 'text-[12.5px] text-foreground/40')}
        style={face ? { fontFamily: face } : undefined}
      >
        {family}
      </span>
      {note && <span className="shrink-0 text-[10.5px] text-foreground/45">{note}</span>}
      {selected && <Check size={14} className="shrink-0 text-foreground" />}
    </div>
  );
}

/** Search and list. Mounted only while open, so each visit starts fresh, at the current font. */
function FontList({ font, fontList: all, pinned, onPick }) {
  // Pinned fonts lead the list instead of sitting at their letter.
  const fontList = useMemo(() => (pinned?.length ? [...pinned, ...all.filter((f) => !pinned.includes(f))] : all), [all, pinned]);
  const listId = useId();
  const scroller = useRef(null);
  const [query, setQuery] = useState('');
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return fontList;
    // Names that start with it come first.
    const starts = [], has = [];
    for (const f of fontList) {
      const i = f.toLowerCase().indexOf(q);
      if (i === 0) starts.push(f);
      else if (i > 0) has.push(f);
    }
    return [...starts, ...has];
  }, [fontList, query]);

  const [active, setActive] = useState(() => Math.max(0, fontList.indexOf(font)));
  const [scrollTop, setScrollTop] = useState(0);

  // Open with the current font in the middle of the list.
  useLayoutEffect(() => {
    const el = scroller.current;
    el.scrollTop = Math.max(0, fontList.indexOf(font)) * ROW_H - (el.clientHeight - ROW_H) / 2;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (i) => {
    const next = Math.min(results.length - 1, Math.max(0, i));
    setActive(next);
    const el = scroller.current;
    const y = next * ROW_H;
    if (y < el.scrollTop) el.scrollTop = y;
    else if (y + ROW_H > el.scrollTop + el.clientHeight) el.scrollTop = y + ROW_H - el.clientHeight;
  };

  const first = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN);
  const rows = results.slice(first, first + VISIBLE + OVERSCAN * 2 + 1);

  return (
    <>
      <label className={cn(ROW, 'shrink-0 flex items-center gap-2 px-3 cursor-text focus-within:ring-1 focus-within:ring-inset focus-within:ring-foreground/25')}>
        <Search size={13} className="shrink-0 text-foreground/50" />
        <input
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
          aria-label="Search fonts"
          placeholder="Search fonts…"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); scroller.current.scrollTop = 0; }}
          onKeyDown={(e) => {
            const by = { ArrowDown: 1, ArrowUp: -1, PageDown: VISIBLE - 1, PageUp: 1 - VISIBLE }[e.key];
            if (by) { e.preventDefault(); go(active + by); }
            if (e.key === 'Enter' && results[active]) { e.preventDefault(); onPick(results[active]); }
          }}
          className="flex-1 min-w-0 bg-transparent outline-none text-foreground placeholder:text-foreground/50"
        />
        <span className="shrink-0 text-[11px] text-foreground/40 tabular-nums">{results.length.toLocaleString()}</span>
      </label>
      <div
        ref={scroller}
        id={listId}
        role="listbox"
        aria-label="Fonts"
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className="min-h-0 my-1.5 overflow-y-auto overscroll-contain scrollbar-hide"
        style={{ height: ROW_H * VISIBLE }}
      >
        {results.length ? (
          <div className="relative" style={{ height: results.length * ROW_H }}>
            {rows.map((f, i) => (
              <FontRow
                key={f}
                family={f}
                id={`${listId}-${first + i}`}
                top={(first + i) * ROW_H}
                active={first + i === active}
                selected={f === font}
                note={pinned?.includes(f) ? 'Your pair' : undefined}
                onHover={() => setActive(first + i)}
                onPick={() => onPick(f)}
              />
            ))}
          </div>
        ) : (
          <p className="h-full flex items-center justify-center text-[12px] text-foreground/50">No font called “{query.trim()}”</p>
        )}
      </div>
    </>
  );
}

/**
 * The font row and its list: every family, each shown in its own letters,
 * with search, arrow keys and your own files (picked or dropped). `pinned`
 * fonts come first.
 */
export default function DialFontPicker({ font, onChange, fontList = FONTS, pinned }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  const pick = (family) => { onChange(family); loadFont(family); setOpen(false); };

  const upload = async (file) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const family = await loadCustomFont(file);
      onChange(family);
      track('upload');
      setOpen(false);
    } catch (err) {
      setError(err.message || 'Could not load that font.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); setError(null); }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={`Font: ${font}`}
          className={cn(ROW, FOCUS, 'group w-full pl-3 pr-2.5 flex items-center gap-3 transition-colors hover:bg-foreground/10 aria-expanded:bg-foreground/10')}
        >
          <span className="text-foreground/70">Font</span>
          <span className="flex-1 min-w-0 truncate text-right text-[14px] font-normal text-foreground" style={{ fontFamily: stack(font) }}>{font || 'Select font…'}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-foreground/50 group-hover:text-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        collisionPadding={12}
        // On touch, wait for a tap on search: the keyboard would cover the list.
        onOpenAutoFocus={(e) => { if (window.matchMedia('(pointer: coarse)').matches) e.preventDefault(); }}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); upload(e.dataTransfer.files?.[0]); }}
        className="z-[120] w-[var(--radix-popover-trigger-width)] max-h-[var(--radix-popover-content-available-height)] flex flex-col p-1.5 rounded-[18px] bg-card border-border shadow-[0_24px_60px_-20px_rgb(0_0_0/0.35)]"
      >
        <FontList font={font} fontList={fontList} pinned={pinned} onPick={pick} />
        <input ref={fileRef} type="file" accept=".ttf,.otf,.woff,.woff2" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className={cn(ROW, FOCUS, 'shrink-0 w-full px-3 flex items-center gap-2 transition-colors', dragOver ? 'bg-foreground text-background' : 'text-foreground/70 hover:text-foreground hover:bg-foreground/10')}
        >
          <Upload size={13} className="shrink-0" />
          {uploading ? 'Loading font…' : dragOver ? 'Drop to load' : 'Upload your own font'}
        </button>
        {error && <p role="alert" className="px-3 pt-2 pb-1 text-[11px] text-destructive">{error}</p>}
      </PopoverContent>
    </Popover>
  );
}
