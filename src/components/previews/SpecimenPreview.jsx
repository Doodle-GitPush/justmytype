import { FONT_METADATA } from '../../data/fonts';
import useFontMetrics from '../../hooks/useFontMetrics';
import { useSoftReveal } from '../../hooks/useTypeReveal';
import { pageType } from '../../lib/pageType';
import { faceOf } from '../../lib/typeStyles';
import { cn } from '@/lib/utils';
import FitBlock from './FitBlock';

const RED = 'text-[#e2321a] dark:text-[#ff6a4d]';
const WEIGHTS = { 100: 'Thin', 200: 'Extra Light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semi Bold', 700: 'Bold', 800: 'Extra Bold', 900: 'Black' };

const metaOf = (family) => FONT_METADATA.find((f) => f.family === family);

/** "Sans serif, with italics" */
const describe = (m) => (m ? `${m.category?.toLowerCase().replace(/^./, (c) => c.toUpperCase())}${m.hasItalic ? ', with italics' : ''}` : '');

/** What the measurements say, in a sentence someone can act on. */
const advice = (a, b) => {
  const r = a.xHeight / b.xHeight;
  if (!Number.isFinite(r)) return null;
  if (Math.abs(1 - r) < 0.025) return 'Their small letters are the same height, so they look equal at equal sizes.';
  return `At one size ${r > 1 ? a.family : b.family} looks bigger. To match them, set ${b.family} at ${Math.round(r * 100)}% of ${a.family}’s size.`;
};

/**
 * One face's half: its name, its Aa and the weights it comes in. The pair's
 * two Aa's are the same size and share a baseline, drawn across both; the
 * upper line is this face's own x-height, so a difference shows as a step.
 */
function Half({ family, style, metrics, size, className }) {
  const m = metaOf(family);
  const weights = m?.weights?.length ? m.weights : [400];
  return (
    <section aria-label={family} className={cn('min-w-0 overflow-hidden row-span-3 grid grid-cols-[minmax(0,1fr)] grid-rows-subgrid px-4 lg:px-9 pt-4 lg:pt-7', className)}>
      <div data-reveal className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between gap-x-4 min-w-0 text-foreground">
        <h2 className="text-[17px] lg:text-[22px] leading-[1.35] truncate" style={style}>{family}</h2>
        <p className="shrink-0 text-[12px] text-muted-foreground">{describe(m)}</p>
      </div>
      <div className="relative min-h-0">
        <div data-reveal aria-hidden="true" className="absolute inset-x-0 top-[calc(50%-1.65em)] flex items-baseline justify-center leading-[1]" style={{ fontSize: size }}>
          {/* A post taller than any letter: it sets the baseline 2em down,
              wherever the face would have put it, so both halves agree. */}
          <span className="relative w-0 h-[2em]">
            <span className="absolute -inset-x-[100vw] top-full border-t border-foreground/20" />
            {metrics && <span className="absolute -inset-x-[100vw] border-t border-dashed border-current opacity-40" style={{ bottom: `${metrics.xHeight}em` }} />}
          </span>
          <span className="whitespace-nowrap" style={{ ...style, letterSpacing: 0 }}>Aa</span>
        </div>
      </div>
      <p data-reveal className="flex flex-wrap content-start gap-x-3 lg:gap-x-4 gap-y-0.5 pb-4 lg:pb-6 text-[13px] lg:text-[15px] leading-[1.5] text-foreground">
        {weights.map((w) => <span key={w} style={{ ...style, fontWeight: w }}>{WEIGHTS[w] ?? w}</span>)}
      </p>
    </section>
  );
}

/**
 * The pair at a glance, on one screen: the two faces side by side at the
 * same size, and under each, what it's for. Your headline sits below the
 * heading face and your text below the text face.
 */
export default function SpecimenPreview({ pStyle, sStyle, pControls, sControls, bodyLineHeight, primaryFont, secondaryFont, text, lead, revealKey }) {
  const ref = useSoftReveal({ deps: [revealKey], stagger: 0.05 });
  const { big, display, copy } = pageType({ pStyle, sStyle, pControls, sControls, bodyLineHeight });
  const head = { ...faceOf(pStyle), fontWeight: pStyle.fontWeight };
  const body = { ...faceOf(sStyle), fontWeight: sStyle.fontWeight };

  const ma = useFontMetrics(primaryFont, pStyle.fontWeight, pStyle.fontStyle === 'italic');
  const mb = useFontMetrics(secondaryFont, sStyle.fontWeight, sStyle.fontStyle === 'italic');
  // Measurements belong to the fonts on screen, never the pair before.
  const a = ma?.family === primaryFont ? ma : null, b = mb?.family === secondaryFont ? mb : null;
  // As big as the wider of the two allows, and the same for both.
  const widest = Math.max(1.1, a?.widthOf('Aa') ?? 0, b?.widthOf('Aa') ?? 0);
  const size = `min(calc((50cqw - 34px) / ${widest.toFixed(3)}), 42cqh)`;

  return (
    <article ref={ref} className="w-full max-w-[1240px] mx-auto my-1 h-[min(calc(100dvh-190px),600px)] min-h-[460px] lg:h-[calc(100dvh-178px)] rounded-[24px] lg:rounded-[28px] border border-border bg-card text-foreground overflow-hidden [container-type:size] grid grid-cols-2 grid-rows-[auto_minmax(0,1fr)_auto_auto]">
      <Half family={primaryFont} style={head} metrics={a} size={size} />
      <Half family={secondaryFont} style={body} metrics={b} size={size} className={cn('border-l border-border', RED)} />
      <div className="col-span-2 grid lg:grid-cols-2 border-t border-border">
        <div data-reveal className="px-4 lg:px-9 pt-4 lg:py-7">
          <h3 className="sr-only">{text}</h3>
          <div aria-hidden="true"><FitBlock max={34 * big} height={104} style={{ ...display(0, 1.14), fontSize: undefined }} watch={`${primaryFont}|${pStyle.fontWeight}|${pStyle.fontStyle}|${pStyle.letterSpacing}|${pStyle.textTransform}`}>{text}</FitBlock></div>
        </div>
        <div data-reveal className="px-4 lg:px-9 pt-2 pb-4 lg:py-7">
          <p className="line-clamp-4 lg:line-clamp-3 text-foreground/80 [text-wrap:pretty]" style={copy(15, 1.55)}>{lead}</p>
          <p className="hidden lg:block mt-2.5 text-[12px] leading-snug text-muted-foreground min-h-[1.4em]">{a && b ? advice(a, b) : ''}</p>
        </div>
      </div>
    </article>
  );
}
