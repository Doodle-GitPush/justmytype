import { useRef } from 'react';
import { Check, MessageSquare, Minus, X } from 'lucide-react';
import { gsap, useGSAP, SplitText, ScrollTrigger, EASE, DUR, prefersReducedMotion } from '@/lib/gsap';
import { pageType } from '../../lib/pageType';
import { cn } from '@/lib/utils';
import ruins from '../../assets/art/ruins.webp';
import socrates from '../../assets/art/socrates.webp';
import pantheon from '../../assets/art/pantheon.webp';
import storm from '../../assets/art/storm.webp';
import Dither from './Dither';

const NAV_LINKS = ['Product', 'Provinces', 'Pricing', 'Scrolls'];
const HEADLINE = [[90, 28, 3.6, 46], [50, 32, 4.4, 58], [24, 38, 5.4, 74], [0, 48, 8, 108]];
const PATRONS = ['Ostia', 'Delphi & Co', 'Carthage', 'Rhodes', 'Syracuse', 'Alexandria'];
// Lapis, the ink every picture is drawn in.
const INK = 'text-[#2a3fc4] dark:text-[#9fb0ff]';

const MOTIONS = [
  { title: 'Raise the aqueduct budget', from: 'Public works', ayes: 86, state: 'carried' },
  { title: 'Cross the Rubicon', from: 'Military', ayes: 52, state: 'open' },
  { title: 'Name a month after Augustus', from: 'Calendar', ayes: 74, state: 'carried' },
  { title: 'Salt every last field', from: 'Foreign affairs', ayes: 9, state: 'lost' },
  { title: 'More fish at state banquets', from: 'Hospitality', ayes: 61, state: 'open' },
];
const STATES = { carried: ['Carried', Check], open: ['In debate', Minus], lost: ['Voted down', X] };
const DEBATE = [
  ['Gaius', 'Point of order: it is quite a small river.'],
  ['Livia', 'And the paperwork on the other side?'],
  ['Marcus', 'I’m told the die is already cast.'],
];
const STEPS = [
  ['I', 'Propose', 'Write the motion once. Everyone with a seat sees it, wherever in the empire they sit.'],
  ['II', 'Debate', 'Objections stay beside the line they object to, so nobody needs to stand on a rostrum.'],
  ['III', 'Carry', 'When enough ayes are in, it’s settled, dated and filed where the Vandals can’t find it.'],
];
const PLANS = [
  ['Plebeian', 'Free', 'For villages and small cults', ['Up to X seats', 'III open motions', 'Clay tablet export']],
  ['Patrician', '$12', 'Per seat, per moon', ['Unlimited motions', 'Secret ballots', 'Augurs on call, weekdays']],
  ['Imperial', 'Let’s talk', 'For two continents or more', ['Provinces and legions', 'Triumphs included', 'A dedicated oracle']],
];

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

/** The product: a list of motions and the argument about one of them. */
function Forum({ label }) {
  return (
    <div className="grid lg:grid-cols-[1fr_300px] rounded-[16px] lg:rounded-[20px] border border-border bg-card text-foreground text-left overflow-hidden shadow-[0_40px_80px_-30px_rgb(10_15_60/0.45)]" style={label}>
      <div>
        <div className="h-12 px-4 lg:px-5 flex items-center justify-between border-b border-border text-[13px]">
          <span className="font-medium">The Forum</span>
          <span className="text-muted-foreground">Ides of March, 5 motions</span>
        </div>
        {MOTIONS.map(({ title, from, ayes, state }) => {
          const [word, Icon] = STATES[state];
          return (
            <div key={title} className={cn('grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_110px_110px] items-center gap-3 lg:gap-5 px-4 lg:px-5 h-[58px] border-b last:border-0 border-border text-[13.5px]', title === 'Cross the Rubicon' && 'bg-muted/70')}>
              <span className="min-w-0"><span className="block truncate">{title}</span><span className="block text-[12px] text-muted-foreground">{from}</span></span>
              <span className="hidden sm:flex items-center gap-2 text-[12px] text-muted-foreground tabular-nums">
                <span className={cn('flex-1 h-1 rounded-full bg-foreground/10 overflow-hidden', INK)}><span className="block h-full bg-current" style={{ width: `${ayes}%` }} /></span>{ayes}%
              </span>
              <span className={cn('flex items-center justify-end gap-1.5 text-[12.5px]', state === 'carried' ? INK : 'text-muted-foreground')}><Icon size={13} /> {word}</span>
            </div>
          );
        })}
      </div>
      <div className="hidden lg:flex flex-col border-l border-border">
        <div className="h-12 px-5 flex items-center gap-2 border-b border-border text-[13px]"><MessageSquare size={14} className="text-muted-foreground" /> Cross the Rubicon</div>
        <div className="flex-1 p-5 flex flex-col gap-4 text-[13px] leading-snug">
          {DEBATE.map(([who, what]) => <div key={who}><div className="text-[12px] text-muted-foreground mb-0.5">{who}</div>{what}</div>)}
        </div>
        <div className="p-3 flex gap-2 text-[13px]">
          <span className="flex-1 h-9 rounded-full bg-foreground text-background flex items-center justify-center">Aye</span>
          <span className="flex-1 h-9 rounded-full bg-muted flex items-center justify-center">Nay</span>
        </div>
      </div>
    </div>
  );
}

/**
 * The pair on a software company's website: spare and white, with one ink,
 * old paintings dithered in it, and a product that has been taking minutes
 * since the Republic. Played completely straight.
 */
export default function HeroPreview({ pStyle, sStyle, pControls, sControls, bodyLineHeight, primaryFont, secondaryFont, text, lead, revealKey }) {
  const scope = useRef(null);
  const { display, copy, label, plate, headline } = pageType({ pStyle, sStyle, pControls, sControls, bodyLineHeight });

  useGSAP(
    () => {
      if (prefersReducedMotion()) return undefined;
      const q = gsap.utils.selector(scope);

      gsap.timeline({ defaults: { ease: EASE.out } })
        .from(q('[data-nav]'), { opacity: 0, y: -8, duration: DUR.base, stagger: 0.05 }, 0.1)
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

  const primary = 'h-11 px-5 rounded-full bg-foreground text-background text-[14.5px] inline-flex items-center justify-center';
  const quiet = 'h-11 px-5 rounded-full border border-border bg-card text-[14.5px] inline-flex items-center justify-center';

  return (
    <div ref={scope} className="w-full max-w-[1240px] mx-auto my-2 lg:mb-24 rounded-[24px] lg:rounded-[28px] border border-border bg-card text-foreground overflow-hidden">
      {/* Opening: the words on white, then a ruined city with the product standing in front of it */}
      <section className="relative isolate">
        <nav className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 lg:px-8 h-[72px] text-[14px]" style={label}>
          <span data-nav className="text-[18px]" style={plate}>Quorum</span>
          <span className="hidden md:flex gap-7 text-muted-foreground">{NAV_LINKS.map((l) => <span data-nav key={l}>{l}</span>)}</span>
          <span data-nav className="justify-self-end h-9 px-4 rounded-full bg-foreground text-background inline-flex items-center">Take a seat</span>
        </nav>

        <div className="px-5 lg:px-8 pt-10 lg:pt-14 text-center flex flex-col items-center">
          <h1 key={text} data-title className="max-w-[13em] [text-wrap:balance] [overflow-wrap:anywhere]" style={{ ...display(headline(text, HEADLINE), 1.04), textAlign: 'center' }}>{text}</h1>
          <p data-late className="mt-5 lg:mt-6 max-w-[34em] text-foreground/75 [text-wrap:balance]" style={copy(18, 1.5)}>{lead}</p>
          <div className="mt-7 lg:mt-8 flex flex-wrap justify-center gap-2" style={label}>
            <span data-late className={primary}>Convene for free</span>
            <span data-late className={quiet}>Consult an oracle</span>
          </div>
        </div>
        {/* The painting rises out of the page just under the buttons. */}
        <div className="relative -mt-8 lg:-mt-20 pt-[250px] lg:pt-[430px] pb-10 lg:pb-16 px-4 lg:px-20">
          <div className="absolute -z-10 inset-0"><Dither src={ruins} className={INK} focus={[0.1, 0.9]} fade={{ top: 0.3 }} /></div>
          <div data-scroll-in><Forum label={label} /></div>
        </div>
      </section>

      {/* Patrons */}
      <section className="border-t border-border px-5 lg:px-8 py-10 lg:py-12 text-center">
        <p className="text-[13.5px] text-muted-foreground" style={label}>Trusted by republics, leagues and one very large harbour</p>
        <div className="mt-6 flex flex-wrap justify-center items-baseline gap-x-9 lg:gap-x-14 gap-y-3 text-[20px] lg:text-[25px] text-foreground/55" style={plate}>
          {PATRONS.map((p) => <span key={p}>{p}</span>)}
        </div>
      </section>

      {/* Argument */}
      <section className="border-t border-border grid lg:grid-cols-2">
        <div className="px-5 lg:px-14 py-14 lg:py-28 flex flex-col justify-center">
          <h2 data-scroll-in className="[text-wrap:balance] max-lg:!text-[32px]" style={display(48, 1.06)}>Hear everyone out. Then decide.</h2>
          <p data-scroll-in className="mt-5 max-w-[30em] text-foreground/75 [text-wrap:pretty]" style={copy(18, 1.55)}>Every objection gets its place in the record, and no one is asked to drink anything. Quorum keeps the argument and the answer on the same page.</p>
        </div>
        <div className="relative h-[300px] lg:h-auto lg:min-h-[560px] border-t lg:border-t-0 lg:border-l border-border"><div className="absolute inset-0"><Dither src={socrates} className={INK} focus={[0.62, 0.5]} /></div></div>
      </section>

      {/* How it goes */}
      <section className="border-t border-border px-5 lg:px-14 py-14 lg:py-24">
        <h2 data-scroll-in className="max-lg:!text-[32px]" style={display(48, 1.06)}>Three steps, as it ever was</h2>
        <div className="mt-9 lg:mt-14 grid gap-9 lg:grid-cols-3 lg:gap-12">
          {STEPS.map(([n, title, body]) => (
            <div key={n} data-scroll-in>
              <div className={cn('text-[34px] lg:text-[40px] leading-none', INK)} style={plate}>{n}</div>
              <h3 className="mt-5" style={display(23, 1.2)}>{title}</h3>
              <p className="mt-2 max-w-[24em] text-foreground/75" style={copy(16.5, 1.52)}>{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Archive */}
      <section className="border-t border-border grid lg:grid-cols-2">
        <div className="relative h-[340px] lg:h-auto lg:min-h-[600px] lg:order-first order-last border-t lg:border-t-0 lg:border-r border-border"><div className="absolute inset-0"><Dither src={pantheon} className={INK} focus={[0.5, 0.2]} /></div></div>
        <div className="px-5 lg:px-14 py-14 lg:py-28 flex flex-col justify-center">
          <h2 data-scroll-in className="[text-wrap:balance] max-lg:!text-[32px]" style={display(48, 1.06)}>Built to outlast the company using it</h2>
          <p data-scroll-in className="mt-5 max-w-[30em] text-foreground/75 [text-wrap:pretty]" style={copy(18, 1.55)}>Decisions are searchable the moment they’re made and readable for as long as anyone reads. The roof has a hole in it, but that’s on purpose.</p>
        </div>
      </section>

      {/* Plans */}
      <section className="border-t border-border px-5 lg:px-14 pt-14 lg:pt-24">
        <h2 data-scroll-in className="max-lg:!text-[32px]" style={display(48, 1.06)}>Render unto us</h2>
        <div className="mt-9 lg:mt-14 -mx-5 lg:-mx-14 grid lg:grid-cols-3 border-t border-border">
          {PLANS.map(([name, price, who, list], i) => (
            <div key={name} className={cn('px-5 lg:px-14 lg:first:pl-14 py-9 lg:py-12', i > 0 && 'border-t lg:border-t-0 lg:border-l border-border')}>
              <h3 className="text-[15px] text-muted-foreground" style={label}>{name}</h3>
              <div className="mt-3" style={display(40, 1.1)}>{price}</div>
              <p className="mt-1 text-[14px] text-muted-foreground" style={label}>{who}</p>
              <ul className="mt-6 flex flex-col gap-2.5 text-foreground/80" style={copy(15.5, 1.4)}>
                {list.map((l) => <li key={l} className="flex gap-2.5"><Check size={15} className={cn('mt-[0.2em] shrink-0', INK)} />{l}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Closing: the storm, in negative */}
      <section className="relative isolate bg-[#141d5e] text-white min-h-[460px] lg:min-h-[620px] flex flex-col items-center justify-center text-center px-5 py-16">
        <div className="absolute inset-0 -z-10"><Dither src={storm} negative className="text-[#8c9dff]" focus={[0.5, 0.4]} /></div>
        <div data-scroll-in className="rounded-[20px] lg:rounded-[24px] bg-[#141d5e] px-7 lg:px-14 py-9 lg:py-12">
          <h2 className="max-w-[10em] mx-auto [text-wrap:balance] max-lg:!text-[34px]" style={display(58, 1.04)}>Don’t cross it alone</h2>
          <span className="mt-6 lg:mt-7 h-11 px-6 rounded-full bg-white text-[#141d5e] text-[14.5px] inline-flex items-center" style={label}>Convene for free</span>
        </div>
      </section>

      <footer className="px-5 lg:px-8 py-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-[13px] text-muted-foreground" style={label}>
        <span>Quorum, est. DIX BC. Set in {primaryFont} and {secondaryFont}.</span>
        <span className="lg:text-right">Paintings by Martin, David, Panini and Ibbetson, from The Met and Cleveland Museum of Art</span>
      </footer>
    </div>
  );
}
