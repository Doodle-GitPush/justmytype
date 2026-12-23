import { SAMPLE } from '../../data/content';
import { useTypeReveal, useSoftReveal } from '../../hooks/useTypeReveal';
import { CONTROL_DEFAULTS, faceOf } from '../../lib/typeStyles';
import { cn } from '@/lib/utils';

/** The headline fills its space, so it's sized by how much there is of it. */
const headlineSize = (length, scale) => {
  const [lo, vw, hi] = length > 90 ? [28, 4, 48] : length > 50 ? [32, 5.2, 64] : length > 24 ? [38, 6.4, 84] : [46, 9, 120];
  return `clamp(${lo * scale}px, ${vw * scale}vw, ${hi * scale}px)`;
};

const PRINCIPLES = [
  ['Contrast is key', 'Pair a serif with a sans, or a loud face with a quiet one, so each has a job.'],
  ['Match the x-heights', 'Faces with lowercase letters of a similar height sit together without a fuss.'],
  ['Avoid near-twins', 'Two fonts that almost match look like a mistake. Go further apart, or use one.'],
];

/**
 * The pair as a magazine feature: a headline at full voice, a plate made of
 * the type itself, and long columns to see how the text face reads.
 *
 * Sizes are the layout's own, moved by the Size and Line height settings in
 * proportion, so turning them up still turns the page up.
 */
export default function ArticlePreview({ pStyle, sStyle, pControls, sControls, bodyLineHeight, primaryFont, secondaryFont, text, lead, revealKey }) {
  // Deliberately not keyed on `text`: re-splitting on every keystroke would
  // replay the reveal while the user is still typing. The heading's `key`
  // keeps the DOM correct; the animation only replays on a new pairing.
  const headingRef = useTypeReveal({ type: 'lines', animate: 'lines', stagger: 0.09, deps: [revealKey] });
  const pageRef = useSoftReveal({ deps: [revealKey], delay: 0.2 });

  const big = pControls.size / CONTROL_DEFAULTS.heading.size;
  const small = sControls.size / CONTROL_DEFAULTS.subtext.size;
  const tight = pControls.lh / CONTROL_DEFAULTS.heading.lh;
  const loose = bodyLineHeight / CONTROL_DEFAULTS.subtext.lh;

  const display = (size, lineHeight = 1.04) => ({
    ...pStyle, fontSize: typeof size === 'number' ? `${size * big}px` : size, lineHeight: lineHeight * tight, letterSpacing: `${pControls.ls - 0.02}em`,
  });
  const copy = (size, lineHeight = 1.62) => ({ ...sStyle, fontSize: `${size * small}px`, lineHeight: lineHeight * loose });
  // Labels and the plate keep the face but not the colour, size or outline.
  const label = { ...faceOf(sStyle), letterSpacing: sStyle.letterSpacing };
  const plate = { ...faceOf(pStyle), fontWeight: pStyle.fontWeight };

  return (
    <article
      ref={pageRef}
      className="w-full max-w-[1120px] mx-auto my-2 lg:mb-24 rounded-[24px] lg:rounded-[28px] border border-border bg-card text-foreground overflow-hidden"
    >
      {/* Masthead */}
      <div data-reveal className="flex items-center justify-between gap-4 px-5 lg:px-10 h-12 lg:h-14 border-b border-border text-[12px] lg:text-[13px] text-muted-foreground" style={label}>
        <span className="text-foreground">The Type Review</span>
        <span className="hidden sm:inline">Craft</span>
        <span>No. 12</span>
      </div>

      {/* Opening: headline over standfirst and byline */}
      <header className="px-5 lg:px-10 pt-9 lg:pt-16 pb-8 lg:pb-12">
        <h1 key={text} ref={headingRef} className="max-w-[15em] [text-wrap:balance] [overflow-wrap:anywhere]" style={display(headlineSize(text.length, big), 1.02)}>
          {text}
        </h1>
        <div className="mt-7 lg:mt-12 grid gap-6 lg:grid-cols-12 lg:gap-10 items-end">
          <p data-reveal className="lg:col-span-7 [text-wrap:pretty]" style={copy(21, 1.42)}>{lead}</p>
          <div data-reveal className="lg:col-span-4 lg:col-start-9 text-[13px] leading-relaxed text-muted-foreground lg:text-right" style={label}>
            <div className="text-foreground">Words by Alex Rivera</div>
            <div>Six-minute read</div>
          </div>
        </div>
      </header>

      {/* The plate: type standing in for a photograph */}
      <figure data-reveal className="px-3 lg:px-4">
        <div className="relative h-[240px] lg:h-[440px] rounded-[16px] lg:rounded-[20px] bg-foreground text-background overflow-hidden select-none" aria-hidden="true">
          <span className="absolute left-[4%] bottom-0 leading-[0.8] text-[54vw] sm:text-[270px] lg:text-[540px] translate-y-[8%]" style={plate}>Ag</span>
          <span className="absolute right-[5%] top-[8%] leading-none text-[88px] lg:text-[190px] opacity-60" style={{ ...faceOf(sStyle), fontWeight: sStyle.fontWeight }}>&amp;</span>
        </div>
        <figcaption className="flex justify-between gap-4 px-2 lg:px-6 pt-3 text-[12px] text-muted-foreground" style={label}>
          <span>{primaryFont}, in large</span>
          <span className="text-right">Ampersand in {secondaryFont}</span>
        </figcaption>
      </figure>

      {/* The story */}
      <div className="px-5 lg:px-10 pt-10 lg:pt-16">
        <div data-reveal className="lg:columns-2 gap-12 [&>p+p]:mt-[1.1em] [hyphens:auto]" lang="en" style={copy(17)}>
          <p>
            <span className="float-left pr-[0.08em] mt-[0.055em] text-[5.5em] leading-[0.76]" style={{ ...plate, color: pStyle.color }}>{SAMPLE.body1[0]}</span>
            {SAMPLE.body1.slice(1)}
          </p>
          <p>{SAMPLE.body2}</p>
          <p>{SAMPLE.body3}</p>
        </div>
      </div>

      <blockquote data-reveal className="mx-5 lg:mx-10 my-10 lg:my-16 py-8 lg:py-12 border-y border-border">
        <p className="max-w-[20em] mx-auto text-center [text-wrap:balance] max-lg:!text-[26px]" style={display(44, 1.14)}>“{SAMPLE.quote}”</p>
      </blockquote>

      <section className="px-5 lg:px-10 grid gap-8 lg:grid-cols-12 lg:gap-10">
        <h2 data-reveal className="lg:col-span-4 [text-wrap:balance]" style={display(34, 1.1)}>Three rules worth breaking later</h2>
        <ol className="lg:col-span-8">
          {PRINCIPLES.map(([title, body], i) => (
            <li key={title} data-reveal className={cn('grid grid-cols-[44px_1fr] lg:grid-cols-[72px_1fr] gap-x-2 py-5 lg:py-6', i > 0 && 'border-t border-border', i === 0 && 'pt-0 lg:pt-1')}>
              <span className="text-foreground/35 tabular-nums" style={{ ...display(30, 1), color: undefined }}>{i + 1}</span>
              <div>
                <h3 style={display(21, 1.2)}>{title}</h3>
                <p className="mt-1.5 text-foreground/75" style={copy(16, 1.5)}>{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <p data-reveal className="px-5 lg:px-10 pt-10 lg:pt-14 pb-12 lg:pb-16 lg:ml-auto lg:w-2/3 lg:pl-2" style={copy(17)}>
        {SAMPLE.body4} <span aria-hidden="true" className="inline-block w-[0.55em] h-[0.55em] bg-foreground ml-1" />
      </p>
    </article>
  );
}
