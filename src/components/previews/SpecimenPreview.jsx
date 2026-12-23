import { useState } from 'react';
import { FONT_METADATA } from '../../data/fonts';
import useFontMetrics from '../../hooks/useFontMetrics';
import { useSoftReveal } from '../../hooks/useTypeReveal';
import { pageType } from '../../lib/pageType';
import { faceOf } from '../../lib/typeStyles';
import { cn } from '@/lib/utils';
import FitText from './FitText';

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&?!@'];
const LOOKALIKES = [['Il1', 'Capital i, small L, one'], ['O0', 'Letter O, zero'], ['rnm', 'r and n beside m'], ['5S8B', 'Figures and capitals'], ['ce', 'How open they are']];
// Headline sizes: on a wide screen, on a phone.
const BANNERS = [[96, 60, '[--size:60px] sm:[--size:96px]'], [56, 40, '[--size:40px] sm:[--size:56px]'], [34, 27, '[--size:27px] sm:[--size:34px]']];
const MEASURES = [
  ['xHeight', 'x-height', 'How tall the small letters are'],
  ['capHeight', 'Capitals', 'How tall the capitals are'],
  ['ascender', 'Ascenders', 'How far d and l reach up'],
  ['descender', 'Descenders', 'How far p and g hang down'],
  ['width', 'Width', 'An average small letter'],
];
// The text face's colour wherever the two are shown together.
const SECOND = 'text-[#dc3b06] dark:text-[#ff7a45]';

/** "Sans serif, 7 weights with italics" */
const describe = (family) => {
  const m = FONT_METADATA.find((f) => f.family === family);
  if (!m) return '';
  const n = m.weights?.length ?? 1;
  return [m.category?.toLowerCase().replace(/^./, (c) => c.toUpperCase()), `${n} ${n === 1 ? 'weight' : 'weights'}${m.hasItalic ? ' with italics' : ''}`, m.axes?.length ? 'variable' : null].filter(Boolean).join(', ');
};

/** What the measurements say, in a sentence someone can act on. */
const advice = (a, b) => {
  const r = a.xHeight / b.xHeight;
  if (!Number.isFinite(r)) return null;
  const gap = Math.abs(1 - r);
  if (gap < 0.025) return `Their small letters are the same height, so they look equal at equal sizes.`;
  const pct = Math.round(r * 100);
  return `At the same size ${r > 1 ? a.family : b.family} looks bigger. To even them out, set ${b.family} at ${pct}% of ${a.family}’s size.`;
};

function Section({ title, note, children, className }) {
  return (
    <section data-reveal className={cn('border-t border-border px-5 lg:px-10 py-10 lg:py-16', className)}>
      <div className="mb-7 lg:mb-10 flex flex-col lg:flex-row lg:items-baseline gap-x-10 gap-y-2">
        <h2 className="text-[20px] lg:text-[22px] font-medium tracking-[-0.01em] shrink-0">{title}</h2>
        {note && <p className="text-[14px] lg:text-[15px] leading-relaxed text-muted-foreground max-w-[44em]">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** Both faces on one baseline at one size, with each one's own lines drawn across. */
function Proportions({ a, b, plate, second }) {
  const word = 'Handgloves';
  const size = 100, gap = 14;
  const wa = a.widthOf(word) * size, wb = b.widthOf(word) * size;
  const total = wa + gap + wb;
  const top = Math.max(a.ascender, b.ascender, a.capHeight, b.capHeight) * size + 6;
  const height = top + Math.max(a.descender, b.descender) * size + 6;
  const lines = (m, x, w, cls) => [m.capHeight, m.xHeight, 0, -m.descender].map((v, i) => (
    <line key={i} x1={x - 3} x2={x + w + 3} y1={top - v * size} y2={top - v * size} className={cls} stroke="currentColor" strokeWidth={i === 1 ? 1.4 : 0.8} vectorEffect="non-scaling-stroke" strokeDasharray={i === 1 ? undefined : '3 4'} opacity={i === 1 ? 1 : 0.45} />
  ));
  return (
    <svg viewBox={`-4 0 ${total + 8} ${height}`} className="w-full h-auto overflow-visible" role="img" aria-label={`${word} in ${a.family} and ${b.family} on a shared baseline`}>
      <text x="0" y={top} fontSize={size} fill="currentColor" style={{ ...plate, letterSpacing: 0 }}>{word}</text>
      <text x={wa + gap} y={top} fontSize={size} fill="currentColor" className={SECOND} style={{ ...second, letterSpacing: 0 }}>{word}</text>
      {lines(a, 0, wa, undefined)}
      {lines(b, wa + gap, wb, SECOND)}
    </svg>
  );
}

function Bars({ a, b }) {
  const most = Math.max(...MEASURES.flatMap(([k]) => [a[k], b[k]]));
  return (
    <dl className="mt-10 lg:mt-14 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-5">
      {MEASURES.map(([k, name, what]) => (
        <div key={k}>
          <dt className="text-[14px] font-medium">{name}</dt>
          <dd className="text-[12.5px] text-muted-foreground">{what}</dd>
          {[[a, undefined], [b, SECOND]].map(([m, cls], i) => (
            <dd key={i} className={cn('mt-2 flex items-center gap-2.5', cls)}>
              <span className="flex-1 h-[6px] rounded-full bg-foreground/[0.07] overflow-hidden"><span className="block h-full rounded-full bg-current transition-[width] duration-700 ease-out" style={{ width: `${(m[k] / most) * 100}%` }} /></span>
              <span className="w-8 text-right text-[12.5px] tabular-nums">{(m[k] * 100).toFixed(0)}</span>
            </dd>
          ))}
        </div>
      ))}
    </dl>
  );
}

/** One letter from each face: the text face solid, the heading face as a pane over it. */
function Overlay({ letter, a, b, plate, second }) {
  const base = 640, size = 620;
  const rule = (m, cls) => m && (
    <line x1="0" x2="1000" y1={base - m.xHeight * size} y2={base - m.xHeight * size} className={cls} stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.5" />
  );
  return (
    <svg viewBox="0 0 1000 900" className="block w-full h-auto" role="img" aria-label={`${letter} in both faces, overlaid`}>
      <line x1="0" x2="1000" y1={base} y2={base} stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.35" />
      {rule(a)}
      {rule(b, SECOND)}
      <text x="500" y={base} textAnchor="middle" fontSize={size} fill="currentColor" className={SECOND} style={second}>{letter}</text>
      <text x="500" y={base} textAnchor="middle" fontSize={size} fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.75" vectorEffect="non-scaling-stroke" style={plate}>{letter}</text>
    </svg>
  );
}

/**
 * The pair as a type specimen, laid out to answer one question: do these two
 * belong together? Names, true measurements, letters over letters, your own
 * words down the sizes, and the characters people mix up.
 */
export default function SpecimenPreview({ pStyle, sStyle, pControls, sControls, bodyLineHeight, primaryFont, secondaryFont, text, lead, revealKey }) {
  const pageRef = useSoftReveal({ deps: [revealKey], stagger: 0.08 });
  const [letter, setLetter] = useState('a');
  const { display, copy, big, small } = pageType({ pStyle, sStyle, pControls, sControls, bodyLineHeight });

  const plate = { ...faceOf(pStyle), fontWeight: pStyle.fontWeight };
  const second = { ...faceOf(sStyle), fontWeight: sStyle.fontWeight };
  const a = useFontMetrics(primaryFont, pStyle.fontWeight, pStyle.fontStyle === 'italic');
  const b = useFontMetrics(secondaryFont, sStyle.fontWeight, sStyle.fontStyle === 'italic');
  // Measurements belong to the fonts on screen, never the pair before.
  const ready = a?.family === primaryFont && b?.family === secondaryFont;

  return (
    <article ref={pageRef} className="w-full max-w-[1240px] mx-auto my-2 lg:mb-24 rounded-[24px] lg:rounded-[28px] border border-border bg-card text-foreground overflow-hidden">
      {/* The two names, each in itself */}
      <header>
        {[[primaryFont, plate, 'Heading'], [secondaryFont, second, 'Subtext', SECOND]].map(([family, style, role, cls], i) => (
          <div key={role} data-reveal className={cn('px-5 lg:px-10 pt-5 lg:pt-7 pb-6 lg:pb-9', i > 0 && 'border-t border-border')}>
            <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 text-[13px] lg:text-[14px] text-muted-foreground">
              <span>{role}</span>
              <span>{describe(family)}</span>
            </div>
            <FitText className={cn('mt-3 lg:mt-4', cls)} lineClassName="leading-[1.16]" fill={0.99} max={210} style={style} watch={`${family}|${style.fontWeight}|${style.fontStyle}`}>{family}</FitText>
          </div>
        ))}
      </header>

      <Section title="Proportions" note={ready ? advice(a, b) : 'Measuring…'}>
        <div className="min-h-[90px]">{ready && <Proportions a={a} b={b} plate={plate} second={second} />}</div>
        {ready && <Bars a={a} b={b} />}
      </Section>

      <Section title="Letter by letter" note="Point at a letter to lay one face over the other.">
        <div className="grid gap-6 lg:grid-cols-12 lg:gap-10 lg:items-center">
          <div className="lg:col-span-5 rounded-[18px] bg-muted overflow-hidden"><Overlay letter={letter} a={ready && a} b={ready && b} plate={plate} second={second} /></div>
          <div className="lg:col-span-7 grid grid-cols-6 sm:grid-cols-11 gap-px" role="group" aria-label="Letters">
            {LETTERS.map((ch) => (
              <button
                key={ch}
                type="button"
                onPointerEnter={() => setLetter(ch)}
                onFocus={() => setLetter(ch)}
                onClick={(e) => { setLetter(ch); if (e.detail > 0) e.currentTarget.blur(); }}
                aria-pressed={letter === ch}
                className={cn('h-11 lg:h-[54px] rounded-[10px] flex items-center justify-center text-[22px] lg:text-[28px] leading-none outline-none transition-colors duration-100', letter === ch ? 'bg-foreground text-background' : 'hover:bg-muted focus-visible:bg-muted')}
                style={plate}
              >
                {ch}
              </button>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Down the sizes" note="Your own words, from a banner to a footnote.">
        <div>
          {BANNERS.map(([wide, narrow, cls]) => (
            <div key={wide} className={cn('flex items-baseline gap-4 lg:gap-8 py-3 lg:py-4 border-b border-border', cls)}>
              <span className="w-7 shrink-0 text-[12px] text-muted-foreground tabular-nums">
                <span className="sm:hidden">{Math.round(narrow * big)}</span><span className="hidden sm:inline">{Math.round(wide * big)}</span>
              </span>
              {/* Long lines run off the edge, as they would on a sheet. */}
              <p className="flex-1 min-w-0 overflow-hidden whitespace-nowrap pb-[0.18em] [mask-image:linear-gradient(to_right,#000_86%,transparent)]" style={display(`calc(var(--size) * ${big})`, 1.16)}>{text}</p>
            </div>
          ))}
          {[[22, 1.4], [16, 1.55], [12, 1.55]].map(([size, lh]) => (
            <div key={size} className="flex items-baseline gap-4 lg:gap-8 py-4 lg:py-5 border-b last:border-0 last:pb-0 border-border">
              <span className="w-7 shrink-0 text-[12px] text-muted-foreground tabular-nums">{Math.round(size * small)}</span>
              <p className="max-w-[46em] [text-wrap:pretty]" style={copy(size, lh)}>{lead}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Easily confused" note="If you can’t tell these apart, keep the face for headlines.">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-9">
          {LOOKALIKES.map(([chars, what]) => (
            <div key={chars}>
              <div className="text-[44px] xl:text-[58px] leading-[1.2] tracking-[0.04em]" style={plate}>{chars}</div>
              <div className={cn('text-[44px] xl:text-[58px] leading-[1.2] tracking-[0.04em]', SECOND)} style={second}>{chars}</div>
              <div className="mt-2 text-[12.5px] text-muted-foreground">{what}</div>
            </div>
          ))}
        </div>
      </Section>
    </article>
  );
}
