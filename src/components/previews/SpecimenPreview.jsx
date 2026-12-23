import { useRef } from 'react';
import { FONT_METADATA } from '../../data/fonts';
import useFontMetrics from '../../hooks/useFontMetrics';
import { useSoftReveal } from '../../hooks/useTypeReveal';
import { pageType } from '../../lib/pageType';
import { faceOf } from '../../lib/typeStyles';
import { cn } from '@/lib/utils';
import FitText from './FitText';

// Printed in two inks: black, and this.
const RED = 'text-[#e2321a] dark:text-[#ff6a4d]';

// Each weight, saying its own name.
const WEIGHT_WORDS = {
  100: ['Thin', 'Thin ice'], 200: ['Extra Light', 'Barely a breeze'], 300: ['Light', 'Light supper'],
  400: ['Regular', 'Regular hours'], 500: ['Medium', 'Medium rare'], 600: ['Semi Bold', 'Semi-detached'],
  700: ['Bold', 'Bold claims'], 800: ['Extra Bold', 'Loud neighbours'], 900: ['Black', 'Black coffee'],
};

// A playbill, each line filling the measure. [words, face, weight]
const PLAYBILL = [
  ['One night only at the town library', 'text', 'mid'],
  ['The Levitating', 'head', 'heavy'],
  ['Librarian', 'head', 'heavy'],
  ['twelve shelves up and still reading', 'text', 'light'],
  ['No Ladder', 'head', 'heavy'],
  ['no wires, no explanation', 'text', 'mid'],
  ['Doors 7.30', 'head', 'heavy'],
  ['Silence is requested & usually given', 'text', 'light'],
];

const SETTINGS = [
  [20, 1.45, 'The lighthouse keeper kept two diaries. In the first he wrote down the weather, the ships and the hours of the lamp. In the second he wrote down what the weather, the ships and the lamp had said to him.'],
  [15, 1.55, 'Nobody knew about the second until the spring inspection, when a young man from the mainland, sent to count the lamp oil, opened the wrong drawer. He read for an hour standing up. Then he sat down, lit the stove, and read until the tide had gone out and come back in again. He never did count the oil.'],
  [12, 1.6, 'His report, which is still on file, runs to a single line: “All in order, and better company than expected.” It was accepted without comment. The keeper was given a new coat, a second lamp and, at the young man’s particular request, a box of forty blank notebooks. The boat that brought them stayed the night, on account of the weather, which had apparently been asking after everyone by name.'],
];

const MENU = [
  ['Leek & potato soup', 'Brown bread, too much butter', '6.50'],
  ['Mackerel, grilled', 'Gooseberries and burnt lemon', '14.80'],
  ['A pie for two', 'Or for one, no questions asked', '23.00'],
  ['Quince tart', 'Cold cream', '7.25'],
];
const TRAINS = [
  ['19.42', 'Kraków Główny', '3'], ['20.05', 'Málaga', '11'], ['21.30', 'Århus', '7'],
  ['22.18', 'Besançon', '2'], ['23.56', 'Łódź', '14'], ['00.10', 'Göteborg', '9'],
];

const weightsOf = (family) => {
  const w = FONT_METADATA.find((m) => m.family === family)?.weights;
  return w?.length ? w : [400];
};
const nearest = (all, want) => all.reduce((best, w) => (Math.abs(w - want) < Math.abs(best - want) ? w : best), all[0]);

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

/** A line of the playbill, with the size it came to in the margin. */
function BillLine({ children, style, watch, red }) {
  const sizeRef = useRef(null);
  return (
    <div data-reveal className="grid grid-cols-1 lg:grid-cols-[44px_minmax(0,1fr)] items-center">
      <span ref={sizeRef} aria-hidden="true" className="hidden lg:block text-[12px] text-muted-foreground tabular-nums" />
      <FitText sizeRef={sizeRef} fill={0.995} max={360} className={cn(red && RED)} lineClassName="leading-[1.12]" style={style} watch={watch}>{children}</FitText>
    </div>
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
      <text x={wa + gap} y={top} fontSize={size} fill="currentColor" className={RED} style={{ ...second, letterSpacing: 0 }}>{word}</text>
      {lines(a, 0, wa, undefined)}
      {lines(b, wa + gap, wb, RED)}
    </svg>
  );
}

/**
 * The pair as a printed type specimen: not the letters laid out for
 * inspection (that's Glyphs) but the two faces at work. A title page, every
 * weight, a playbill, running text, and a menu and timetable for the figures
 * and accents.
 */
export default function SpecimenPreview({ pStyle, sStyle, pControls, sControls, bodyLineHeight, primaryFont, secondaryFont, text, lead, revealKey }) {
  const pageRef = useSoftReveal({ deps: [revealKey], stagger: 0.05 });
  const { display, copy, headline } = pageType({ pStyle, sStyle, pControls, sControls, bodyLineHeight });

  const head = { ...faceOf(pStyle), fontWeight: pStyle.fontWeight };
  const body = { ...faceOf(sStyle), fontWeight: sStyle.fontWeight };
  const headWeights = weightsOf(primaryFont);
  const bodyWeights = weightsOf(secondaryFont);
  const ink = {
    head: { heavy: { ...head, fontWeight: nearest(headWeights, 800) } },
    text: { mid: { ...body, fontWeight: nearest(bodyWeights, 500) }, light: { ...body, fontWeight: nearest(bodyWeights, 300) } },
  };
  // Everything either face comes in, heading on the left, text on the right.
  const rungs = [...new Set([...headWeights, ...bodyWeights])].sort((a, b) => a - b);

  const a = useFontMetrics(primaryFont, pStyle.fontWeight, pStyle.fontStyle === 'italic');
  const b = useFontMetrics(secondaryFont, sStyle.fontWeight, sStyle.fontStyle === 'italic');
  // Measurements belong to the fonts on screen, never the pair before.
  const ready = a?.family === primaryFont && b?.family === secondaryFont;

  return (
    <article ref={pageRef} className="w-full max-w-[1240px] mx-auto my-2 lg:mb-24 rounded-[24px] lg:rounded-[28px] border border-border bg-card text-foreground overflow-hidden">
      {/* Title page */}
      <header className="relative bg-[#e2321a] text-white px-5 lg:px-10 pt-6 lg:pt-9 pb-6 lg:pb-9 overflow-hidden">
        <FitText className="text-[#1a0300]" fill={0.995} max={330} lineClassName="leading-[1.1]" style={head} watch={`${primaryFont}|${head.fontWeight}|${head.fontStyle}`}>{primaryFont}</FitText>
        <div className="flex items-center justify-between gap-6 my-1 lg:-my-3">
          <p data-reveal className="text-[13px] lg:text-[15px] leading-relaxed text-white/85 max-w-[16em]" style={body}>{describe(primaryFont)}</p>
          <span aria-hidden="true" className="text-[150px] lg:text-[320px] leading-[1]" style={body}>&amp;</span>
          <p data-reveal className="text-[13px] lg:text-[15px] leading-relaxed text-white/85 max-w-[16em] text-right" style={body}>{describe(secondaryFont)}</p>
        </div>
        <FitText fill={0.995} max={330} lineClassName="leading-[1.1]" style={body} watch={`${secondaryFont}|${body.fontWeight}|${body.fontStyle}`} className="text-right">{secondaryFont}</FitText>
      </header>

      {/* Weights */}
      <section className="px-5 lg:px-10 py-8 lg:py-14">
        {rungs.map((w) => (
          <div key={w} data-reveal className="grid grid-cols-2 gap-5 lg:gap-10 items-baseline border-b border-border last:border-0 py-2 lg:py-2.5">
            {[[primaryFont, headWeights, head], [secondaryFont, bodyWeights, body, RED]].map(([family, has, style, cls]) => (
              <div key={family} className={cn('min-w-0 flex items-baseline justify-between gap-4', cls)}>
                {has.includes(w) && (
                  <>
                    <span className="min-w-0 truncate pb-[0.14em] text-[clamp(16px,4.3vw,30px)] lg:text-[33px] xl:text-[46px] leading-[1.2]" style={{ ...style, fontWeight: w }}>{WEIGHT_WORDS[w]?.[1] ?? 'In between'}</span>
                    <span className="hidden sm:inline shrink-0 text-[12px] text-muted-foreground tabular-nums">{w}</span>
                  </>
                )}
              </div>
            ))}
          </div>
        ))}
      </section>

      {/* The playbill */}
      <section className="border-t border-border px-5 lg:px-10 py-9 lg:py-16 flex flex-col gap-1 lg:gap-0">
        {PLAYBILL.map(([words, face, weight]) => (
          <BillLine key={words} red={face === 'text'} style={ink[face][weight]} watch={`${face === 'head' ? primaryFont : secondaryFont}|${ink[face][weight].fontWeight}`}>{words}</BillLine>
        ))}
      </section>

      {/* Running text, under your own headline */}
      <section className="border-t border-border px-5 lg:px-10 py-10 lg:py-20">
        <h2 data-reveal className="max-w-[15em] [text-wrap:balance] [overflow-wrap:anywhere]" style={display(headline(text, [[60, 28, 4, 52], [0, 34, 5.4, 72]]), 1.05)}>{text}</h2>
        <p data-reveal className="mt-4 lg:mt-6 max-w-[34em] text-foreground/75 [text-wrap:pretty]" style={copy(20, 1.45)}>{lead}</p>
        <div className="mt-9 lg:mt-14 grid gap-9 lg:grid-cols-[1.15fr_1.1fr_1fr] lg:gap-12">
          {SETTINGS.map(([size, lh, words]) => (
            <div key={size} data-reveal>
              <div className="mb-3 pt-3 border-t border-foreground text-[12px] text-muted-foreground tabular-nums">{size} on {Math.round(size * lh)}</div>
              <p className="[text-wrap:pretty] [hyphens:auto]" lang="en" style={copy(size, lh)}>{words}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Figures and accents, in the wild */}
      <section className="border-t border-border grid lg:grid-cols-2">
        <div className="bg-foreground text-background px-5 lg:px-10 py-10 lg:py-16">
          <h3 className="text-[46px] lg:text-[72px] leading-[1.05] tracking-[-0.02em]" style={head}>Supper</h3>
          <div className="mt-6 lg:mt-10">
            {MENU.map(([dish, what, price]) => (
              <div key={dish} data-reveal className="grid grid-cols-[1fr_auto] gap-x-5 py-4 border-t border-background/20">
                <span className="text-[19px] lg:text-[24px] leading-[1.25]" style={head}>{dish}</span>
                <span className="text-[19px] lg:text-[24px] leading-[1.25] tabular-nums" style={head}>{price}</span>
                <span className="mt-0.5 text-[14.5px] lg:text-[16px] opacity-70" style={body}>{what}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="px-5 lg:px-10 py-10 lg:py-16">
          <h3 className={cn('text-[46px] lg:text-[72px] leading-[1.05] tracking-[-0.02em]', RED)} style={body}>Night trains</h3>
          <div className="mt-6 lg:mt-10">
            {TRAINS.map(([time, place, platform]) => (
              <div key={place} data-reveal className="grid grid-cols-[84px_1fr_auto] xl:grid-cols-[120px_1fr_auto] items-baseline gap-x-3 py-2.5 lg:py-[11px] border-t border-border text-[21px] xl:text-[27px] leading-[1.25]" style={body}>
                <span className="tabular-nums" style={head}>{time}</span>
                <span className="truncate">{place}</span>
                <span className="tabular-nums text-muted-foreground">{platform}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* A note for the printer */}
      <footer className="border-t border-border px-5 lg:px-10 py-9 lg:py-14 grid gap-7 lg:grid-cols-[1fr_320px] lg:gap-14 lg:items-center">
        <div className="min-h-[60px]">{ready && <Proportions a={a} b={b} plate={head} second={body} />}</div>
        <p className="text-[14px] lg:text-[15px] leading-relaxed text-muted-foreground">{ready ? advice(a, b) : 'Measuring…'}</p>
      </footer>
    </article>
  );
}
