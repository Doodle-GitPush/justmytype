import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { gsap, useGSAP, SplitText, ScrollTrigger, EASE, DUR, prefersReducedMotion } from '@/lib/gsap';
import { FONT_METADATA } from '../../data/fonts';
import { pageType } from '../../lib/pageType';
import { cn } from '@/lib/utils';

const NAV_LINKS = ['Styles', 'Glyphs', 'Licensing'];
const HEADLINE = [[90, 30, 4.2, 56], [50, 34, 5.6, 76], [24, 42, 7.2, 104], [0, 54, 11, 168]];
const TICKER = ['Hamburgefonstiv', 'Quartz & Jade', 'Sphinx', 'No. 1984', 'Waltz', 'Øresund', 'Fjordic', '“Vexed?”'];
const QUESTIONS = [
  ['Can I use it for a client?', 'Yes. The licence covers work you make for other people, as well as your own.'],
  ['What’s in the download?', 'Desktop and web files for both faces, in every weight shown on this page.'],
  ['Do updates cost extra?', 'No. When we draw something new, it turns up in your account.'],
];
const INCLUDED = ['Both faces, every weight', 'Desktop, web and app', 'A team of up to five', 'Updates for good'];
const WEIGHT_NAMES = { 100: 'Thin', 200: 'Extra Light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semi Bold', 700: 'Bold', 800: 'Extra Bold', 900: 'Black' };

/** Up to five of the weights a family ships, spread from its lightest to its heaviest. */
const ladder = (family) => {
  const all = FONT_METADATA.find((m) => m.family === family)?.weights ?? [400];
  if (all.length <= 5) return all;
  return [...new Set([0, 1, 2, 3, 4].map((i) => all[Math.round((i / 4) * (all.length - 1))]))];
};

// The view fills the preview pane and scrolls with it, so the element that
// actually scrolls differs by breakpoint (the app root on phones, an inner
// div on desktop). ScrollTrigger needs whichever it is right now.
const findScrollParent = (el) => {
  let node = el?.parentElement;
  while (node) {
    const style = getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) return node;
    node = node.parentElement;
  }
  return window;
};

/** The name, sized to run from edge to edge whatever the face's width. */
function Wordmark({ style, watch }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const box = el.parentElement;
    const fit = () => {
      el.style.fontSize = '100px';
      el.style.fontSize = `${Math.min(420, (100 * box.clientWidth * 0.95) / el.offsetWidth)}px`;
    };
    fit();
    document.fonts.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    // A face that's still on its way in changes the width when it lands.
    document.fonts.addEventListener('loadingdone', fit);
    return () => { ro.disconnect(); document.fonts.removeEventListener('loadingdone', fit); };
  }, [watch]);
  return (
    <div aria-hidden="true" className="mt-10 lg:mt-14 text-center whitespace-nowrap select-none">
      <span ref={ref} className="inline-block leading-[0.95] -mb-[0.12em]" style={style}>JustMyType</span>
    </div>
  );
}

/**
 * The pair as a website — one that's selling the pair itself. A single page,
 * edge to edge: a colour field with the headline over its own first letter,
 * then the weights, the text face, the price and the questions, down to a
 * footer signed at full width.
 */
export default function HeroPreview({ pStyle, sStyle, pControls, sControls, bodyLineHeight, primaryFont, secondaryFont, text, lead, revealKey }) {
  const scope = useRef(null);
  const letterRef = useRef(null);
  const { display, copy, label, plate, headline } = pageType({ pStyle, sStyle, pControls, sControls, bodyLineHeight });
  const initial = [...text.trim()][0] ?? 'A';
  const weights = ladder(primaryFont);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return undefined;
      const q = gsap.utils.selector(scope);

      gsap.timeline({ defaults: { ease: EASE.out } })
        .from(q('[data-nav]'), { opacity: 0, y: -8, duration: DUR.base, stagger: 0.05 }, 0.1)
        .from(letterRef.current, { yPercent: 18, opacity: 0, duration: 1.1, ease: EASE.type }, 0)
        .from(q('[data-late]'), { opacity: 0, y: 16, duration: DUR.slow, stagger: 0.08 }, 0.45);

      const split = SplitText.create(q('[data-title]'), {
        type: 'lines',
        mask: 'lines',
        autoSplit: true,
        onSplit: (self) => {
          // Room inside each mask for tails and accents, taken back outside.
          self.masks.forEach((mask, i) => {
            self.lines[i].style.padding = '0.18em 0.06em 0.28em';
            mask.style.margin = '-0.18em -0.06em -0.28em';
          });
          return gsap.from(self.lines, { yPercent: 110, opacity: 0, duration: DUR.type, ease: EASE.type, stagger: 0.09, delay: 0.15 });
        },
      });

      const scroller = findScrollParent(scope.current);
      q('[data-scroll-in]').forEach((el) => {
        gsap.from(el, {
          opacity: 0, y: 28, duration: DUR.slow, ease: EASE.out,
          scrollTrigger: { trigger: el, scroller, start: 'top bottom-=40', once: true },
        });
      });

      const settle = setTimeout(() => ScrollTrigger.refresh(), 400);
      document.fonts.ready.then(() => ScrollTrigger.refresh());
      return () => { clearTimeout(settle); split.revert(); };
    },
    { scope, dependencies: [revealKey], revertOnUpdate: true }
  );

  // The big letter leans away from the pointer, just enough to feel deep.
  const onPointerMove = (e) => {
    if (e.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const r = e.currentTarget.getBoundingClientRect();
    gsap.to(letterRef.current, {
      x: ((e.clientX - r.left) / r.width - 0.5) * -46, y: ((e.clientY - r.top) / r.height - 0.5) * -30,
      duration: 1.2, ease: 'power3.out', overwrite: 'auto',
    });
  };

  return (
    <div ref={scope} className="w-full max-w-[1240px] mx-auto my-2 lg:mb-24 rounded-[24px] lg:rounded-[28px] border border-border bg-card text-foreground overflow-hidden">
      {/* Opening */}
      <section
        onPointerMove={onPointerMove}
        className="relative isolate flex flex-col min-h-[560px] lg:min-h-[max(560px,calc(100vh-200px))] bg-[#ff5316] text-[#140700] overflow-hidden"
      >
        <span
          ref={letterRef}
          aria-hidden="true"
          className="absolute -z-10 right-[-3%] bottom-[-0.12em] leading-[0.8] text-[min(118vw,560px)] lg:text-[clamp(620px,62vw,900px)] text-[#e8420a] select-none pointer-events-none"
          style={plate}
        >
          {initial}
        </span>

        <nav className="flex items-center justify-between gap-4 px-5 lg:px-9 pt-5 lg:pt-7 text-[13px] lg:text-[14px]" style={label}>
          <span data-nav className="text-[16px] lg:text-[18px]" style={plate}>JustMyType</span>
          <span className="hidden md:flex gap-7">
            {NAV_LINKS.map((item) => <span data-nav key={item}>{item}</span>)}
          </span>
          <span data-nav className="h-9 px-4 rounded-full bg-[#140700] text-[#ffe9df] flex items-center">Get the pair</span>
        </nav>

        <div className="mt-auto px-5 lg:px-9 pt-24 pb-6 lg:pb-9">
          <h1 key={text} data-title className="max-w-[11em] [text-wrap:balance] [overflow-wrap:anywhere]" style={display(headline(text, HEADLINE), 0.98)}>
            {text}
          </h1>
          <div className="mt-7 lg:mt-10 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <p data-late className="max-w-[31em] [text-wrap:pretty]" style={copy(18, 1.45)}>{lead}</p>
            <div className="shrink-0 flex items-center gap-2 text-[14px] lg:text-[15px]" style={label}>
              <span data-late className="h-12 pl-6 pr-5 rounded-full bg-[#140700] text-[#ffe9df] flex items-center gap-2.5">Try it free <ArrowRight size={16} /></span>
              <span data-late className="h-12 px-5 rounded-full ring-1 ring-inset ring-[#140700]/35 flex items-center">See every style</span>
            </div>
          </div>
        </div>
      </section>

      {/* Ticker: the two faces, turn about */}
      <div aria-hidden="true" className="border-b border-border overflow-hidden whitespace-nowrap py-5 lg:py-7">
        <div className="inline-flex motion-safe:animate-[jmt-ticker_38s_linear_infinite]">
          {[0, 1].map((copyNo) => (
            <span key={copyNo} className="inline-flex items-baseline shrink-0">
              {TICKER.map((word, i) => (
                <span key={word} className={cn('px-5 lg:px-7 text-[28px] lg:text-[40px] leading-[1.25]', i % 2 && 'text-foreground/45')} style={i % 2 ? { ...label, fontWeight: sStyle.fontWeight } : plate}>{word}</span>
              ))}
            </span>
          ))}
        </div>
      </div>

      {/* Introduction */}
      <section className="px-5 lg:px-9 py-16 lg:py-32 grid gap-6 lg:grid-cols-12 lg:gap-10">
        <h2 data-scroll-in className="lg:col-span-7 [text-wrap:balance] max-lg:!text-[34px]" style={display(60, 1.04)}>One to speak up, one to explain</h2>
        <div data-scroll-in className="lg:col-span-4 lg:col-start-9 lg:pt-3">
          <p className="[text-wrap:pretty] text-foreground/80" style={copy(18, 1.55)}>{primaryFont} carries the headline. {secondaryFont} takes it from there, down to the smallest print. Set together, neither has to shout.</p>
          <span className="mt-5 inline-flex items-center gap-2 text-[15px] border-b border-foreground pb-0.5" style={label}>Read the story <ArrowRight size={15} /></span>
        </div>
      </section>

      {/* Weights: a plain list, right across the page */}
      <section>
        {weights.map((w) => (
          <div key={w} data-scroll-in className="flex items-baseline justify-between gap-5 px-5 lg:px-9 py-3 lg:py-4 border-t border-border">
            <span className="min-w-0 truncate pb-[0.14em] leading-[1.1] text-[40px] sm:text-[60px] lg:text-[clamp(72px,8vw,116px)] tracking-[-0.02em]" style={{ ...plate, fontWeight: w }}>Marmalade</span>
            <span className="shrink-0 text-[13px] text-muted-foreground tabular-nums text-right" style={label}><span className="hidden sm:inline">{WEIGHT_NAMES[w] ?? ''} </span>{w}</span>
          </div>
        ))}
      </section>

      {/* The text face: picture one side, words the other, both to the edge */}
      <section className="border-t border-border grid lg:grid-cols-2">
        <div aria-hidden="true" className="relative h-[320px] lg:h-auto lg:min-h-[600px] bg-[#ffd3c2] text-[#3a1204] overflow-hidden flex items-center justify-center">
          <span className="text-[320px] lg:text-[clamp(460px,44vw,640px)] leading-[0.8]" style={{ ...label, fontWeight: sStyle.fontWeight }}>&amp;</span>
        </div>
        <div className="px-5 lg:px-14 py-14 lg:py-24 flex flex-col justify-center">
          <h2 data-scroll-in className="[text-wrap:balance] max-lg:!text-[30px]" style={display(42, 1.08)}>Comfortable at any size</h2>
          <p data-scroll-in className="mt-5 text-foreground/80 [text-wrap:pretty]" style={copy(18, 1.55)}>Long paragraphs stay easy on the eye, and captions stay clear. Try it where it’s hardest: small, and in a hurry.</p>
          <div data-scroll-in className="mt-9 lg:mt-12 flex flex-col gap-4">
            {[22, 17, 13].map((size) => (
              <p key={size} className="flex items-baseline gap-4">
                <span className="w-7 shrink-0 text-[12px] text-muted-foreground tabular-nums" style={label}>{size}</span>
                <span style={copy(size, 1.35)}>Five wizards vex my quick jab at 6:45.</span>
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* Price */}
      <section className="bg-[#140700] text-[#ffe9df] px-5 lg:px-9 py-16 lg:py-28 grid gap-10 lg:grid-cols-12 lg:gap-10 lg:items-end">
        <div data-scroll-in className="lg:col-span-7">
          <h2 className="opacity-70" style={{ ...copy(18, 1.4), color: undefined }}>The pair, for good</h2>
          <div className="mt-4 text-[128px] lg:text-[clamp(190px,21vw,300px)] leading-[0.86] tracking-[-0.04em]" style={plate}>$48</div>
        </div>
        <div data-scroll-in className="lg:col-span-4 lg:col-start-9">
          <ul style={{ ...copy(17, 1.4), color: undefined }}>
            {INCLUDED.map((item) => <li key={item} className="py-3 border-t border-[#ffe9df]/20">{item}</li>)}
          </ul>
          <span className="mt-5 h-12 w-full rounded-full bg-[#ff5316] text-[#140700] text-[15px] flex items-center justify-center gap-2.5" style={label}>Get the pair <ArrowRight size={16} /></span>
        </div>
      </section>

      {/* Questions */}
      <section className="px-5 lg:px-9 py-16 lg:py-28 grid gap-8 lg:grid-cols-12 lg:gap-10">
        <h2 data-scroll-in className="lg:col-span-5 max-lg:!text-[32px]" style={display(46, 1.06)}>Before you ask</h2>
        <dl className="lg:col-span-7">
          {QUESTIONS.map(([q, a], i) => (
            <div key={q} data-scroll-in className={cn('py-5 lg:py-7', i ? 'border-t border-border' : 'pt-0 lg:pt-2')}>
              <dt style={display(22, 1.25)}>{q}</dt>
              <dd className="mt-2 max-w-[36em] text-foreground/75" style={copy(17, 1.5)}>{a}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Footer, signed at full width */}
      <footer className="border-t border-border pt-6 lg:pt-8 overflow-hidden">
        <div className="px-5 lg:px-9 flex flex-wrap justify-between gap-x-8 gap-y-3 text-[13px] lg:text-[14px] text-muted-foreground" style={label}>
          <span>{primaryFont} with {secondaryFont}</span>
          <span className="flex gap-6">{[...NAV_LINKS, 'Contact'].map((l) => <span key={l}>{l}</span>)}</span>
        </div>
        <Wordmark style={plate} watch={`${primaryFont}|${plate.fontWeight}|${revealKey}`} />
      </footer>
    </div>
  );
}
