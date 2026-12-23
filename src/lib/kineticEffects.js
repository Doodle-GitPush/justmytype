import { gsap } from './gsap';

/**
 * Animate's effects.
 *
 * Each one is a function of time: given a letter, where it rests and how
 * many seconds have passed, it says how that letter looks. Nothing builds
 * up from frame to frame and anything random is seeded, so an effect can be
 * paused, jumped to any moment, and exported exactly as it plays — and each
 * has a `cycle`, after which it's back where it began, so loops are seamless.
 *
 *   params   [key, label, min, max, step, default, suffix?] for the sliders
 *   choices  [key, label, [[id, label]…], default] for one-of-a-few
 *   prepare  (chars, p) runs before the letters are measured
 *   setup    (ctx, p) works out anything shared, once
 *   cycle    (p, ctx) seconds for one full loop
 *   frame    (c, t, p, ctx) → { x, y, r, rx, ry, sx, sy, skew, o, blur, … }
 *
 * A letter `c` carries its resting centre (x, y, from the middle of the
 * word), its size (w, h), reading order (i) and order with spaces (pos).
 */

const TAU = Math.PI * 2;
const { sin, cos, abs, exp, min, max, floor, hypot, PI } = Math;
const clamp01 = (n) => min(1, max(0, n));
const mix = (a, b, k) => a + (b - a) * k;
const frac = (n) => n - floor(n);
const bell = (d, w) => exp(-((d / w) ** 2));

/** A steady random number in 0–1 for these seeds — the same every time. */
const hash = (...seeds) => {
  let h = 2166136261;
  for (const s of seeds) h = Math.imul(h ^ (floor(s * 1000) | 0), 16777619);
  h ^= h >>> 13; h = Math.imul(h, 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const spread = (...seeds) => hash(...seeds) * 2 - 1;

const ease = Object.fromEntries(
  Object.entries({
    out: 'expo.out', in: 'power3.in', inOut: 'power3.inOut', soft: 'sine.inOut', both: 'expo.inOut',
    pop: 'back.out(2.2)', tuck: 'back.in(1.8)', spring: 'elastic.out(1, 0.45)', bounce: 'bounce.out', fall: 'power2.in',
  }).map(([k, name]) => [k, gsap.parseEase(name)])
);

// ── Which letter goes first ───────────────────────────

const ORDER = ['order', 'Order', [['start', 'First'], ['end', 'Last'], ['center', 'Centre'], ['random', 'Random']], 'start'];

const rankOf = (c, order, n) => {
  if (order === 'end') return n - 1 - c.i;
  if (order === 'center') return abs(c.i - (n - 1) / 2) * 2;
  if (order === 'random') return hash(c.i, 7) * (n - 1);
  return c.i;
};

/** In, hold, out: how far a letter has arrived (a) and left (b), as plain 0–1. */
const EXIT = 0.55;
const revealCycle = (p, { n }) => (n - 1) * p.stagger * (1 + EXIT) + p.duration * (1 + EXIT) + p.hold + 0.25;
const reveal = (c, t, p, ctx) => {
  const rank = rankOf(c, p.order, ctx.n);
  const leaving = (ctx.n - 1) * p.stagger + p.duration + p.hold;
  return {
    a: clamp01((t - rank * p.stagger) / p.duration),
    b: clamp01((t - leaving - rank * p.stagger * EXIT) / (p.duration * EXIT)),
  };
};
const REVEAL = (stagger, duration, hold) => [
  ['stagger', 'Stagger', 0, 0.2, 0.005, stagger, 's'],
  ['duration', 'Duration', 0.1, 2.5, 0.05, duration, 's'],
  ['hold', 'Hold', 0, 5, 0.1, hold, 's'],
];

/** A wave across the word, set by where a letter sits, so lines move together. */
const phase = (c, t, p, { W }) => TAU * (t / p.time - c.x / max(1, (W * p.length) / 100));
const LENGTH = (def) => ['length', 'Wavelength', 15, 300, 5, def, '%'];
const TIME = (def, label = 'Cycle', hi = 10) => ['time', label, 0.4, hi, 0.1, def, 's'];

/** Pin every letter's box to its own width, so changing its shape can't shove its neighbours. */
const pinWidths = (chars) => {
  const widths = chars.map((c) => c.getBoundingClientRect().width);
  chars.forEach((c, i) => { c.style.width = `${widths[i]}px`; c.style.textAlign = 'center'; });
};

const LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';
const SETS = { letters: LETTERS, digits: '0123456789', symbols: '#%&*+=?!/<>@$' };

export const KINETIC_EFFECTS = {
  // ── Loops ──
  wave: {
    label: 'Wave', group: 'Loops', hint: 'A swell rolls through, letters leaning into it',
    params: [['height', 'Height', 0, 140, 1, 26, 'px'], LENGTH(90), ['tilt', 'Lean', 0, 60, 1, 12, '°'], TIME(2.2)],
    cycle: (p) => p.time,
    frame: (c, t, p, ctx) => { const a = phase(c, t, p, ctx); return { y: -p.height * sin(a), r: p.tilt * cos(a) }; },
  },
  path: {
    label: 'Ripple', group: 'Loops', hint: 'Rings spread out from the middle, as if touched',
    params: [['amp', 'Strength', 0, 100, 1, 32, '%'], ['rings', 'Rings', 0.3, 4, 0.1, 1.1], ['lift', 'Lift', 0, 80, 1, 14, 'px'], TIME(2.4)],
    cycle: (p) => p.time,
    frame: (c, t, p, ctx) => {
      const s = sin(TAU * (t / p.time - (hypot(c.x, c.y * 1.6) / ctx.R) * p.rings));
      const k = 1 + (p.amp / 100) * s * 0.6;
      return { y: -p.lift * s, sx: k, sy: k };
    },
  },
  circle: {
    label: 'Orbit', group: 'Loops', hint: 'The line runs round a ring you can tip over',
    params: [['radius', 'Radius', 0.5, 2.5, 0.05, 1, '×'], ['tilt', 'Tip over', 0, 80, 1, 0, '°'], ['spin', 'One turn', 3, 40, 0.5, 14, 's']],
    choices: [['way', 'Direction', [['cw', 'Clockwise'], ['ccw', 'Anticlockwise']], 'cw']],
    setup: ({ chars, em, stage }, p) => {
      // Letters sit by their real widths, with a word space where one was.
      let run = 0;
      const at = chars.map((c, i) => {
        if (i && c.pos - chars[i - 1].pos > 1) run += em * 0.32;
        const mid = run + c.w / 2;
        run += c.w + em * 0.04;
        return mid;
      });
      const total = run + em * 0.5;
      const R = max(em * 0.9, total / TAU) * p.radius;
      return { at, total, R, fit: min(1, (min(stage.w, stage.h) * 0.94) / (2 * R + em * 1.3)) };
    },
    cycle: (p) => p.spin,
    frame: (c, t, p, { at, total, R, fit }) => {
      const a = (at[c.i] / total + ((p.way === 'ccw' ? -1 : 1) * t) / p.spin) * TAU - PI / 2;
      const tip = (p.tilt * PI) / 180;
      const near = 1 + sin(a) * sin(tip) * 0.32;
      return {
        x: cos(a) * R * fit * near - c.x, y: sin(a) * R * fit * cos(tip) * near - c.y,
        squash: cos(tip), r: (a * 180) / PI + 90, sx: fit * near, sy: fit * near,
        o: 1 - max(0, -sin(a)) * sin(tip) * 0.6,
      };
    },
  },
  breathe: {
    label: 'Weight', group: 'Loops', hint: 'Thin to heavy and back. Smoothest on variable fonts',
    params: [['low', 'Thinnest', 100, 900, 10, 200], ['high', 'Heaviest', 100, 1000, 10, 900], LENGTH(120), TIME(2.6)],
    prepare: (chars, p) => { chars.forEach((c) => { c.style.fontWeight = max(p.low, p.high); }); pinWidths(chars); },
    cycle: (p) => p.time,
    frame: (c, t, p, ctx) => ({ weight: mix(p.low, p.high, 0.5 + 0.5 * sin(phase(c, t, p, ctx))) }),
  },
  stretch: {
    label: 'Stretch', group: 'Loops', hint: 'Letters grow tall from the baseline in turn',
    params: [['amount', 'Height', 1.1, 4, 0.05, 2, '×'], ['thin', 'Slim down', 0, 60, 1, 18, '%'], LENGTH(80), TIME(2)],
    cycle: (p) => p.time,
    frame: (c, t, p, ctx) => {
      const k = ease.soft(0.5 + 0.5 * sin(phase(c, t, p, ctx)));
      return { sy: mix(1, p.amount, k), sx: 1 - (p.thin / 100) * k, from: 'bottom' };
    },
  },
  swing: {
    label: 'Swing', group: 'Loops', hint: 'Hung from the top like signs on a hook',
    params: [['angle', 'Angle', 2, 90, 1, 22, '°'], LENGTH(140), TIME(1.9)],
    cycle: (p) => p.time,
    frame: (c, t, p, ctx) => ({ r: p.angle * sin(phase(c, t, p, ctx)), from: 'top' }),
  },
  float: {
    label: 'Float', group: 'Loops', hint: 'Weightless, each letter drifting its own way',
    params: [['drift', 'Drift', 0, 80, 1, 14, 'px'], ['turn', 'Turn', 0, 45, 1, 6, '°'], TIME(6, 'Cycle', 16)],
    cycle: (p) => p.time,
    frame: (c, t, p) => {
      const w = (TAU * t) / p.time;
      const s = (k) => hash(c.i, k) * TAU;
      return {
        x: p.drift * (0.6 * sin(w + s(1)) + 0.4 * sin(2 * w + s(2))),
        y: p.drift * (0.7 * sin(w + s(3)) + 0.3 * sin(3 * w + s(4))),
        r: p.turn * sin(w + s(5)),
      };
    },
  },
  jelly: {
    label: 'Jelly', group: 'Loops', hint: 'A row of hops, squashed on landing',
    params: [['height', 'Hop', 5, 240, 1, 58, 'px'], ['squash', 'Squash', 0, 70, 1, 34, '%'], ['spread', 'Spread', 0, 100, 1, 55, '%'], TIME(1.7)],
    cycle: (p) => p.time,
    frame: (c, t, p, { W }) => {
      const u = frac(t / p.time - (c.x / max(1, W) + 0.5) * (p.spread / 100) + 1);
      // Crouch, leap, land, wobble out.
      const air = clamp01((u - 0.16) / 0.4);
      const y = -p.height * 4 * air * (1 - air);
      const q = p.squash / 100;
      let s = 0;
      if (u < 0.16) s = q * sin((u / 0.16) * PI * 0.5) * (u < 0.12 ? 1 : (0.16 - u) / 0.04);
      else if (u < 0.56) s = -q * 0.55 * abs(sin(TAU * air));
      else s = q * min(1, (u - 0.56) * 30) * exp(-(u - 0.56) * 11) * cos((u - 0.56) * 34) * (1 - clamp01((u - 0.9) / 0.1));
      return { y, sy: 1 - s, sx: 1 + s * 0.7, from: 'bottom' };
    },
  },
  spotlight: {
    label: 'Spotlight', group: 'Loops', hint: 'A beam sweeps past, picking letters out',
    params: [['dim', 'In shadow', 0, 90, 1, 14, '%'], ['width', 'Beam', 5, 80, 1, 24, '%'], ['grow', 'Swell', 0, 80, 1, 12, '%'], TIME(3)],
    cycle: (p) => p.time,
    frame: (c, t, p, { W }) => {
      const beam = (p.width / 100) * W;
      const at = mix(-W / 2 - beam * 2.4, W / 2 + beam * 2.4, frac(t / p.time));
      const k = bell(c.x + c.y * 0.35 - at, beam);
      return { o: mix(p.dim / 100, 1, k), sx: 1 + (p.grow / 100) * k, sy: 1 + (p.grow / 100) * k };
    },
  },
  echo: {
    label: 'Echo', group: 'Loops', hint: 'Copies trail off behind, swinging round',
    params: [['copies', 'Copies', 1, 12, 1, 6], ['gap', 'Gap', 1, 40, 1, 9, 'px'], ['fade', 'Fade', 10, 95, 1, 62, '%'], TIME(5)],
    cycle: (p) => p.time,
    frame: (c, t, p) => {
      const w = (TAU * t) / p.time;
      return {
        ghosts: Array.from({ length: p.copies }, (_, k) => ({
          x: cos(w - k * 0.12) * p.gap * (k + 1), y: sin(w - k * 0.12) * p.gap * (k + 1), o: (p.fade / 100) ** (k + 1),
        })),
      };
    },
  },

  // ── In and out ──
  rise: {
    label: 'Rise', group: 'In and out', hint: 'Up from behind the line, then away over the top',
    params: REVEAL(0.03, 0.9, 1.6), choices: [ORDER],
    cycle: revealCycle,
    frame: (c, t, p, ctx) => {
      const { a, b } = reveal(c, t, p, ctx);
      const y = (1 - ease.out(a)) * c.h * 1.05 - ease.in(b) * c.h * 1.05;
      return { y, clip: y, o: a > 0 && b < 1 ? 1 : 0 };
    },
  },
  focus: {
    label: 'Focus', group: 'In and out', hint: 'Out of a blur, and back into it',
    params: [['blur', 'Blur', 2, 40, 1, 16, 'px'], ...REVEAL(0.035, 1, 1.6)], choices: [ORDER],
    cycle: revealCycle,
    frame: (c, t, p, ctx) => {
      const { a, b } = reveal(c, t, p, ctx);
      const k = ease.out(a) * (1 - ease.in(b));
      return { blur: p.blur * (1 - k), o: k, sx: mix(1.18, 1, k), sy: mix(1.18, 1, k) };
    },
  },
  pop: {
    label: 'Pop', group: 'In and out', hint: 'Sprung into place, one after another',
    params: [['turn', 'Twist', 0, 180, 1, 24, '°'], ...REVEAL(0.04, 1, 1.4)], choices: [ORDER],
    cycle: revealCycle,
    frame: (c, t, p, ctx) => {
      const { a, b } = reveal(c, t, p, ctx);
      const s = max(0, ease.spring(a) - ease.tuck(b));
      return { sx: s, sy: s, r: p.turn * spread(c.i, 3) * (1 - ease.spring(a)), o: a > 0 && b < 1 ? 1 : 0 };
    },
  },
  flip: {
    label: 'Flip', group: 'In and out', hint: 'Turned over like a departures board',
    params: REVEAL(0.05, 0.8, 1.4),
    choices: [['axis', 'Turn', [['x', 'Forwards'], ['y', 'Sideways']], 'x'], ORDER],
    cycle: revealCycle,
    frame: (c, t, p, ctx) => {
      const { a, b } = reveal(c, t, p, ctx);
      const angle = -92 * (1 - ease.pop(a)) + 92 * ease.in(b);
      return { [p.axis === 'y' ? 'ry' : 'rx']: angle, o: a > 0 && b < 1 ? 1 : 0 };
    },
  },
  bounce: {
    label: 'Drop', group: 'In and out', hint: 'Falls in, bounces, then falls out the bottom',
    params: [['height', 'From', 40, 800, 10, 320, 'px'], ['squash', 'Squash', 0, 60, 1, 26, '%'], ...REVEAL(0.04, 1.1, 1.2)], choices: [ORDER],
    cycle: revealCycle,
    frame: (c, t, p, ctx) => {
      const { a, b } = reveal(c, t, p, ctx);
      // bounce.out meets the ground at these moments.
      const hit = [[4 / 11, 1], [8 / 11, 0.45], [10 / 11, 0.2]].reduce((s, [at, k]) => s + k * bell(a - at, 0.035), 0) * (p.squash / 100);
      return {
        y: -p.height * (1 - ease.bounce(a)) + p.height * 1.2 * ease.fall(b),
        sy: 1 - hit, sx: 1 + hit * 0.6, from: 'bottom',
        o: clamp01(a * 9) * (1 - clamp01((b - 0.55) / 0.45)), r: 14 * spread(c.i, 9) * b,
      };
    },
  },
  typewriter: {
    label: 'Typewriter', group: 'In and out', hint: 'Typed out with a caret, then rubbed out',
    params: [['pace', 'Per letter', 0.02, 0.4, 0.01, 0.07, 's'], ['hold', 'Hold', 0.2, 6, 0.1, 1.6, 's']],
    caret: true,
    cycle: (p, { last }) => 0.5 + (last + 1) * p.pace * 1.4 + p.hold,
    typed: (t, p, { last }) => {
      const n = last + 1;
      const written = floor((t - 0.5) / p.pace) + 1;
      const back = t - 0.5 - n * p.pace - p.hold;
      return back > 0 ? n - floor(back / (p.pace * 0.4)) - 1 : max(0, min(n, written));
    },
    frame: (c, t, p, ctx) => ({ o: c.pos < KINETIC_EFFECTS.typewriter.typed(t, p, ctx) ? 1 : 0 }),
  },
  scramble: {
    label: 'Decode', group: 'In and out', hint: 'Runs through wrong letters until the right one lands',
    params: [['stagger', 'Stagger', 0, 0.2, 0.005, 0.04, 's'], ['duration', 'Searching', 0.2, 3, 0.05, 0.9, 's'], ['rate', 'Flicker', 2, 30, 1, 16, '/s'], ['hold', 'Hold', 0, 5, 0.1, 1.5, 's']],
    choices: [['set', 'From', [['letters', 'Letters'], ['digits', 'Digits'], ['symbols', 'Symbols']], 'letters'], ORDER],
    prepare: pinWidths,
    cycle: (p, { n }) => (n - 1) * p.stagger + p.duration + p.hold,
    frame: (c, t, p, ctx) => {
      const u = (t - rankOf(c, p.order, ctx.n) * p.stagger) / p.duration;
      if (u < 0 || u >= 1) return {};
      const set = SETS[p.set];
      const g = set[floor(hash(c.i, floor(t * p.rate)) * set.length)];
      return { text: c.text !== c.text.toUpperCase() ? g.toLowerCase() : g, o: mix(0.35, 1, u) };
    },
  },

  // ── Chaos ──
  glitch: {
    label: 'Glitch', group: 'Chaos', hint: 'Bursts of interference that split the colours',
    params: [['intensity', 'Shift', 0, 80, 1, 16, 'px'], ['split', 'Colour split', 0, 30, 1, 6, 'px'], ['rate', 'Speed', 4, 30, 1, 14, '/s'], ['calm', 'Calm', 0, 4, 0.1, 1.1, 's']],
    cycle: (p) => 1.3 + p.calm,
    frame: (c, t, p) => {
      const burst = t < 0.45 || (t > 0.72 && t < 0.86) || (t > 1.02 && t < 1.3);
      if (!burst) return {};
      const tick = floor(t * p.rate);
      // Neighbours tear together, in slices, rather than each on its own.
      const slice = floor(c.i / (2 + floor(hash(tick, 1) * 4)));
      const k = hash(tick, slice, c.line, 2) < 0.55 ? spread(tick, slice, c.line) : 0;
      const d = p.split * (0.4 + 0.6 * hash(tick, 5));
      return {
        x: p.intensity * k, y: p.intensity * 0.2 * spread(tick, slice, 8), skew: 18 * k,
        o: hash(tick, c.i, 6) < 0.07 ? 0.2 : 1,
        ghosts: p.split ? [{ x: -d, y: 0, o: 0.85, color: '#ff1f4b' }, { x: d, y: d * 0.2, o: 0.85, color: '#00d5ff' }] : undefined,
      };
    },
  },
  scatter: {
    label: 'Shatter', group: 'Chaos', hint: 'Blown apart, hangs in the air, snaps back',
    params: [['distance', 'Distance', 40, 900, 10, 300, 'px'], ['spin', 'Tumble', 0, 720, 10, 200, '°'], ['hang', 'Hang', 0, 4, 0.1, 0.8, 's'], ['hold', 'Hold', 0, 4, 0.1, 1.1, 's']],
    cycle: (p) => p.hold + p.hang + 2.1,
    frame: (c, t, p, { R }) => {
      const u = t - p.hold;
      if (u <= 0) return {};
      const lag = hash(c.i, 4) * 0.18;
      const out = ease.out(clamp01(u / (1 + p.hang))) * (1 - ease.both(clamp01((u - 1 - p.hang - lag) / 0.9)));
      // Away from the middle, with a nudge of its own, and some come closer.
      const a = Math.atan2(c.y + spread(c.i, 1) * R * 0.35, c.x + spread(c.i, 2) * R * 0.35);
      const d = p.distance * (0.45 + 0.75 * hash(c.i, 3));
      const s = 1 + out * spread(c.i, 5) * 0.55;
      return { x: cos(a) * d * out, y: sin(a) * d * 0.75 * out, r: p.spin * spread(c.i, 6) * out, sx: s, sy: s };
    },
  },
  gravity: {
    label: 'Gravity', group: 'Chaos', hint: 'Lets go, piles up on the floor, then lifts',
    params: [['fall', 'Fall', 0.4, 3, 0.05, 1.2, 's'], ['tumble', 'Tumble', 0, 360, 5, 70, '°'], ['rest', 'On the floor', 0, 4, 0.1, 0.8, 's'], ['hold', 'Hold', 0, 4, 0.1, 1.1, 's']],
    cycle: (p) => p.hold + p.fall + 0.45 + p.rest + 1.35,
    frame: (c, t, p, { stage, n }) => {
      const drop = clamp01((t - p.hold - hash(c.i, 1) * 0.45) / p.fall);
      const lift = ease.both(clamp01((t - p.hold - p.fall - 0.45 - p.rest - (c.i / n) * 0.35) / 0.95));
      const floorY = stage.h / 2 - c.h * 0.42 - c.y - hash(c.i, 2) * c.h * 0.25;
      return {
        y: floorY * ease.bounce(drop) * (1 - lift),
        x: spread(c.i, 3) * c.w * 1.3 * ease.soft(drop) * (1 - lift),
        r: p.tumble * spread(c.i, 4) * ease.out(drop) * (1 - lift),
      };
    },
  },
  vortex: {
    label: 'Vortex', group: 'Chaos', hint: 'Spirals down the drain and back out',
    params: [['turns', 'Turns', 0.2, 4, 0.1, 1.2], ['pull', 'Pull', 20, 100, 1, 96, '%'], ['lag', 'Trail', 0, 100, 1, 45, '%'], TIME(4.5)],
    cycle: (p) => p.time,
    frame: (c, t, p, { R }) => {
      const near = 1 - min(1, hypot(c.x, c.y) / R);
      // In for one half, out for the other; the middle goes first.
      const lag = (p.lag / 100) * 0.15;
      const u = frac(t / p.time);
      const k = ease.inOut(clamp01((u - 0.04 - (1 - near) * lag) / 0.3)) - ease.inOut(clamp01((u - 0.55 - near * lag) / 0.28));
      const a = k * p.turns * TAU;
      const d = 1 - k * (p.pull / 100);
      return {
        x: (c.x * cos(a) - c.y * sin(a)) * d - c.x, y: (c.x * sin(a) + c.y * cos(a)) * d - c.y,
        r: (a * 180) / PI, sx: mix(1, 0.12, k * (p.pull / 100)), sy: mix(1, 0.12, k * (p.pull / 100)), o: 1 - k * 0.35,
      };
    },
  },
  magnet: {
    label: 'Magnet', group: 'Chaos', hint: 'Move your pointer over the stage: letters shy away',
    params: [['radius', 'Reach', 40, 500, 10, 190, 'px'], ['strength', 'Strength', 5, 200, 5, 80, 'px'], ['spring', 'Springiness', 0, 100, 1, 55, '%'], TIME(5, 'Idle sweep', 12)],
    live: true,
    cycle: (p) => p.time,
    // The one with a memory: letters are on springs, chasing the pointer or,
    // with nobody there, a slow sweep of its own.
    frame: (c, t, p, ctx) => {
      const w = (TAU * t) / p.time;
      const at = ctx.pointer ?? { x: ctx.W * 0.55 * sin(w), y: ctx.H * 0.35 * sin(2 * w) };
      const s = (c.spring ??= { x: 0, y: 0, vx: 0, vy: 0 });
      const dx = c.x - at.x, dy = c.y - at.y, d = hypot(dx, dy) || 1;
      const push = d < p.radius ? (1 - d / p.radius) ** 1.4 * p.strength : 0;
      const k = 170, damp = mix(26, 7, p.spring / 100);
      for (let left = min(0.05, ctx.dt); left > 0; left -= 1 / 120) {
        const h = min(left, 1 / 120);
        s.vx += (k * ((dx / d) * push - s.x) - damp * s.vx) * h; s.x += s.vx * h;
        s.vy += (k * ((dy / d) * push - s.y) - damp * s.vy) * h; s.y += s.vy * h;
      }
      return { x: s.x, y: s.y, r: s.x * 0.18 };
    },
  },
};

export const KINETIC_EFFECT_ORDER = Object.keys(KINETIC_EFFECTS);

/** The effects by group, for the menu. */
export const KINETIC_GROUPS = [...new Set(Object.values(KINETIC_EFFECTS).map((e) => e.group))].map((label) => ({
  label,
  options: KINETIC_EFFECT_ORDER.filter((id) => KINETIC_EFFECTS[id].group === label).map((id) => ({ id, label: KINETIC_EFFECTS[id].label, hint: KINETIC_EFFECTS[id].hint })),
}));

/** Default parameter values for an effect. */
export const defaultParams = (key) => Object.fromEntries([
  ...(KINETIC_EFFECTS[key]?.params ?? []).map(([k, , , , , def]) => [k, def]),
  ...(KINETIC_EFFECTS[key]?.choices ?? []).map(([k, , , def]) => [k, def]),
]);

// ── Playing one ───────────────────────────────────────

const measure = (chars, word, stage) => {
  const W = word.offsetWidth, H = word.offsetHeight;
  const text = word.textContent;
  let from = 0;
  let line = -1, lastTop = -Infinity;
  const letters = chars.map((el, i) => {
    let x = el.offsetLeft, y = el.offsetTop;
    for (let p = el.offsetParent; p && p !== word && word.contains(p); p = p.offsetParent) { x += p.offsetLeft; y += p.offsetTop; }
    const w = el.offsetWidth, h = el.offsetHeight;
    if (y > lastTop + h * 0.4) { line += 1; lastTop = y; }
    const own = el.textContent;
    const pos = max(from, text.indexOf(own, from));
    from = pos + own.length;
    return { el, i, pos, line, text: own, left: x, top: y, w, h, x: x + w / 2 - W / 2, y: y + h / 2 - H / 2 };
  });
  return {
    chars: letters, n: letters.length, last: letters[letters.length - 1]?.pos ?? 0, W, H,
    R: max(1, ...letters.map((c) => hypot(c.x, c.y))),
    em: parseFloat(getComputedStyle(word).fontSize) || 16,
    stage: { w: stage?.clientWidth ?? W, h: stage?.clientHeight ?? H },
  };
};

const ORIGIN = { top: '50% 0%', bottom: '50% 82%' };
const tint = (g) => (g.color ? g.color : `color-mix(in srgb, currentColor ${(g.o * 100).toFixed(1)}%, transparent)`);

const paint = (c, s) => {
  const st = c.el.style;
  const p = [`translate(${(s.x ?? 0).toFixed(2)}px, ${(s.y ?? 0).toFixed(2)}px)`];
  if (s.rx || s.ry) p.push(`perspective(${Math.round(c.h * 5)}px) rotateX(${(s.rx ?? 0).toFixed(2)}deg) rotateY(${(s.ry ?? 0).toFixed(2)}deg)`);
  if (s.squash !== undefined) p.push(`scaleY(${s.squash.toFixed(4)})`);
  if (s.r) p.push(`rotate(${s.r.toFixed(2)}deg)`);
  if (s.skew) p.push(`skewX(${s.skew.toFixed(2)}deg)`);
  if (s.sx !== undefined || s.sy !== undefined) p.push(`scale(${(s.sx ?? 1).toFixed(4)}, ${(s.sy ?? 1).toFixed(4)})`);
  st.transform = p.join(' ');
  st.transformOrigin = ORIGIN[s.from] ?? '50% 50%';
  st.opacity = s.o ?? 1;
  st.filter = s.blur > 0.05 ? `blur(${s.blur.toFixed(2)}px)` : 'none';
  if (s.weight !== undefined) st.fontWeight = Math.round(s.weight);
  // Behind the line: hide whatever has slipped past its own edge.
  st.clipPath = s.clip ? `inset(${s.clip < 0 ? -s.clip : -c.h}px ${-c.w}px ${s.clip > 0 ? s.clip : -c.h}px ${-c.w}px)` : 'none';
  c.el.clipBy = s.clip ?? 0;
  st.textShadow = s.ghosts ? s.ghosts.map((g) => `${g.x.toFixed(1)}px ${g.y.toFixed(1)}px 0 ${tint(g)}`).join(', ') : 'none';
  c.el.ghosts = s.ghosts ?? null; // for the export, which draws them itself
  const text = s.text ?? c.text;
  if (c.el.textContent !== text) c.el.textContent = text;
};

/**
 * Starts an effect on split letters and hands back its controls: play, pause,
 * timeScale, `seek(seconds)`, `cycle` (seconds, before speed) and `extras`,
 * any elements it added that belong in the picture.
 */
export function playEffect(key, chars, word, p, stage) {
  const effect = KINETIC_EFFECTS[key] ?? KINETIC_EFFECTS.wave;
  effect.prepare?.(chars, p);
  const ctx = measure(chars, word, stage);
  Object.assign(ctx, effect.setup?.(ctx, p));
  const cycle = effect.cycle(p, ctx);

  let caret = null;
  if (effect.caret) {
    caret = document.createElement('span');
    caret.textContent = '|';
    caret.setAttribute('aria-hidden', 'true');
    caret.style.cssText = 'position:absolute;left:0;top:0;font-weight:300;letter-spacing:0';
    word.appendChild(caret);
  }
  const moveCaret = (t) => {
    const n = effect.typed(t, p, ctx);
    const before = ctx.chars.filter((c) => c.pos < n).pop();
    const at = before ?? ctx.chars[0];
    if (!at) return;
    const x = (before ? at.left + at.w : at.left) - caret.offsetWidth / 2;
    caret.style.transform = `translate(${x}px, ${at.top}px)`;
    // Solid while typing, blinking when it waits.
    const waiting = n === 0 || n === ctx.last + 1;
    caret.style.opacity = waiting && frac(t * 1.9) > 0.5 ? 0 : 1;
  };

  let onMove, onLeave;
  if (effect.live && stage) {
    onMove = (e) => {
      const r = word.getBoundingClientRect();
      ctx.pointer = { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
    };
    onLeave = () => { ctx.pointer = null; };
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerleave', onLeave);
  }

  let before = 0;
  const render = (time) => {
    const t = effect.live ? time : ((time % cycle) + cycle) % cycle;
    ctx.dt = max(0, time - before);
    before = time;
    ctx.chars.forEach((c) => paint(c, effect.frame(c, t, p, ctx)));
    if (caret) moveCaret(t);
  };

  const clock = gsap.to({}, { duration: 36000, ease: 'none', onUpdate() { render(this.time()); } });
  render(0);

  return {
    cycle,
    // Springs need a lap to settle before theirs is a loop.
    warmUp: effect.live ? () => { for (let t = 0; t < cycle; t += 1 / 30) render(t); return cycle; } : () => 0,
    extras: caret ? [caret] : [],
    pause: () => clock.pause(),
    resume: () => clock.resume(),
    timeScale: (v) => clock.timeScale(v),
    time: () => clock.time(),
    seek: (t) => { clock.time(t, true); render(t); },
    kill: () => {
      clock.kill();
      caret?.remove();
      if (onMove) { stage.removeEventListener('pointermove', onMove); stage.removeEventListener('pointerleave', onLeave); }
    },
  };
}
