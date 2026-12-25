import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue } from 'framer-motion';
import { Anchor, Bed, Coffee, Ticket as TicketIcon, User } from 'lucide-react';
import storm from '../../assets/art/storm.webp';
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/gsap';
import { track } from '../../lib/achievements';
import { faceOf } from '../../lib/typeStyles';
import { cn } from '@/lib/utils';
import { letGo } from '../dial/row';
import Dither from './Dither';
import FitBlock from './FitBlock';
import FitText from './FitText';

// The table everything lies on, in its own px; it's scaled to fit the screen.
const TABLE = { w: 1240, h: 690 };
const NAVY = '#13233f', CREAM = '#f4ecdc', ORANGE = '#ff5316', SEA = '#b9d3d6';
const SPRING = { type: 'spring', stiffness: 260, damping: 28 };

// What a change of face or weight looks like to the text that fits itself.
const faceKey = (s) => `${s.fontFamily}|${s.fontWeight}|${s.fontStyle}|${s.letterSpacing}`;

function Poster({ h, b, text }) {
  return (
    <div className="w-full h-full flex flex-col p-6" style={{ background: ORANGE, color: '#170600' }}>
      <div className="flex justify-between text-[11.5px]" style={b}><span>The Night Ferry</span><span>Nightly, 22.15</span></div>
      <FitBlock className="mt-4 leading-[1.08]" max={50} height={172} style={h} watch={faceKey(h)}>{text}</FitBlock>
      <div className="relative flex-1 min-h-0 -mx-6 -mb-6 mt-3">
        <Dither src={storm} pixel={2} focus={[0.45, 0.6]} fade={{ top: 0.3 }} className="absolute inset-0 w-full h-full" />
      </div>
    </div>
  );
}

function Book({ h, b }) {
  return (
    <div className="relative w-full h-full flex flex-col p-6 pl-8" style={{ background: SEA, color: NAVY }}>
      <span className="absolute inset-y-0 left-0 w-3.5 bg-black/10" />
      <FitBlock className="leading-[1.08]" max={31} height={136} style={h} watch={faceKey(h)}>Everyone Aboard Is Asleep</FitBlock>
      <div className="mt-3 text-[12.5px] leading-snug" style={b}>A novel in one crossing</div>
      <div className="mt-auto text-[14px]" style={b}>Imogen Hale</div>
    </div>
  );
}

function Ticket({ h, b }) {
  const facts = [['Cabin', '214'], ['Berth', 'Lower'], ['Deck', '7']];
  return (
    <div className="relative w-full h-full flex bg-[#fffdf8]" style={{ color: NAVY }}>
      <div className="flex-1 min-w-0 px-5 py-4 flex flex-col">
        <div className="flex justify-between text-[11.5px]" style={b}><span>Boarding pass</span><span>Fri 14 Nov</span></div>
        <FitText className="mt-1.5" max={33} fill={0.99} lineClassName="leading-[1.25]" style={h} watch={faceKey(h)}>Newcastle to Bergen</FitText>
        <div className="mt-auto flex gap-7">
          {facts.map(([k, v]) => <div key={k}><div className="text-[11px] opacity-60" style={b}>{k}</div><div className="text-[19px] leading-[1.25]" style={h}>{v}</div></div>)}
        </div>
      </div>
      <div className="w-[92px] shrink-0 border-l-2 border-dashed border-black/25 px-3.5 py-4 flex flex-col justify-between" style={{ background: ORANGE }}>
        <span className="text-[11px]" style={b}>Sails</span>
        <FitText max={24} fill={0.98} lineClassName="leading-[1.1]" style={h} watch={faceKey(h)}>22.15</FitText>
        <span className="h-9 bg-[repeating-linear-gradient(90deg,currentColor_0_2px,transparent_2px_4px,currentColor_4px_5px,transparent_5px_8px)]" />
      </div>
    </div>
  );
}

const DISHES = [['Smoked haddock pie', 'Leeks, mustard, a proper crust', '14'], ['Tomato soup', 'Cheese toastie for dipping', '8'], ['Late-night waffles', 'Brown cheese, sour cherries', '7']];

function Menu({ h, b }) {
  return (
    <div className="w-full h-full px-6 py-6 flex flex-col" style={{ background: CREAM, color: NAVY }}>
      <FitText max={34} fill={0.98} lineClassName="leading-[1.15]" style={h} watch={faceKey(h)}>Supper</FitText>
      <div className="mt-1 text-[12.5px] opacity-70" style={b}>Until the harbour lights go out</div>
      <div className="mt-auto flex flex-col gap-3.5">
        {DISHES.map(([dish, what, price]) => (
          <div key={dish}>
            <div className="flex justify-between gap-3 text-[16.5px] leading-[1.25]" style={h}><span>{dish}</span><span>{price}</span></div>
            <div className="mt-0.5 text-[12.5px] leading-snug opacity-75" style={b}>{what}</div>
          </div>
        ))}
      </div>
      <div className="mt-5 pt-3 border-t border-current/25 text-[11.5px] leading-snug opacity-70" style={b}>Rough seas? Ask for the ginger biscuits.</div>
    </div>
  );
}

function Phone({ h, b }) {
  return (
    <div className="w-full h-full p-[7px] bg-[#0b0b0c]">
      <div className="relative w-full h-full rounded-[29px] overflow-hidden flex flex-col text-white" style={{ background: NAVY }}>
        <span className="absolute top-2 left-1/2 -translate-x-1/2 w-[58px] h-[17px] rounded-full bg-[#0b0b0c]" />
        <div className="px-5 pt-10" style={b}>
          <div className="text-[12.5px] opacity-70">Good evening, Ada</div>
          <FitBlock className="mt-1 leading-[1.12]" max={25} height={60} style={h} watch={faceKey(h)}>You sail in two hours</FitBlock>
        </div>
        <div className="mx-3 mt-4 rounded-[18px] p-4" style={{ background: ORANGE, color: '#170600' }}>
          <div className="flex justify-between text-[11.5px]" style={b}><span>Gate 3</span><span>On time</span></div>
          <div className="mt-2 text-[31px] leading-none" style={h}>22.15</div>
          <div className="mt-1.5 text-[12px]" style={b}>Boarding from 20.45</div>
        </div>
        <div className="px-5 mt-4 flex flex-col gap-3">
          {[[Bed, 'Cabin 214', 'Lower berth'], [Coffee, 'Breakfast', 'From 6.30, deck 7']].map(([Icon, t, s]) => (
            <div key={t} className="flex items-center gap-3">
              <span className="w-9 h-9 shrink-0 rounded-[11px] bg-white/12 flex items-center justify-center"><Icon size={16} /></span>
              <div className="min-w-0"><div className="text-[14px] leading-snug truncate" style={h}>{t}</div><div className="text-[11.5px] opacity-65 truncate" style={b}>{s}</div></div>
            </div>
          ))}
        </div>
        <div className="mt-auto flex justify-around py-3.5 border-t border-white/12">
          {[Anchor, TicketIcon, User].map((Icon, i) => <Icon key={i} size={18} className={i ? 'opacity-50' : undefined} />)}
        </div>
      </div>
    </div>
  );
}

function Card({ h, b }) {
  return (
    <div className="w-full h-full bg-white p-5 flex flex-col justify-between" style={{ color: NAVY }}>
      <div><FitText max={22} fill={0.98} lineClassName="leading-[1.25]" style={h} watch={faceKey(h)}>Mara Okafor</FitText><div className="text-[12.5px]" style={{ ...b, color: '#c93a06' }}>Night captain</div></div>
      <div className="text-[11.5px] leading-[1.5] opacity-75" style={b}>mara@nightferry.example<br />Mostly awake after 9pm</div>
    </div>
  );
}

function Tag({ h, b }) {
  return (
    <div className="w-full h-full px-4 pt-4 pb-4 flex flex-col items-center text-center" style={{ background: NAVY, color: CREAM }}>
      <span className="w-5 h-5 rounded-full bg-background shadow-[0_0_0_4px_rgb(255_255_255/0.18)]" />
      <div className="mt-auto w-full"><FitText max={58} fill={0.98} lineClassName="leading-[1.1]" style={h} watch={faceKey(h)}>214</FitText></div>
      <div className="mt-1 text-[11.5px] leading-snug" style={b}>Wanted on voyage</div>
    </div>
  );
}

// Where each thing lies: its middle, its size and how it was put down.
const THINGS = [
  { id: 'book', label: 'Book cover', Body: Book, x: 150, y: 222, w: 214, h: 316, turn: -7, shape: 'rounded-l-[3px] rounded-r-[8px]' },
  { id: 'poster', label: 'Poster', Body: Poster, x: 420, y: 290, w: 330, h: 470, turn: 2.5, shape: 'rounded-[4px]' },
  { id: 'menu', label: 'Menu', Body: Menu, x: 768, y: 268, w: 268, h: 392, turn: -3.5, shape: 'rounded-[6px]' },
  { id: 'app', label: 'Phone app', Body: Phone, x: 1072, y: 262, w: 234, h: 474, turn: 5, shape: 'rounded-[36px]' },
  { id: 'ticket', label: 'Boarding pass', Body: Ticket, x: 226, y: 556, w: 392, h: 156, turn: -3, shape: 'rounded-[12px]' },
  { id: 'card', label: 'Business card', Body: Card, x: 884, y: 578, w: 258, h: 150, turn: 4, shape: 'rounded-[6px]' },
  { id: 'tag', label: 'Luggage tag', Body: Tag, x: 614, y: 560, w: 116, h: 196, turn: 13, shape: 'rounded-b-[12px] rounded-t-[34px]' },
];

// On phones, where they go by in a row: the poster first.
const ROW_ORDER = [1, 3, 4, 2, 0, 5, 6].map((i) => THINGS[i]);

/** One thing on the table: drag it about, click it for a closer look. */
function Thing({ thing, scale, z, onLift, looking, someone, onLook, children }) {
  const { w, h, turn, label, shape } = thing;
  const x = useMotionValue(thing.x), y = useMotionValue(thing.y);
  const rotate = useMotionValue(turn), size = useMotionValue(1);
  const rest = useRef({ x: thing.x, y: thing.y });
  const grab = useRef(null);

  // Up to the light and back to where it was lying.
  useEffect(() => {
    const to = looking
      ? { x: TABLE.w / 2, y: TABLE.h / 2, r: 0, s: Math.min((TABLE.h - 16) / h, 860 / w) }
      : { ...rest.current, r: turn, s: 1 };
    const pairs = [[x, to.x], [y, to.y], [rotate, to.r], [size, to.s]];
    if (prefersReducedMotion()) { pairs.forEach(([v, t]) => v.jump(t)); return undefined; }
    const runs = pairs.map(([v, t]) => animate(v, t, SPRING));
    return () => runs.forEach((r) => r.stop());
  }, [looking, h, w, turn, x, y, rotate, size]);

  const down = (e) => {
    if (e.button !== 0 || looking) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = { px: e.clientX, py: e.clientY, x: x.get(), y: y.get(), moved: false };
    onLift();
  };
  const move = (e) => {
    const g = grab.current;
    if (!g) return;
    const dx = e.clientX - g.px, dy = e.clientY - g.py;
    if (!g.moved && Math.hypot(dx, dy) < 5) return;
    if (!g.moved) { g.moved = true; animate(size, 1.03, SPRING); }
    x.set(Math.min(TABLE.w - 40, Math.max(40, g.x + dx / scale)));
    y.set(Math.min(TABLE.h - 30, Math.max(30, g.y + dy / scale)));
  };
  const up = () => {
    if (!grab.current?.moved) return;
    rest.current = { x: x.get(), y: y.get() };
    animate(size, 1, SPRING);
  };

  return (
    <motion.div
      role="button"
      tabIndex={someone && !looking ? -1 : 0}
      aria-label={looking ? `Put the ${label.toLowerCase()} back` : `${label}, look closer`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => { up(); grab.current = null; }}
      onClick={(e) => { const dragged = grab.current?.moved; grab.current = null; if (!dragged) onLook(); letGo(e); }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onLook(); } }}
      style={{ x, y, rotate, scale: size, width: w, height: h, left: -w / 2, top: -h / 2, zIndex: looking ? 60 : z }}
      className={cn('absolute select-none touch-none outline-none transition-opacity duration-300', looking ? 'cursor-zoom-out' : 'cursor-grab active:cursor-grabbing', someone && !looking && 'opacity-[0.08] pointer-events-none', shape)}
    >
      <div data-thing className={cn('w-full h-full overflow-hidden shadow-[0_1px_2px_rgb(0_0_0/0.12),0_18px_36px_-16px_rgb(0_0_0/0.4)] dark:shadow-[0_18px_40px_-14px_rgb(0_0_0/0.9)]', shape)}>{children}</div>
      <span className={cn('absolute inset-0 pointer-events-none', shape, '[:focus-visible>&]:ring-2 ring-offset-4 ring-offset-background ring-foreground')} />
    </motion.div>
  );
}

/**
 * The pair out in the world: everything one small company prints, laid on a
 * table so it's taken in at once. The poster carries your own headline.
 * Phones get the same things in a row to swipe through.
 */
export default function LayoutsPreview({ pStyle, sStyle, text, revealKey }) {
  const boxRef = useRef(null);
  const [fit, setFit] = useState(null); // { scale } on the table, or { row, height }
  const [looking, setLooking] = useState(null);
  const [order, setOrder] = useState(() => THINGS.map((t) => t.id));

  useLayoutEffect(() => {
    const el = boxRef.current;
    const measure = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (window.matchMedia('(min-width: 1024px)').matches) setFit({ scale: Math.min(w / TABLE.w, h / TABLE.h, 1.35) });
      else { setFit({ row: true, w, h }); setLooking(null); }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!looking) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setLooking(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [looking]);

  const laid = !!fit;
  useGSAP(() => {
    if (!laid || prefersReducedMotion()) return;
    // Dealt onto the table, one after another.
    gsap.from('[data-thing]', { opacity: 0, y: 46, rotate: (i) => (i % 2 ? 7 : -7), scale: 1.06, duration: 0.6, ease: 'power3.out', stagger: 0.05, clearProps: 'transform,opacity' });
  }, { scope: boxRef, dependencies: [laid, revealKey], revertOnUpdate: true });

  const look = useCallback((id) => {
    setLooking((now) => (now ? null : id));
    track('layout', { id });
  }, []);

  const passBy = (e) => {
    const { scrollLeft, clientWidth, children } = e.currentTarget;
    const middle = scrollLeft + clientWidth / 2;
    const i = [...children].findIndex((c) => c.offsetLeft <= middle && c.offsetLeft + c.offsetWidth >= middle);
    if (i >= 0) track('layout', { id: ROW_ORDER[i].id });
  };

  // The faces with your weight, spacing, axes and features; the sizes are
  // each thing's own.
  const h = { ...faceOf(pStyle), fontWeight: pStyle.fontWeight, letterSpacing: pStyle.letterSpacing };
  const b = { ...faceOf(sStyle), fontWeight: sStyle.fontWeight, letterSpacing: sStyle.letterSpacing };

  return (
    <div ref={boxRef} className="relative w-full h-[calc(100dvh-190px)] lg:h-[calc(100dvh-178px)] min-h-[420px]">
      {fit?.row && (
        <div onScroll={passBy} className="absolute -inset-x-4 inset-y-0 flex items-center gap-7 overflow-x-auto snap-x snap-mandatory scrollbar-hide px-[12vw]" aria-label="Things set in this pair" role="list">
          {ROW_ORDER.map(({ id, label, Body, w, h: tall, shape }) => {
            const k = Math.min((fit.w * 0.82) / w, (fit.h - 60) / tall, 1.35);
            return (
              <div key={id} role="listitem" aria-label={label} className="shrink-0 snap-center" style={{ width: w * k, height: tall * k }}>
                <div style={{ width: w, height: tall, scale: k, transformOrigin: '0 0' }}>
                  <div data-thing className={cn('w-full h-full overflow-hidden shadow-[0_18px_36px_-16px_rgb(0_0_0/0.4)]', shape)}><Body h={h} b={b} text={text} /></div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {fit?.scale && (
        <div className="absolute left-1/2 top-1/2" style={{ width: TABLE.w, height: TABLE.h, transform: `translate(-50%, -50%) scale(${fit.scale})` }}>
          {looking && <button type="button" aria-label="Put it back" onClick={() => setLooking(null)} className="absolute -inset-[50vw] z-50 cursor-zoom-out" />}
          {THINGS.map((t) => (
            <Thing
              key={t.id}
              thing={t}
              scale={fit.scale}
              z={order.indexOf(t.id) + 1}
              onLift={() => setOrder((o) => [...o.filter((id) => id !== t.id), t.id])}
              looking={looking === t.id}
              someone={!!looking}
              onLook={() => look(t.id)}
            >
              <t.Body h={h} b={b} text={text} />
            </Thing>
          ))}
        </div>
      )}
    </div>
  );
}
