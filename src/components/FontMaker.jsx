import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, Check, Loader2, Redo2, RotateCcw, Shuffle, Trash2, Undo2 } from 'lucide-react';
import useElementSize from '../hooks/useElementSize';
import useHistory from '../hooks/useHistory';
import { track } from '../lib/achievements';
import { ALIAS_OF, baseOf, CHARS, DEFAULTS, drawLetter, hasForms, partsFor, PARTS, SETS, setLine, settingsFor, STARTS, surprise, toPath } from '../lib/fontMaker.mjs';
import { download } from '../lib/motionExport';
import { cn } from '@/lib/utils';
import DialSegmented from './dial/DialSegmented';
import DialSlider from './dial/DialSlider';
import { FOCUS, letGo, ROW } from './dial/row';
import LetterStage from './maker/LetterStage';
import { Chip, FIELD, Group, Segmented, stageClass, StudioHeader, StudioPanel } from './studio/StudioUI';

const KEY = 'jmt:font-maker';
const FRESH = { name: 'My Font', all: { ...DEFAULTS }, parts: [], letters: {} };
const NAMES = ['Pudding', 'Tugboat', 'Kiosk', 'Marmalade', 'Paperboy', 'Lamplight', 'Doorstop', 'Biscuit', 'Ferris', 'Nightbus', 'Tin Whistle', 'Umbrella'];

const load = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.all) return { ...FRESH, ...saved, all: { ...DEFAULTS, ...saved.all } };
  } catch { /* nothing saved, or not readable */ }
  return FRESH;
};

// [key, label, min, max, suffix, resting value to mark]
const SHAPE = [
  ['weight', 'Weight', 12, 220], ['width', 'Width', 55, 160, '%', [100]], ['xHeight', 'x-height', 380, 620], ['contrast', 'Contrast', -100, 85, '', [0]],
  ['slant', 'Slant', -12, 20, '°', [0]], ['spacing', 'Spacing', 0, 160, '', [70]],
];
const ENDS = [{ id: 'flat', label: 'Flat' }, { id: 'round', label: 'Round' }, { id: 'angled', label: 'Cut' }];
const FORMS = [{ id: 'classic', label: 'Classic' }, { id: 'modular', label: 'Modular' }];
const VIEWS = [{ id: 'letter', label: 'Letter' }, { id: 'words', label: 'Words' }];

/** One letter in the strip; it only redraws when something it's made of changes. */
const Cell = memo(function Cell({ d, width, char, active, own, onPick }) {
  return (
    <button
      type="button"
      onClick={(e) => { onPick(char); letGo(e); }}
      aria-pressed={active}
      aria-label={char}
      className={cn('relative shrink-0 w-11 h-12 lg:[@media(max-height:820px)]:w-9 lg:[@media(max-height:820px)]:h-9 rounded-[12px] flex items-center justify-center transition-colors', FOCUS, active ? 'bg-foreground text-background' : 'text-foreground hover:bg-foreground/10')}
    >
      <svg viewBox={`${width / 2 - 560} -860 1120 1180`} className="w-[86%] h-[84%] pointer-events-none" aria-hidden="true"><path d={d} fill="currentColor" /></svg>
      {own && <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#ff5316]" />}
    </button>
  );
});

function Strip({ design, char, onPick }) {
  const cells = useMemo(() => SETS.flatMap((s) => s.chars).map((ch) => {
    const g = drawLetter(design, ch);
    return { ch, d: toPath(g.contours) + g.parts.map((c) => toPath(c)).join(''), width: g.advance, own: !!design.letters[ch] };
  }), [design]);
  return (
    <div role="group" aria-label="Alphabet" className="shrink-0 flex lg:flex-wrap lg:justify-center gap-0.5 overflow-x-auto lg:overflow-visible scrollbar-hide px-3 lg:px-6 pb-3 lg:pb-5 pt-1">
      {cells.map((c) => <Cell key={c.ch} char={c.ch} d={c.d} width={c.width} own={c.own} active={baseOf(char) === c.ch} onPick={onPick} />)}
    </div>
  );
}

/** Your own words, broken into lines and set as large as the stage allows. */
function Words({ design, text }) {
  const ref = useRef(null);
  const { w, h } = useElementSize(ref);
  const lines = useMemo(() => {
    if (!w || !h) return null;
    const measure = (t) => setLine(design, t).width;
    const words = text.trim().split(/\s+/).filter(Boolean);
    const space = measure(' ');
    const sizes = words.map(measure);
    const LEAD = 1180;
    let best = null;
    // Try every number of lines; keep whichever sets it biggest.
    const longest = Math.max(...sizes, 1), all = sizes.reduce((a, b) => a + b + space, 0);
    for (let n = 1; n <= Math.min(words.length, 10); n += 1) {
      const target = Math.max(longest, (all / n) * 1.06);
      const rows = []; let row = [], len = 0;
      words.forEach((word, i) => {
        if (row.length && len + space + sizes[i] > target) { rows.push(row.join(' ')); row = []; len = 0; }
        len += (row.length ? space : 0) + sizes[i]; row.push(word);
      });
      rows.push(row.join(' '));
      const set = rows.map((r) => setLine(design, r));
      const wide = Math.max(...set.map((s) => s.width), 1);
      const k = Math.min(w / wide, h / (rows.length * LEAD), 0.32);
      if (!best || k > best.k) best = { k, set, wide, tall: rows.length * LEAD, LEAD };
    }
    return best;
  }, [design, text, w, h]);
  return (
    <div ref={ref} className="absolute inset-x-5 top-14 bottom-3 lg:inset-x-14 lg:top-16 lg:bottom-8 flex items-center justify-center text-foreground">
      {lines && (
        <svg width={lines.wide * lines.k} height={lines.tall * lines.k} viewBox={`0 0 ${lines.wide} ${lines.tall}`} role="img" aria-label={text} className="overflow-visible">
          {lines.set.map(({ d, width }, i) => <path key={i} d={d} transform={`translate(${(lines.wide - width) / 2} ${i * lines.LEAD + 860})`} fill="currentColor" />)}
        </svg>
      )}
    </div>
  );
}

const Round = ({ label, ...props }) => (
  <button type="button" aria-label={label} title={label} className={cn('w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center transition-all hover:border-foreground/30 active:scale-95 disabled:opacity-35 disabled:pointer-events-none', FOCUS)} {...props} />
);

/**
 * Font Maker: an alphabet built from strokes. Pull on one letter and the
 * rest follow, or keep a change to the one; add parts to it; then download
 * a real font, or put it straight to work as the heading.
 */
export default function FontMaker({ onExit, onUse }) {
  const { value: design, change, undo, redo, canUndo, canRedo } = useHistory(load);
  const [char, setChar] = useState('a');
  const [scope, setScope] = useState('all');
  const [view, setView] = useState('letter');
  const [words, setWords] = useState('Sphinx of black quartz, judge my vow');
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(null); // 'use' | 'save' | 'saved'
  const [error, setError] = useState('');
  const slow = useDeferredValue(design);

  const root = baseOf(char);
  const one = scope === 'one';
  const now = one ? settingsFor(design, char) : { ...DEFAULTS, ...design.all };
  const own = design.letters[root];

  useEffect(() => {
    const t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(design)); } catch { /* storage unavailable */ } }, 300);
    return () => clearTimeout(t);
  }, [design]);

  /** Changes one letter's own settings and parts, tidying it away when nothing's left. */
  const editLetter = (d, f) => {
    const next = f(d.letters[root] ?? { set: {}, parts: [] });
    const letters = { ...d.letters };
    if (Object.keys(next.set).length || next.parts.length) letters[root] = next; else delete letters[root];
    return { ...d, letters };
  };
  const set = (key, v) => change((d) => (one && key !== 'xHeight'
    ? editLetter(d, (l) => ({ ...l, set: { ...l.set, [key]: v } }))
    : { ...d, all: { ...d.all, [key]: v } }), `${scope}:${root}:${key}`);

  // ── Parts ──
  const parts = partsFor(design, char);
  const part = parts.find((p) => p.id === picked);
  const eachPart = (f, key) => change((d) => ({
    ...d,
    parts: d.parts.flatMap(f),
    letters: Object.fromEntries(Object.entries(d.letters).map(([k, l]) => [k, { ...l, parts: l.parts.flatMap(f) }]).filter(([, l]) => l.parts.length || Object.keys(l.set).length)),
  }), key);
  const editPart = (id, patch) => eachPart((p) => [p.id === id ? { ...p, ...patch } : p], `part:${id}:${Object.keys(patch)}`);
  const dropPart = (id) => { eachPart((p) => (p.id === id ? [] : [p])); setPicked(null); };
  const addPart = (type) => {
    const id = `${type}-${Date.now().toString(36)}`;
    const tall = /\p{Ll}/u.test(root) ? now.xHeight : 700;
    const fresh = { id, type, x: 0.5, y: Math.round(tall / 2), size: 100, turn: 0 };
    change((d) => (one ? editLetter(d, (l) => ({ ...l, parts: [...l.parts, fresh] })) : { ...d, parts: [...d.parts, fresh] }));
    setPicked(id);
    setView('letter');
  };

  const pick = (ch) => { setChar(ch); setPicked(null); setView('letter'); };

  // Type a letter to go to it; the usual keys undo, redo and remove a part.
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && (key === 'z' || key === 'y')) { e.preventDefault(); if (key === 'y' || e.shiftKey) redo(); else undo(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && picked) { e.preventDefault(); dropPart(picked); return; }
      if (e.key === 'Escape') { if (picked) setPicked(null); else onExit(); return; }
      const ch = ALIAS_OF[e.key] ?? e.key;
      if (e.key.length === 1 && CHARS.includes(ch)) pick(ch);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const build = async (how) => {
    if (busy === 'use' || busy === 'save') return;
    setBusy(how); setError('');
    try {
      const { makeFontFile } = await import('../lib/fontFile');
      const file = await makeFontFile(design);
      track('font-made');
      if (how === 'use') { await onUse(file); return; }
      download(file, file.name);
      setBusy('saved');
      setTimeout(() => setBusy(null), 1800);
    } catch (err) {
      console.error(err);
      setError('That didn’t work. Check your connection and try again.');
      setBusy(null);
    }
  };

  const slider = ([key, label, min, max, suffix = '', marks]) => (
    <DialSlider key={key} label={label} value={now[key]} min={min} max={max} suffix={suffix} marks={marks} defaultValue={DEFAULTS[key]} onChange={(v) => set(key, Math.round(v))} />
  );
  const starts = useMemo(() => STARTS.map((s) => ({ ...s, ...setLine({ all: s.set }, 'Rag') })), []);
  const formless = one && !hasForms(root);

  return (
    <div className="fixed inset-0 z-[90] bg-paper text-foreground flex flex-col">
      <StudioHeader title="Font Maker" subtitle={design.name || 'My Font'} onExit={onExit}>
        <Round label="Undo" disabled={!canUndo} onClick={undo}><Undo2 size={15} /></Round>
        <Round label="Redo" disabled={!canRedo} onClick={redo}><Redo2 size={15} /></Round>
        <Round label="Start over" onClick={() => { change({ ...FRESH, name: design.name }); setPicked(null); }}><RotateCcw size={14} /></Round>
      </StudioHeader>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        <div className={cn(stageClass, 'min-w-0 flex flex-col')}>
          <div className="relative flex-1 min-h-0">
            {view === 'letter'
              ? <LetterStage design={design} char={char} onSet={set} picked={picked} onPick={setPicked} onMovePart={editPart} />
              : <Words design={slow} text={words || ' '} />}
            <DialSegmented tabs name="View" options={VIEWS} value={view} onChange={setView} className="absolute top-2 left-1/2 -translate-x-1/2 w-[168px] bg-card border border-border" />
          </div>
          {view === 'words' && (
            <div className="shrink-0 px-4 pb-3 flex justify-center">
              <input value={words} onChange={(e) => setWords(e.target.value)} maxLength={160} aria-label="Words to try" placeholder="Type something" className={cn(FIELD, 'h-10 max-w-[520px] bg-card border border-border text-center')} />
            </div>
          )}
          <Strip design={slow} char={char} onPick={pick} />
        </div>

        <StudioPanel
          top={<Segmented name="What to change" value={scope} onChange={setScope} options={[{ id: 'all', label: 'Whole alphabet' }, { id: 'one', label: `Just “${root}”` }]} />}
          footer={
            <>
              <input value={design.name} onChange={(e) => change((d) => ({ ...d, name: e.target.value.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 30) }), 'name')} aria-label="Font name" placeholder="Name your font" className={cn(FIELD, 'h-9')} />
              <div className="flex gap-1.5">
                <button type="button" onClick={(e) => { build('save'); letGo(e); }} disabled={!!busy} className={cn(ROW, FOCUS, 'h-10 flex-1 flex items-center justify-center gap-2 text-[13px] hover:bg-foreground/10 disabled:opacity-60')}>
                  {busy === 'save' ? <Loader2 size={14} className="animate-spin" /> : busy === 'saved' ? <Check size={14} /> : <ArrowDownToLine size={14} />} {busy === 'saved' ? 'Downloaded' : 'Download'}
                </button>
                <button type="button" onClick={() => build('use')} disabled={!!busy} className={cn('h-10 flex-1 rounded-xl bg-foreground text-background text-[13px] font-medium flex items-center justify-center gap-2 disabled:opacity-60', FOCUS)}>
                  {busy === 'use' && <Loader2 size={14} className="animate-spin" />} Use as heading
                </button>
              </div>
              {error && <p role="alert" className="text-[12px] text-destructive px-0.5">{error}</p>}
            </>
          }
        >
          {!one && (
            <Group
              title="Start from"
              aside={
                <button
                  type="button"
                  onClick={(e) => { change((d) => ({ ...d, name: NAMES[Math.floor(Math.random() * NAMES.length)], all: { ...DEFAULTS, ...surprise() } })); letGo(e); }}
                  className={cn('flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground rounded-md', FOCUS)}
                >
                  <Shuffle size={12} /> Surprise me
                </button>
              }
            >
              <div className="grid grid-cols-4 gap-1.5">
                {starts.map((s) => {
                  const active = Object.entries({ ...DEFAULTS, ...s.set }).every(([k, v]) => design.all[k] === v);
                  return (
                    <Chip key={s.id} active={active} aria-label={s.label} title={s.label} onClick={() => change((d) => ({ ...d, all: { ...DEFAULTS, ...s.set } }))} className="h-12 px-1 flex items-center justify-center">
                      <svg viewBox={`0 -760 ${Math.round(s.width)} 980`} className="h-[27px] max-w-full" aria-hidden="true"><path d={s.d} fill="currentColor" /></svg>
                    </Chip>
                  );
                })}
              </div>
            </Group>
          )}

          <Group
            title="Shape"
            aside={one && own && (
              <button type="button" onClick={() => { change((d) => editLetter(d, () => ({ set: {}, parts: [] }))); setPicked(null); }} className={cn('text-[12px] text-muted-foreground hover:text-foreground rounded-md', FOCUS)}>Match the others</button>
            )}
          >
            {SHAPE.filter(([k]) => !(one && k === 'xHeight')).map(slider)}
          </Group>

          <Group title="Corners and ends">
            {slider(['curves', 'Curves', 0, 100])}
            {now.curves > 0 && slider(['tension', 'Squareness', 20, 95, '', [55]])}
            {slider(['serif', 'Serifs', 0, 70])}
            <DialSegmented label="Ends" options={ENDS} value={now.ends} onChange={(v) => set('ends', v)} />
            {!formless && <DialSegmented label="Drawing" options={FORMS} value={now.form} onChange={(v) => set('form', v)} />}
          </Group>

          <Group title={one ? `Add to “${root}”` : 'Add to every letter'}>
            <div className="grid grid-cols-3 gap-1.5">
              {PARTS.map((t) => <Chip key={t.id} onClick={() => addPart(t.id)}>{t.label}</Chip>)}
            </div>
            {part ? (
              <>
                <DialSlider label="Size" value={part.size} min={20} max={260} suffix="%" marks={[100]} defaultValue={100} onChange={(v) => editPart(part.id, { size: Math.round(v) })} />
                <DialSlider label="Turn" value={part.turn} min={-90} max={90} suffix="°" marks={[-45, 0, 45]} defaultValue={0} onChange={(v) => editPart(part.id, { turn: Math.round(v) })} />
                <Chip onClick={() => dropPart(part.id)} className="flex items-center justify-center gap-2"><Trash2 size={13} /> Remove this {part.type}</Chip>
              </>
            ) : (
              <p className="px-0.5 text-[11.5px] leading-snug text-muted-foreground">{parts.length ? 'Click a part on the letter to change it, or drag it about.' : 'Drag a part about once it’s on the letter.'}</p>
            )}
          </Group>
        </StudioPanel>
      </div>
    </div>
  );
}
