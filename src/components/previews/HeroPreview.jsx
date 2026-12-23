import { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { gsap, useGSAP, SplitText, ScrollTrigger, EASE, DUR, prefersReducedMotion } from '@/lib/gsap';
import { FONT_METADATA } from '../../data/fonts';
import { pageType } from '../../lib/pageType';
import { cn } from '@/lib/utils';

const NAV_LINKS = ['Styles', 'Glyphs', 'Licensing'];
const HEADLINE = [[90, 30, 4.2, 56], [50, 34, 5.6, 76], [24, 42, 7.2, 104], [0, 54, 11, 168]];
const TICKER = ['Hamburgefonstiv', 'Quartz & Jade', 'Sphinx', 'No. 1984', 'Waltz', 'Øresund', 'Fjordic', '“Vexed?”'];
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

function Tile({ className, children }) {
  return <div data-scroll-in className={cn('relative rounded-[20px] lg:rounded-[22px] p-5 lg:p-7 overflow-hidden', className)}>{children}</div>;
}

/**
 * The pair as a landing page — one that's selling the pair itself. A colour
 * field with the headline at full size over its own first letter, then a
 * page of tiles that each show something the fonts can do.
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
    <div ref={scope} className="w-full max-w-[1240px] mx-auto my-2 lg:mb-24 flex flex-col gap-2 lg:gap-3">
      {/* Opening */}
      <section
        onPointerMove={onPointerMove}
        className="relative isolate flex flex-col min-h-[560px] lg:min-h-[max(560px,calc(100vh-200px))] rounded-[24px] lg:rounded-[28px] bg-[#ff5316] text-[#140700] overflow-hidden"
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
      <div data-scroll-in aria-hidden="true" className="rounded-[20px] lg:rounded-[22px] border border-border bg-card text-foreground overflow-hidden whitespace-nowrap py-4 lg:py-6">
        <div className="inline-flex motion-safe:animate-[jmt-ticker_38s_linear_infinite]">
          {[0, 1].map((copyNo) => (
            <span key={copyNo} className="inline-flex items-baseline shrink-0">
              {TICKER.map((word, i) => (
                <span key={word} className={cn('px-5 lg:px-7 text-[30px] lg:text-[46px] leading-[1.25]', i % 2 && 'text-foreground/45')} style={i % 2 ? { ...label, fontWeight: sStyle.fontWeight } : plate}>{word}</span>
              ))}
            </span>
          ))}
        </div>
      </div>

      {/* What the fonts can do */}
      <div className="grid gap-2 lg:gap-3 lg:grid-cols-12 text-foreground">
        <Tile className="lg:col-span-7 bg-card border border-border">
          <div className="text-[13px] text-muted-foreground" style={label}>{weights.length > 1 ? `${primaryFont}, light to loud` : `${primaryFont}, one weight and sure of it`}</div>
          <div className="mt-6 lg:mt-9">
            {(weights.length > 1 ? weights : [weights[0]]).map((w) => (
              <div key={w} className={cn('flex items-baseline justify-between gap-4 border-t border-border first:border-0', weights.length > 1 ? 'py-2 lg:py-2.5' : 'py-4')}>
                <span className={cn('min-w-0 truncate pb-[0.12em] leading-[1.15]', weights.length > 1 ? 'text-[34px] lg:text-[50px]' : 'text-[60px] lg:text-[112px]')} style={{ ...plate, fontWeight: w }}>Marmalade</span>
                <span className="shrink-0 text-[12px] text-muted-foreground tabular-nums" style={label}>{WEIGHT_NAMES[w] ?? ''} {w}</span>
              </div>
            ))}
          </div>
        </Tile>

        <Tile className="lg:col-span-5 min-h-[280px] bg-foreground text-background flex flex-col justify-between gap-8">
          <div className="flex justify-between gap-4 text-[13px] opacity-60" style={label}><span>Both styles</span><span>Yearly</span></div>
          <div>
            <div className="text-[92px] lg:text-[clamp(110px,11.5vw,168px)] leading-[0.9] tracking-[-0.03em]" style={plate}>$48</div>
            <p className="mt-5 max-w-[24em] opacity-75" style={{ ...copy(16, 1.5), color: undefined }}>Desktop, web and app. One licence for a team of five, with every glyph and every update.</p>
          </div>
        </Tile>

        <Tile className="lg:col-span-4 min-h-[260px] bg-[#ffd3c2] text-[#3a1204]">
          <div className="text-[13px] opacity-70" style={label}>{secondaryFont}</div>
          <div aria-hidden="true" className="absolute right-5 bottom-[-0.02em] text-[230px] lg:text-[290px] leading-[0.82]" style={{ ...label, fontWeight: sStyle.fontWeight }}>&amp;</div>
        </Tile>

        <Tile className="lg:col-span-8 bg-card border border-border">
          <div className="text-[13px] text-muted-foreground" style={label}>At reading sizes</div>
          <div className="mt-6 lg:mt-8 grid gap-6 lg:grid-cols-2 lg:gap-9">
            <div>
              <h2 className="[text-wrap:balance]" style={display(30, 1.12)}>A headline that earns the paragraph under it</h2>
              <p className="mt-3 text-foreground/80" style={copy(16, 1.55)}>Set together, one voice speaks up and the other explains. Neither has to shout.</p>
            </div>
            <div className="flex flex-col gap-3 text-foreground/80">
              {[20, 16, 13].map((size) => (
                <p key={size} className="grid grid-cols-[28px_1fr] items-baseline gap-2"><span className="text-[11px] text-muted-foreground tabular-nums" style={label}>{size}</span><span style={copy(size, 1.4)}>Five wizards vex my quick jab at 6:45.</span></p>
              ))}
            </div>
          </div>
        </Tile>
      </div>

      {/* Sign-off */}
      <section data-scroll-in className="rounded-[24px] lg:rounded-[28px] border border-border bg-card text-foreground px-5 lg:px-9 pt-10 lg:pt-14 pb-6 lg:pb-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-7">
          <h2 className="max-w-[12em] [text-wrap:balance] max-lg:!text-[38px]" style={display(64, 1.02)}>Put it on something real</h2>
          <span className="self-start lg:self-auto shrink-0 h-12 pl-6 pr-5 rounded-full bg-foreground text-background text-[14px] lg:text-[15px] flex items-center gap-2.5" style={label}>Try it free <ArrowRight size={16} /></span>
        </div>
        <footer className="mt-12 lg:mt-20 pt-5 border-t border-border flex flex-wrap justify-between gap-x-8 gap-y-2 text-[12.5px] text-muted-foreground" style={label}>
          <span>{primaryFont} with {secondaryFont}</span>
          <span className="flex gap-6">{NAV_LINKS.map((l) => <span key={l}>{l}</span>)}</span>
        </footer>
      </section>
    </div>
  );
}
