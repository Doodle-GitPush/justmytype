import { useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useSpring, useTransform, useVelocity } from 'framer-motion';
import { ArrowUpRight, Check, Copy, Sparkles, X } from 'lucide-react';
import { FONT_METADATA } from '../data/fonts';
import { MOOD_OPTIONS } from '../data/moodOptions';
import fontCharacter from '../lib/fontCharacter';
import { previewFont, readyPreview } from '../lib/fontLoader';
import { LANGUAGES, PROJECTS, agentHandoff, recommendPairs, resolveBrief } from '../lib/recommendations.mjs';
import { prefersReducedMotion } from '@/lib/gsap';
import { cn } from '@/lib/utils';
import SidePanel, { PanelButton } from './SidePanel';
import DialSegmented from './dial/DialSegmented';
import DialSelect from './dial/DialSelect';
import { FOCUS, letGo, ROW } from './dial/row';

const LANGUAGE_NAMES = {
  latin: 'Latin', 'latin-ext': 'Latin, extended', cyrillic: 'Cyrillic', greek: 'Greek', devanagari: 'Devanagari',
  arabic: 'Arabic', hebrew: 'Hebrew', japanese: 'Japanese', korean: 'Korean',
};
const LANGUAGE_GROUPS = [{ label: 'Languages', options: LANGUAGES.map((id) => ({ id, label: LANGUAGE_NAMES[id] ?? id })) }];
const PROJECT_OPTIONS = PROJECTS.map((id) => ({ id, label: id[0].toUpperCase() + id.slice(1) }));
// Without a mood of its own, a brief is read for one.
const DIRECTIONS = MOOD_OPTIONS.map((m) => (m.id === 'any' ? { ...m, label: 'From the brief', Icon: Sparkles } : m));
const nameOf = (id) => DIRECTIONS.find((m) => m.id === id)?.label ?? '';
const FEW = 4;

const SHUT = 46;
const OPEN = 148;

/**
 * The way in: an orange drop under the view rail. It lives with the views
 * but isn't one, so it has its own colour and its own space, and it opens on
 * the same springs.
 */
export function BriefButton({ open, onClick, tucked }) {
  const [near, setNear] = useState(false);
  const wide = near && !open;
  const width = useMotionValue(SHUT);
  useEffect(() => {
    const to = wide ? OPEN : SHUT;
    if (prefersReducedMotion()) { width.jump(to); return undefined; }
    const run = animate(width, to, { type: 'spring', stiffness: 320, damping: wide ? 20 : 30 });
    return () => run.stop();
  }, [wide, width]);
  const squash = useTransform(useVelocity(width), [-1600, 0, 1600], [1.03, 1, 0.92], { clamp: true });
  const scaleY = useSpring(squash, { stiffness: 420, damping: 18 });

  return (
    <div
      className={cn(
        // The rail is 286px tall and centred; this hangs just below it.
        'hidden lg:block fixed z-40 left-8 top-[calc(50%+155px)]',
        'motion-safe:transition-[translate,opacity,visibility] duration-300 ease-out motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-6',
        tucked && 'max-xl:-translate-x-[90px] max-xl:opacity-0 max-xl:invisible'
      )}
    >
      <motion.button
        type="button"
        onClick={(e) => { onClick(); letGo(e); }}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') setNear(true); }}
        onPointerLeave={() => setNear(false)}
        onFocus={(e) => { if (e.target.matches(':focus-visible')) setNear(true); }}
        onBlur={() => setNear(false)}
        aria-label={open ? 'Close the brief' : 'Match a brief'}
        aria-expanded={open}
        whileTap={{ scale: 0.94 }}
        style={{ width, scaleY, originX: 0 }}
        className="h-[46px] rounded-[23px] bg-[#ff5316] text-[#140700] flex items-center overflow-hidden text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:ring-[#ff5316]"
      >
        <span className="relative shrink-0 w-[46px] h-[46px]">
          {[[Sparkles, !open], [X, open]].map(([Icon, on], i) => (
            <Icon key={i} size={17} className={cn('absolute inset-0 m-auto transition-[opacity,rotate,scale] duration-300', on ? 'opacity-100' : 'opacity-0 rotate-90 scale-50')} />
          ))}
        </span>
        <span className={cn('whitespace-nowrap transition-opacity duration-200', wide ? 'opacity-100' : 'opacity-0')}>Match a brief</span>
      </motion.button>
    </div>
  );
}

/** A family's name in its own letters, once those have arrived. */
function Named({ family, className }) {
  const [face, setFace] = useState(() => readyPreview(family));
  useEffect(() => {
    if (face) return undefined;
    let alive = true;
    previewFont(family).then((f) => { if (alive && f) setFace(f); });
    return () => { alive = false; };
  }, [family, face]);
  return <span className={cn('block truncate transition-opacity duration-200', !face && 'opacity-40', className)} style={face ? { fontFamily: face } : undefined}>{family}</span>;
}

function Match({ pair, why, selected, onApply, onCopy, copied }) {
  return (
    <div className={cn('dial-row group relative rounded-[14px] transition-colors', selected ? 'bg-foreground text-background' : 'bg-muted hover:bg-foreground/10')}>
      <button type="button" onClick={(e) => { onApply(); letGo(e); }} aria-pressed={selected} aria-label={`${pair.heading} with ${pair.body}`} className={cn('w-full text-left rounded-[14px] pl-3 pr-11 py-2.5', FOCUS)}>
        <Named family={pair.heading} className="text-[21px] leading-[1.35]" />
        <Named family={pair.body} className="text-[13.5px] leading-[1.45] opacity-70" />
        {why && <span className="block mt-1 text-[11.5px] leading-snug opacity-60">{why}</span>}
      </button>
      <button
        type="button"
        onClick={(e) => { onCopy(); letGo(e); }}
        aria-label={copied ? 'Copied' : `Copy ${pair.heading} and ${pair.body} for a coding agent`}
        title="Copy as JSON, with CSS, for a coding agent"
        className={cn('absolute right-1.5 top-1.5 w-8 h-8 rounded-[10px] flex items-center justify-center transition-opacity', FOCUS, selected ? 'opacity-60 hover:opacity-100' : 'text-foreground/50 hover:text-foreground')}
      >
        {copied ? <Check size={14} /> : <Copy size={13} />}
      </button>
    </div>
  );
}

function Group({ title, value, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 px-0.5">
        <h3 className="text-[12px] font-medium text-foreground">{title}</h3>
        {value && <span className="text-[11.5px] text-muted-foreground text-right">{value}</span>}
      </div>
      {children}
    </div>
  );
}

/**
 * Match a brief: say what you're making and the pairs that suit it line up
 * underneath, re-sorting as you type. Picking one sets it on the page, which
 * stays in view beside the panel, so trying them is just clicking down the
 * list.
 */
export default function ProjectBrief({ open, onClose, mood, setMood, pool, primaryFont, secondaryFont, primaryLocked, secondaryLocked, onApply, onMotion }) {
  const [brief, setBrief] = useState('');
  const [read, setRead] = useState(''); // the brief, a beat behind the typing
  const [project, setProject] = useState('website');
  const [language, setLanguage] = useState('latin');
  const [limit, setLimit] = useState(FEW);
  const [copied, setCopied] = useState(null);
  const [error, setError] = useState('');
  const [character, setCharacter] = useState(); // undefined until it's here, null if it won't be
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open || character) return undefined;
    let alive = true;
    fontCharacter().then((c) => { if (alive) setCharacter(c); });
    return () => { alive = false; };
  }, [open, character]);

  useEffect(() => {
    const t = setTimeout(() => setRead(brief), 220);
    return () => clearTimeout(t);
  }, [brief]);

  // Straight to writing; on touch the keyboard would cover the panel.
  useEffect(() => {
    if (open && window.matchMedia('(pointer: fine)').matches) boxRef.current?.focus({ preventScroll: true });
  }, [open]);

  // A locked face is a requirement. An unlocked one mustn't be, or picking a
  // match would reshuffle the list under the pointer.
  const lockedHeading = primaryLocked ? primaryFont : undefined;
  const lockedBody = secondaryLocked ? secondaryFont : undefined;
  const ready = character !== undefined;
  const pairs = useMemo(() => (open && ready
    ? recommendPairs(FONT_METADATA.filter((f) => f.family !== 'Wanted Sans'), { character, brief: read, project, language, mood, pool, lockedHeading, lockedBody, limit: limit + 1 })
    : []), [open, ready, character, read, project, language, mood, pool, lockedHeading, lockedBody, limit]);
  const { heard } = resolveBrief({ brief: read });

  const copy = async (pair, key) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(agentHandoff(pair), null, 2));
      setCopied(key); setError('');
      setTimeout(() => setCopied(null), 1600);
    } catch { setError('Your browser didn’t allow copying.'); }
  };
  const change = (set) => (v) => { set(v); setLimit(FEW); };

  return (
    <SidePanel
      open={open}
      side="left"
      label="Match a brief"
      onClose={onClose}
      className="max-h-[56vh] lg:w-[320px]"
      header={
        <>
          <span className="px-0.5 text-[14px] font-semibold">Match a brief</span>
          <PanelButton label="Close the brief" onClick={onClose} className="ml-auto"><X size={15} /></PanelButton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <textarea
            ref={boxRef}
            value={brief}
            maxLength={1000}
            rows={3}
            onChange={(e) => { setBrief(e.target.value); setLimit(FEW); }}
            onKeyDown={(e) => { if (e.key === 'Escape') { e.currentTarget.blur(); onClose(); } }}
            aria-label="Your brief"
            placeholder="An elegant website for a small architecture studio"
            className="dial-row w-full resize-none rounded-xl bg-muted px-3 py-2.5 text-[13.5px] leading-snug text-foreground placeholder:text-foreground/40 outline-none focus:ring-1 focus:ring-inset focus:ring-foreground/25"
          />
          <DialSegmented name="Designing for" options={PROJECT_OPTIONS} value={project} onChange={change(setProject)} />
          <DialSelect label="Language" groups={LANGUAGE_GROUPS} value={language} onChange={change(setLanguage)} />
        </div>

        <Group title="Direction" value={mood !== 'any' ? nameOf(mood) : heard.length ? `Heard: ${heard.slice(0, 3).join(', ')}` : 'From the brief'}>
          <DialSegmented name="Direction" options={DIRECTIONS} value={mood} onChange={change(setMood)} />
          {mood === 'any' && read.trim().length > 12 && !heard.length && (
            <p className="px-0.5 text-[11.5px] leading-snug text-muted-foreground">Nothing to go on yet. Say what it’s for, like a bakery or a law firm, or how it should feel, like calm, bold or handmade.</p>
          )}
        </Group>

        <Group title="Pairs that fit">
          <div aria-live="polite" className="flex flex-col gap-1.5">
            {pairs.slice(0, limit).map((p) => {
              const key = `${p.heading}|${p.body}`;
              return <Match key={key} pair={p} why={/comes across/.test(p.reasons[0]) ? p.reasons[0].replace(`${p.heading} comes across as `, '').replace(/^./, (c) => c.toUpperCase()).replace(/\.$/, '') : null} selected={p.heading === primaryFont && p.body === secondaryFont} onApply={() => onApply(p)} onCopy={() => copy(p, key)} copied={copied === key} />;
            })}
            {ready && !pairs.length && <p className="px-0.5 text-[12.5px] leading-snug text-muted-foreground">Nothing fits all of that. Try another language, unlock a font or clear your filters.</p>}
            {pairs.length > limit && limit < 16 && (
              <button type="button" onClick={(e) => { setLimit((n) => n + 4); letGo(e); }} className={cn(ROW, FOCUS, 'bg-transparent ring-1 ring-inset ring-border text-foreground/70 hover:text-foreground hover:bg-muted transition-colors')}>Show more</button>
            )}
          </div>
          {error && <p role="alert" className="px-0.5 text-[11.5px] text-destructive">{error}</p>}
          <p className="px-0.5 pt-0.5 text-[11px] leading-snug text-muted-foreground">
            Goes by the words in your brief and how each font is rated to feel. Keeps to your filters and locks.{language !== 'latin' && ` Fonts for ${LANGUAGE_NAMES[language]} may still miss the odd character.`}
          </p>
        </Group>

        <button type="button" onClick={onMotion} className={cn(ROW, FOCUS, 'px-3 flex items-center justify-between text-foreground/70 hover:text-foreground hover:bg-foreground/10 transition-colors')}>
          Animate this pair <ArrowUpRight size={14} />
        </button>
      </div>
    </SidePanel>
  );
}
