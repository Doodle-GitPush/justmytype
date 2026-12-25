/**
 * The Font Maker's drawing engine: letters as strokes, not outlines.
 *
 * Every letter is a few centre lines with corners marked round or square.
 * A pen (V wide, H tall) is run along them and the result is written out as
 * outlines, so weight, width, curves and the rest can change after the
 * letter is drawn, and changing one changes them all. Pure: no DOM.
 *
 * Outlines overlap where strokes meet and all wind the same way, so fill
 * them non-zero. fontFile.js melts them together on export.
 */
export const UPM = 1000;
export const CAP = 700;
export const ASC = 750;
export const DESC = -210;

export const DEFAULTS = {
  weight: 96, contrast: 0, width: 100, xHeight: 500, curves: 100, tension: 55,
  slant: 0, spacing: 70, serif: 0, ends: 'flat', form: 'classic',
};

export const PARTS = [
  { id: 'dot', label: 'Dot' }, { id: 'bar', label: 'Bar' }, { id: 'stem', label: 'Stem' },
  { id: 'slash', label: 'Slash' }, { id: 'ring', label: 'Ring' }, { id: 'arch', label: 'Arch' },
];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ROUND = 0.5523; // a cubic's handle for a quarter circle

// ── The pen ───────────────────────────────────────────────────

const cross = (a, b) => a.x * b.y - a.y * b.x;
const area = (c) => c.reduce((sum, p, i) => sum + cross(p, c[(i + 1) % c.length]), 0) / 2;

/**
 * Outlines one stroke. `pts` are { x, y, r } with r the share of the corner
 * to round (2: never quite square). `cut` is how each open end is finished: 'h' along the horizontal
 * (diagonals standing on a line), 'j' joined to something else, 'k' joined and
 * cut along the horizontal, else square on.
 */
function outline(pts, { V, H, curves, tension, ends }, { closed = false, cut = ['', ''] } = {}) {
  const P = pts.map((p) => ({ ...p }));
  const n = P.length;
  const count = closed ? n : n - 1;
  const segs = Array.from({ length: count }, (_, i) => {
    const a = P[i], b = P[(i + 1) % n];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    const nrm = { x: -u.y, y: u.x };
    return { a, b, u, n: nrm, len, h: Math.hypot((V / 2) * nrm.x, (H / 2) * nrm.y) };
  });
  const first = segs[0], last = segs[count - 1];

  // Round ends need their radius taken off the stroke's length.
  if (!closed && ends === 'round') {
    [[first, 'a', 1, cut[0]], [last, 'b', -1, cut[1]]].forEach(([s, k, dir, how]) => {
      if (how === 'j' || how === 'k') return;
      const by = Math.min(how === 'h' ? s.h / Math.max(0.3, Math.abs(s.u.y)) : s.h, s.len * 0.9);
      const p = s[k];
      p.x += s.u.x * by * dir; p.y += s.u.y * by * dir;
      s.len -= by;
    });
  }

  // How far along each segment its corners reach.
  const rounded = (i) => (closed || (i > 0 && i < n - 1) ? P[(i + n) % n].r ?? 0 : 0);
  const shared = (i) => rounded(i) && rounded(i + 1);
  const reaches = (ia, ib) => {
    const here = rounded(ib);
    if (!here) return [0, 0];
    const A = segs[ia], B = segs[ib], both = [shared(ia), shared(ib)];
    let a = A.len * (both[0] ? 0.5 : 1), b = B.len * (both[1] ? 0.5 : 1);
    // A side with only one round corner has length to spare: it takes no
    // more than its neighbour does, so legs stay straight below a shoulder.
    if (!both[0] && !both[1]) { a = Math.min(a, b); b = a; } else if (!both[0]) a = Math.min(a, b * 1.12); else if (!both[1]) b = Math.min(b, a * 1.12);
    const k = here > 1 ? Math.max(0.4, curves / 100) : here * (curves / 100);
    return [a * k, b * k];
  };
  const k = 1 - clamp(ROUND + (tension - 55) / 100, 0.2, 0.98);

  const side = (s) => {
    const at = (seg, p, along = 0) => ({ x: p.x + seg.n.x * seg.h * s + seg.u.x * along, y: p.y + seg.n.y * seg.h * s + seg.u.y * along });
    const end = (seg, p, how, dir) => {
      if (((ends !== 'round' && how === 'h') || how === 'k') && Math.abs(seg.u.y) > 0.05) return at(seg, p, -(seg.n.y * seg.h * s) / seg.u.y);
      // A slanted cut takes its angle off one side only, so it still reaches the line.
      if (ends === 'angled' && how !== 'j' && how !== 'k') return at(seg, p, dir * (s === dir ? 0 : Math.min(seg.h * 0.9, seg.len * 0.5)));
      return at(seg, p);
    };
    const joint = (i) => {
      const A = segs[(i - 1 + count) % count], B = segs[i % count], p = P[i % n];
      const turn = cross(A.u, B.u);
      if (Math.abs(turn) < 0.02) return { v: at(B, p), A, B, da: 0, db: 0 };
      const a0 = at(A, p), b0 = at(B, p);
      const t = cross({ x: b0.x - a0.x, y: b0.y - a0.y }, B.u) / turn;
      const v = { x: a0.x + A.u.x * t, y: a0.y + A.u.y * t };
      const [ra, rb] = reaches((i - 1 + count) % count, i % count);
      const a1 = at(A, p, -ra), b1 = at(B, p, rb);
      return {
        v, A, B,
        da: ra ? Math.max(0, (v.x - a1.x) * A.u.x + (v.y - a1.y) * A.u.y) : 0,
        db: rb ? Math.max(0, (b1.x - v.x) * B.u.x + (b1.y - v.y) * B.u.y) : 0,
      };
    };
    const joints = closed ? Array.from({ length: n }, (_, i) => joint(i)) : Array.from({ length: n - 2 }, (_, i) => joint(i + 1));
    const out = { joints, start: closed ? null : end(first, P[0], cut[0], 1), stop: closed ? null : end(last, P[n - 1], cut[1], -1) };
    return out;
  };

  const run = ({ joints, start, stop }) => {
    const cmds = start ? [['L', start.x, start.y]] : [];
    joints.forEach(({ v, A, B, da, db }) => {
      if (da < 0.5 || db < 0.5) { cmds.push(['L', v.x, v.y]); return; }
      cmds.push(['L', v.x - A.u.x * da, v.y - A.u.y * da]);
      cmds.push(['C', v.x - A.u.x * da * k, v.y - A.u.y * da * k, v.x + B.u.x * db * k, v.y + B.u.y * db * k, v.x + B.u.x * db, v.y + B.u.y * db]);
    });
    if (stop) cmds.push(['L', stop.x, stop.y]);
    return cmds;
  };

  const left = side(1), right = side(-1);
  if (closed) {
    const way = Math.sign(area(P));
    const loops = [run(left), reverse(run(right))];
    const inner = way > 0 ? 0 : 1; // the left of an anticlockwise path is its inside
    const shape = (inner === 0 ? left : right).joints.map((j) => j.v);
    // Too heavy for its own counter: fill it in.
    const boxW = Math.max(...shape.map((p) => p.x)) - Math.min(...shape.map((p) => p.x));
    if (Math.sign(area(shape)) !== way || boxW < 4) loops.splice(inner, 1);
    return loops.map(shut);
  }
  const L = run(left), R = reverse(run(right));
  const cap = (seg, p, dir) => {
    const q = seg.h * ROUND, { u, n: m, h } = seg;
    const from = { x: p.x + m.x * h * dir, y: p.y + m.y * h * dir }, tip = { x: p.x + u.x * h * dir, y: p.y + u.y * h * dir };
    const to = { x: p.x - m.x * h * dir, y: p.y - m.y * h * dir };
    return [
      ['C', from.x + u.x * q * dir, from.y + u.y * q * dir, tip.x + m.x * q * dir, tip.y + m.y * q * dir, tip.x, tip.y],
      ['C', tip.x - m.x * q * dir, tip.y - m.y * q * dir, to.x + u.x * q * dir, to.y + u.y * q * dir, to.x, to.y],
    ];
  };
  const round = (how) => ends === 'round' && how !== 'j' && how !== 'k';
  return [shut([...L, ...(round(cut[1]) ? cap(last, P[n - 1], 1) : []), ...R, ...(round(cut[0]) ? cap(first, P[0], -1) : [])])];
}

/** The same run of commands, walked backwards. */
function reverse(cmds) {
  const pts = cmds.map((c) => c.slice(-2));
  const out = [['L', ...pts[pts.length - 1]]];
  for (let i = cmds.length - 1; i > 0; i -= 1) {
    const c = cmds[i];
    out.push(c[0] === 'C' ? ['C', c[3], c[4], c[1], c[2], ...pts[i - 1]] : ['L', ...pts[i - 1]]);
  }
  return out;
}
const shut = (cmds) => [['M', ...cmds[0].slice(-2)], ...cmds.slice(1), ['Z']];

const box = (x0, y0, x1, y1) => [['M', x0, y0], ['L', x0, y1], ['L', x1, y1], ['L', x1, y0], ['Z']];

// ── The letters ───────────────────────────────────────────────

/** What a letter is drawn with: its box, its lines and its tools. */
function desk(p, base, lower) {
  const x = p.xHeight;
  const W = p.width / 100;
  const heavy = p.weight;
  const w = base ? base * W + heavy * 0.32 : heavy;
  const V = base > 200 ? Math.min(heavy, w * 0.44) : heavy;
  const slim = p.contrast >= 0 ? 1 - p.contrast * 0.0088 : 1 - p.contrast * 0.008;
  const H = clamp(heavy * slim, 8, (lower ? x : CAP) * 0.245);
  const pen = { V, H, curves: p.curves, tension: p.tension, ends: p.ends };
  const o = p.curves > 55 ? 10 * (p.curves / 100) : 0; // round letters stand a touch taller
  const contours = [];

  const slab = (pt, seg, up) => {
    if (p.serif <= 0 || Math.abs(seg.y) < 0.35) return;
    const y = pt.y;
    if (![0, x, CAP, ASC, DESC].some((line) => Math.abs(line - y) < 1)) return;
    const half = V / 2 / Math.max(0.6, Math.abs(seg.y)), len = p.serif * 1.1, t = Math.min(H, 90) * 0.85;
    const lone = lower && up && (Math.abs(y - x) < 1 || Math.abs(y - ASC) < 1);
    contours.push(box(pt.x - half - len, up ? y - t : y, pt.x + half + (lone ? 0 : len), up ? y : y + t));
  };

  const g = {
    w, V, H, x, o, W, l: V / 2, r: w - V / 2, m: w / 2, contours,
    b: H / 2, t: x - H / 2, T: CAP - H / 2, D: DESC + H / 2,
    /** A stroke through [x, y, round?] points. `cut` as in outline(). */
    path(list, cut = ['', ''], closed = false) {
      const pts = list.map(([px, py, r]) => ({ x: px, y: py, r: r ?? 0 }));
      contours.push(...outline(pts, pen, { closed, cut }));
      if (closed) return;
      [[0, 1], [pts.length - 1, pts.length - 2]].forEach(([i, j], side) => {
        if (cut[side] === 'j' || cut[side] === 'k') return;
        const dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y, len = Math.hypot(dx, dy) || 1;
        slab(pts[i], { x: dx / len, y: dy / len }, dy > 0);
      });
    },
    ring: (l, b, r, t) => g.path([[l, b, 1], [l, t, 1], [r, t, 1], [r, b, 1]], undefined, true),
    /** Half the width a diagonal takes up along the horizontal. */
    hw(dx, dy) { const len = Math.hypot(dx, dy); return Math.hypot((V / 2) * dy, (H / 2) * dx) / len / (Math.abs(dy) / len); },
    dg: (x0, y0, x1, y1, cut = ['h', 'h']) => g.path([[x0, y0], [x1, y1]], cut),
    dot(cx, cy, k = 1.14) {
      const d = Math.max(V, H * 0.9) * k / 2;
      if (p.curves > 40 || p.ends === 'round') {
        const q = d * ROUND;
        contours.push([['M', cx - d, cy], ['C', cx - d, cy + q, cx - q, cy + d, cx, cy + d], ['C', cx + q, cy + d, cx + d, cy + q, cx + d, cy], ['C', cx + d, cy - q, cx + q, cy - d, cx, cy - d], ['C', cx - q, cy - d, cx - d, cy - q, cx - d, cy], ['Z']]);
      } else contours.push(box(cx - d, cy - d, cx + d, cy + d));
    },
    arch(l, r, top, mod) {
      g.path(mod ? [[l, top], [r, top, 1], [r, 0]] : [[l, top * 0.5], [l, top + o, 1], [r, top + o, 1], [r, 0]], ['j', '']);
    },
    stem: (sx, y0, y1) => g.path([[sx, y0], [sx, y1]]),
    bar: (x0, x1, y, cut = ['', '']) => g.path([[x0, y], [x1, y]], cut),
  };
  return g;
}

const diagonals = (g, top, inner = 0) => { // an A or V: legs standing at the edges, meeting in the middle
  let hw = g.V / 2;
  for (let i = 0; i < 3; i += 1) hw = g.hw(g.m - hw - inner, top);
  return hw;
};
const S = (g, T, M, l = g.l, r = g.r) => {
  const o = g.o, open = Math.max(g.H * 0.95, (T - M) * 0.42);
  g.path([[r, T - open], [r, T + o, 1], [l, T + o, 1], [l, M, 1], [r, M, 1], [r, g.b - o, 1], [l, g.b - o, 1], [l, g.b + open]]);
};
const C = (g, T) => {
  const o = g.o, open = Math.max(g.H * 1.05, T * 0.27);
  g.path([[g.r, T - open], [g.r, T + o, 1], [g.l, T + o, 1], [g.l, g.b - o, 1], [g.r, g.b - o, 1], [g.r, g.b + open]]);
};
const V = (g, top) => { const hw = diagonals(g, top); g.dg(hw, top, g.m, 0); g.dg(g.w - hw, top, g.m, 0); };
const W = (g, top) => {
  const q = g.w / 4; let hw = g.V / 2;
  for (let i = 0; i < 3; i += 1) hw = g.hw(q - hw / 2, top);
  const a = hw + (g.w - 2 * hw) * 0.25, c = g.w - a;
  g.dg(hw, top, a, 0); g.dg(g.m, top, a, 0); g.dg(g.m, top, c, 0); g.dg(g.w - hw, top, c, 0);
};
const X = (g, top) => { let hw = g.V / 2; for (let i = 0; i < 3; i += 1) hw = g.hw(g.w - 2 * hw, top); g.dg(hw, 0, g.w - hw, top); g.dg(hw, top, g.w - hw, 0); };
const Z = (g, T) => { let hw = g.V / 2; for (let i = 0; i < 3; i += 1) hw = g.hw(g.w - 2 * hw, T - g.b); g.bar(0, g.w, T); g.bar(0, g.w, g.b); g.dg(hw, g.b, g.w - hw, T, ['k', 'k']); };
const K = (g, top) => {
  g.stem(g.l, 0, g.top ?? top);
  const y = top * 0.34; let hw = g.V / 2;
  for (let i = 0; i < 3; i += 1) hw = g.hw(g.w - hw - g.l, top - y);
  g.dg(g.l + hw - g.V / 2, y, g.w - hw, top, ['k', 'h']);
  const ay = y + (top - y) * 0.36, ax = g.l + (g.w - hw - g.l) * 0.36;
  g.dg(ax, ay, g.w - g.hw(g.w - hw - ax, ay), 0, ['k', 'h']);
};
const P = (g, M) => { g.stem(g.l, 0, CAP); g.path([[g.l, g.T], [g.r, g.T, 1], [g.r, M, 1], [g.l, M]], ['j', 'j']); };
const tail = (g) => g.path([[g.r, g.x], [g.r, g.D - g.o, 1], [g.l + g.w * 0.05, g.D - g.o]]);

// [width, how its sides sit (i straight, o round, v open), draw, the modular draw, where it differs]
const LETTERS = {
  a: [400, 'oi', (g) => {
    const bt = g.x * 0.57;
    g.path([[g.l + g.w * 0.04, Math.min(g.x * 0.74, g.t - g.H * 0.75)], [g.l + g.w * 0.04, g.t + g.o, 1], [g.r, g.t + g.o, 1], [g.r, 0]]);
    g.path([[g.r, bt], [g.l, bt, 1], [g.l, g.b, 1], [g.r, g.b]], ['j', 'j']);
  }, (g) => { g.ring(g.l, g.b - g.o, g.r, g.t + g.o); g.stem(g.r, 0, g.x); }],
  b: [430, 'io', (g) => { g.stem(g.l, 0, ASC); g.ring(g.l, g.b - g.o, g.r, g.t + g.o); }],
  c: [390, 'ov', (g) => C(g, g.t)],
  d: [430, 'oi', (g) => { g.ring(g.l, g.b - g.o, g.r, g.t + g.o); g.stem(g.r, 0, ASC); }],
  e: [430, 'oo', (g) => { const M = g.x * 0.5; g.path([[g.r, Math.min(g.b + g.H * 0.9, M - g.H * 1.1)], [g.r, g.b - g.o, 1], [g.l, g.b - g.o, 1], [g.l, g.t + g.o, 1], [g.r, g.t + g.o, 1], [g.r, M], [g.l, M]], ['', 'j']); },
    (g) => { const M = g.x * 0.5; g.path([[g.r + g.V * 0.3, g.b - g.o], [g.l, g.b - g.o, 1], [g.l, g.t + g.o, 1], [g.r, g.t + g.o, 1], [g.r, M], [g.l, M]], ['', 'j']); }],
  f: [240, 'vv', (g) => { const s = g.w * 0.24 + g.V / 2; g.path([[g.w, ASC - g.H / 2], [s, ASC - g.H / 2, 1], [s, 0]]); g.bar(0, g.w * 0.94, g.t); }],
  g: [430, 'oi', (g) => { g.ring(g.l, g.b - g.o, g.r, g.t + g.o); tail(g); }],
  h: [410, 'ii', (g) => { g.stem(g.l, 0, ASC); g.arch(g.l, g.r, g.t); }, (g) => { g.stem(g.l, 0, ASC); g.arch(g.l, g.r, g.t, 1); }],
  i: [0, 'ii', (g) => { g.stem(g.l, 0, g.x); g.dot(g.l, g.x + 60 + g.V * 0.62); }],
  j: [90, 'vi', (g) => { g.path([[g.r, g.x], [g.r, g.D, 1], [0, g.D]]); g.dot(g.r, g.x + 60 + g.V * 0.62); }],
  k: [400, 'iv', (g) => { g.top = ASC; K(g, g.x); }],
  l: [0, 'ii', (g) => g.stem(g.l, 0, ASC), (g) => g.path([[g.l, ASC], [g.l, g.b, 1], [g.w, g.b]]), 110],
  m: [660, 'ii', (g) => { g.stem(g.l, 0, g.x); g.arch(g.l, g.m, g.t); g.arch(g.m, g.r, g.t); }, (g) => { g.stem(g.l, 0, g.x); g.arch(g.l, g.m, g.t, 1); g.arch((g.l + g.m) / 2, g.r, g.t, 1); }],
  n: [410, 'ii', (g) => { g.stem(g.l, 0, g.x); g.arch(g.l, g.r, g.t); }, (g) => { g.stem(g.l, 0, g.x); g.arch(g.l, g.r, g.t, 1); }],
  o: [440, 'oo', (g) => g.ring(g.l, g.b - g.o, g.r, g.t + g.o)],
  p: [430, 'io', (g) => { g.stem(g.l, DESC, g.x); g.ring(g.l, g.b - g.o, g.r, g.t + g.o); }],
  q: [430, 'oi', (g) => { g.ring(g.l, g.b - g.o, g.r, g.t + g.o); g.stem(g.r, DESC, g.x); }],
  r: [240, 'iv', (g) => { g.stem(g.l, 0, g.x); g.path([[g.l, g.x * 0.45], [g.l, g.t + g.o, 1], [g.w, g.t + g.o]], ['j', '']); }, (g) => { g.stem(g.l, 0, g.x); g.bar(g.l, g.w, g.t, ['j', '']); }],
  s: [370, 'oo', (g) => S(g, g.t, g.x / 2)],
  t: [240, 'vv', (g) => { const s = g.w * 0.22 + g.V / 2; g.path([[s, Math.min(ASC, g.x + 150)], [s, g.b, 1], [g.w, g.b]]); g.bar(0, g.w * 0.96, g.t); }, (g) => { g.path([[g.l, ASC], [g.l, g.b, 1], [g.w, g.b]]); g.bar(g.l, g.w, g.t, ['j', '']); }],
  u: [410, 'ii', (g) => { g.path([[g.l, g.x], [g.l, g.b - g.o, 1], [g.r, g.b - g.o, 1], [g.r, g.x * 0.5]], ['', 'j']); g.stem(g.r, 0, g.x); }, (g) => { g.path([[g.l, g.x], [g.l, g.b, 1], [g.r, g.b]], ['', 'j']); g.stem(g.r, 0, g.x); }],
  v: [420, 'vv', (g) => V(g, g.x), (g) => g.path([[g.l, g.x], [g.l, g.b, 1], [g.r, g.b, 0.35], [g.r, g.x]])],
  w: [660, 'vv', (g) => W(g, g.x), (g) => { g.path([[g.l, g.x], [g.l, g.b, 1], [g.m, g.b]], ['', 'j']); g.path([[g.m, g.x], [g.m, g.b], [g.r, g.b, 1], [g.r, g.x]]); }],
  x: [410, 'vv', (g) => X(g, g.x)],
  y: [420, 'vv', (g) => {
    const hw = diagonals(g, g.x);
    const k = (g.w - hw - g.m) / g.x;
    g.dg(hw, g.x, g.m, 0); g.dg(g.w - hw, g.x, g.m + DESC * k, DESC);
  }, (g) => { g.path([[g.l, g.x], [g.l, g.b, 1], [g.r, g.b]], ['', 'j']); tail(g); }],
  z: [390, 'vv', (g) => Z(g, g.t)],

  A: [560, 'vv', (g) => {
    const hw = diagonals(g, CAP), y = CAP * 0.26;
    g.dg(hw, 0, g.m, CAP); g.dg(g.w - hw, 0, g.m, CAP);
    const at = hw + ((g.m - hw) * y) / CAP;
    g.bar(at, g.w - at, y, ['j', 'j']);
  }, (g) => { g.path([[g.l, 0], [g.l, g.T + g.o, 1], [g.r, g.T + g.o, 1], [g.r, 0]]); g.bar(g.l, g.r, CAP * 0.4, ['j', 'j']); }, 500],
  B: [470, 'io', (g) => {
    const M = CAP * 0.53, r1 = g.r - g.w * 0.045;
    g.stem(g.l, 0, CAP); g.path([[g.l, g.T], [r1, g.T, 1], [r1, M, 1], [g.l, M]], ['j', 'j']); g.path([[g.l, M], [g.r, M, 1], [g.r, g.b, 1], [g.l, g.b]], ['j', 'j']);
  }],
  C: [540, 'ov', (g) => C(g, g.T)],
  D: [520, 'io', (g) => { g.stem(g.l, 0, CAP); g.path([[g.l, g.T], [g.r, g.T, 2], [g.r, g.b, 2], [g.l, g.b]], ['j', 'j']); }],
  E: [410, 'iv', (g) => { g.stem(g.l, 0, CAP); [[g.T, 1], [CAP * 0.52, 0.9], [g.b, 1]].forEach(([y, k]) => g.bar(g.l, g.w * k, y, ['j', ''])); },
    (g) => { g.path([[g.w, g.T], [g.l, g.T, 1], [g.l, g.b, 1], [g.w, g.b]]); g.bar(g.l, g.w * 0.92, CAP * 0.51, ['j', '']); }],
  F: [390, 'iv', (g) => { g.stem(g.l, 0, CAP); g.bar(g.l, g.w, g.T, ['j', '']); g.bar(g.l, g.w * 0.9, CAP * 0.48, ['j', '']); },
    (g) => { g.path([[g.w, g.T], [g.l, g.T, 1], [g.l, 0]]); g.bar(g.l, g.w * 0.9, CAP * 0.48, ['j', '']); }],
  G: [560, 'oo', (g) => {
    const M = CAP * 0.45;
    g.path([[g.r, g.T - Math.max(g.H * 1.05, CAP * 0.2)], [g.r, g.T + g.o, 1], [g.l, g.T + g.o, 1], [g.l, g.b - g.o, 1], [g.r, g.b - g.o, 1], [g.r, M], [g.m + g.w * 0.04, M]]);
  }],
  H: [510, 'ii', (g) => { g.stem(g.l, 0, CAP); g.stem(g.r, 0, CAP); g.bar(g.l, g.r, CAP * 0.51, ['j', 'j']); }],
  I: [0, 'ii', (g) => g.stem(g.l, 0, CAP)],
  J: [360, 'vi', (g) => g.path([[g.r, CAP], [g.r, g.b - g.o, 1], [g.l, g.b - g.o, 1], [g.l, Math.max(CAP * 0.28, g.H * 1.6)]])],
  K: [500, 'iv', (g) => K(g, CAP)],
  L: [380, 'iv', (g) => { g.stem(g.l, 0, CAP); g.bar(g.l, g.w, g.b, ['j', '']); }, (g) => g.path([[g.l, CAP], [g.l, g.b, 1], [g.w, g.b]])],
  M: [650, 'ii', (g) => {
    const y = CAP * 0.16, hw = g.hw(g.m - g.l, CAP - y);
    g.stem(g.l, 0, CAP); g.stem(g.r, 0, CAP); g.dg(hw, CAP, g.m, y, ['k', 'h']); g.dg(g.w - hw, CAP, g.m, y, ['k', 'h']);
  }, (g) => { g.path([[g.l, 0], [g.l, g.T, 1], [g.m, g.T, 1], [g.m, 0]]); g.path([[(g.l + g.m) / 2, g.T], [g.r, g.T, 1], [g.r, 0]], ['j', '']); }],
  N: [520, 'ii', (g) => { let hw = g.V / 2; for (let i = 0; i < 3; i += 1) hw = g.hw(g.w - 2 * hw, CAP); g.stem(g.l, 0, CAP); g.stem(g.r, 0, CAP); g.dg(hw, CAP, g.w - hw, 0, ['k', 'k']); },
    (g) => g.path([[g.l, 0], [g.l, g.T, 1], [g.r, g.T, 1], [g.r, 0]])],
  O: [580, 'oo', (g) => g.ring(g.l, g.b - g.o, g.r, g.T + g.o)],
  P: [450, 'io', (g) => P(g, CAP * 0.4)],
  Q: [580, 'oo', (g) => { g.ring(g.l, g.b - g.o, g.r, g.T + g.o); const hw = g.hw(g.w * 0.3, CAP * 0.32); g.dg(g.w - hw - g.w * 0.3, CAP * 0.25, g.w - hw + g.V * 0.1, -CAP * 0.07); }],
  R: [470, 'iv', (g) => { const M = CAP * 0.42; P(g, M); const hw = g.hw(g.w * 0.34, M); g.dg(g.w * 0.98 - hw - g.w * 0.32, M, g.w + g.V * 0.06 - hw, 0, ['k', 'h']); },
    (g) => { const M = CAP * 0.42; P(g, M); g.path([[g.l, M], [g.r, M, 1], [g.r, 0]], ['j', '']); }],
  S: [450, 'oo', (g) => S(g, g.T, CAP / 2)],
  T: [470, 'vv', (g) => { g.stem(g.m, 0, CAP); g.bar(0, g.w, g.T); }],
  U: [510, 'ii', (g) => g.path([[g.l, CAP], [g.l, g.b - g.o, 1], [g.r, g.b - g.o, 1], [g.r, CAP]])],
  V: [540, 'vv', (g) => V(g, CAP), (g) => g.path([[g.l, CAP], [g.l, g.b, 1], [g.r, g.b, 0.35], [g.r, CAP]]), 500],
  W: [820, 'vv', (g) => W(g, CAP), (g) => { g.path([[g.l, CAP], [g.l, g.b, 1], [g.m, g.b, 1], [g.m, CAP]]); g.path([[(g.l + g.m) / 2, g.b], [g.r, g.b, 1], [g.r, CAP]], ['j', '']); }, 660],
  X: [530, 'vv', (g) => X(g, CAP)],
  Y: [510, 'vv', (g) => { const M = CAP * 0.4; let hw = g.V / 2; for (let i = 0; i < 3; i += 1) hw = g.hw(g.m - hw, CAP - M); g.dg(hw, CAP, g.m, M, ['h', 'j']); g.dg(g.w - hw, CAP, g.m, M, ['h', 'j']); g.path([[g.m, 0], [g.m, M + g.H * 0.3]], ['', 'j']); },
    (g) => { const M = CAP * 0.4; g.path([[g.l, CAP], [g.l, M, 1], [g.r, M, 1], [g.r, CAP]]); g.path([[g.m, 0], [g.m, M]], ['', 'j']); }],
  Z: [480, 'vv', (g) => Z(g, g.T)],

  0: [460, 'oo', (g) => g.ring(g.l, g.b - g.o, g.r, g.T + g.o), (g) => { g.ring(g.l, g.b - g.o, g.r, g.T + g.o); g.dot(g.m, CAP / 2, 0.9); }],
  1: [190, 'vi', (g) => { g.stem(g.r, 0, CAP); const hw = g.hw(g.r, CAP * 0.26); g.dg(Math.min(hw, g.r), CAP * 0.72, g.r + g.V / 2 - hw, CAP, ['h', 'k']); }, (g) => g.path([[0, g.T], [g.r, g.T], [g.r, 0]])],
  2: [420, 'oo', (g) => { const M = CAP * 0.5; g.path([[g.l, g.T - Math.max(g.H, CAP * 0.17)], [g.l, g.T + g.o, 1], [g.r, g.T + g.o, 1], [g.r, M, 1], [g.l, M, 1], [g.l, g.b], [g.w, g.b]]); }],
  3: [420, 'oo', (g) => { const M = CAP * 0.52, k = Math.max(g.H, CAP * 0.15); g.path([[g.l, g.T - k], [g.l, g.T + g.o, 1], [g.r, g.T + g.o, 1], [g.r, M, 1], [g.w * 0.36, M]]); g.path([[g.w * 0.36, M], [g.r, M, 1], [g.r, g.b - g.o, 1], [g.l, g.b - g.o, 1], [g.l, g.b + k]]); }],
  4: [470, 'vv', (g) => { const y = CAP * 0.25, s = g.w * 0.72; g.bar(0, g.w, y); g.stem(s, 0, CAP); const hw = g.hw(s, CAP - y); g.dg(Math.min(hw, g.w * 0.4), y, s + g.V / 2 - hw, CAP, ['k', 'k']); },
    (g) => { const y = CAP * 0.3, s = g.w * 0.74; g.path([[g.l, CAP], [g.l, y, 0.6], [g.w, y]]); g.stem(s, 0, CAP * 0.62); }],
  5: [420, 'oo', (g) => { const M = CAP * 0.56; g.path([[g.w * 0.95, g.T], [g.l, g.T], [g.l, M], [g.r, M, 1], [g.r, g.b - g.o, 1], [g.l, g.b - g.o, 1], [g.l, g.b + Math.max(g.H, CAP * 0.15)]]); }],
  6: [430, 'oo', (g) => { const M = CAP * 0.56; g.ring(g.l, g.b - g.o, g.r, M); g.path([[g.r, g.T - Math.max(g.H, CAP * 0.14)], [g.r, g.T + g.o, 1], [g.l, g.T + g.o, 1], [g.l, M * 0.5]], ['', 'j']); }],
  7: [420, 'vv', (g) => { const hw = g.hw(g.w * 0.6, CAP); g.bar(0, g.w, g.T); g.dg(g.w * 0.3, 0, g.w - hw, g.T, ['h', 'k']); }, (g) => g.path([[0, g.T], [g.r, g.T, 1], [g.r, 0]])],
  8: [430, 'oo', (g) => { const M = CAP * 0.53, i = g.w * 0.035; g.ring(g.l + i, M, g.r - i, g.T + g.o); g.ring(g.l, g.b - g.o, g.r, M); }],
  9: [430, 'oo', (g) => { const M = CAP * 0.44; g.ring(g.l, M, g.r, g.T + g.o); g.path([[g.l, g.b + Math.max(g.H, CAP * 0.14)], [g.l, g.b - g.o, 1], [g.r, g.b - g.o, 1], [g.r, CAP - M * 0.5]], ['', 'j']); }],

  '.': [0, 'oo', (g) => g.dot(g.l, g.V * 0.57)],
  ',': [0, 'oo', (g) => g.dg(g.l + g.V * 0.15, g.V * 1.05, g.l - g.V * 0.25, -g.V * 0.8)],
  ':': [0, 'oo', (g) => { g.dot(g.l, g.V * 0.57); g.dot(g.l, g.x - g.V * 0.57); }],
  ';': [0, 'oo', (g) => { g.dg(g.l + g.V * 0.15, g.V * 1.05, g.l - g.V * 0.25, -g.V * 0.8); g.dot(g.l, g.x - g.V * 0.57); }],
  '!': [0, 'ii', (g) => { g.dot(g.l, g.V * 0.57); g.path([[g.l, g.V * 1.14 + 60], [g.l, CAP]]); }],
  '¡': [0, 'ii', (g) => { const y = g.x; g.dot(g.l, y - g.V * 0.57); g.path([[g.l, y - g.V * 1.14 - 60], [g.l, y - CAP]]); }],
  '?': [380, 'oo', (g) => { const M = CAP * 0.46; g.path([[g.l, g.T - Math.max(g.H, CAP * 0.14)], [g.l, g.T + g.o, 1], [g.r, g.T + g.o, 1], [g.r, M, 1], [g.m, M], [g.m, g.V * 1.14 + 60]]); g.dot(g.m, g.V * 0.57); }],
  '¿': [380, 'oo', (g) => { const f = (y) => g.x - y, M = f(CAP * 0.46); g.path([[g.r, f(g.T) + Math.max(g.H, CAP * 0.14)], [g.r, f(g.T + g.o), 1], [g.l, f(g.T + g.o), 1], [g.l, M, 1], [g.m, M], [g.m, f(g.V * 1.14 + 60)]]); g.dot(g.m, f(g.V * 0.57)); }],
  '-': [220, 'oo', (g) => g.bar(0, g.w, g.x * 0.5)],
  '–': [420, 'oo', (g) => g.bar(0, g.w, g.x * 0.5)],
  '_': [460, 'vv', (g) => g.bar(0, g.w, -g.H)],
  "'": [0, 'oo', (g) => g.path([[g.l, CAP * 0.68], [g.l, CAP]])],
  '"': [130, 'oo', (g) => { g.path([[g.l, CAP * 0.68], [g.l, CAP]]); const q = g.l + g.V * 1.5 + 34; g.path([[q, CAP * 0.68], [q, CAP]]); }],
  '(': [130, 'oo', (g) => g.path([[g.w, g.T + 40], [g.l, g.T + 40, 1], [g.l, g.D + 90, 1], [g.w, g.D + 90]])],
  ')': [130, 'oo', (g) => g.path([[0, g.T + 40], [g.r, g.T + 40, 1], [g.r, g.D + 90, 1], [0, g.D + 90]])],
  '/': [320, 'vv', (g) => { const hw = g.hw(g.w * 0.7, CAP + 100); g.dg(hw, -60, g.w - hw, CAP + 40); }],
  '+': [400, 'oo', (g) => { const y = CAP * 0.46, s = g.w / 2; g.bar(0, g.w, y); g.path([[s, y - s], [s, y + s]]); }],
  '=': [400, 'oo', (g) => { const y = CAP * 0.46, d = Math.max(75, g.H * 0.95); g.bar(0, g.w, y - d); g.bar(0, g.w, y + d); }],
  '&': [500, 'ov', (g) => { const M = CAP * 0.52, r = g.r - g.w * 0.1; g.path([[r, g.T + g.o], [g.l + g.w * 0.03, g.T + g.o, 1], [g.l + g.w * 0.03, M, 1], [g.w, M]]); g.path([[g.w * 0.4, M], [g.l, M, 1], [g.l, g.b - g.o, 1], [r, g.b - g.o, 1], [r, M + g.H / 2]], ['j', '']); }],
  '#': [500, 'vv', (g) => { const a = g.w * 0.32, c = g.w * 0.72; g.dg(a - 30, 0, a + 30, CAP); g.dg(c - 30, 0, c + 30, CAP); g.bar(0, g.w, CAP * 0.33); g.bar(0, g.w, CAP * 0.67); }],
};

// Accented letters: the letter, then a mark centred over it.
const MARKS = {
  acute: (g, c, y, s) => g.dg(c - s * 0.4, y, c + s * 0.6, y + s * 1.6 + g.V * 0.5),
  grave: (g, c, y, s) => g.dg(c + s * 0.4, y, c - s * 0.6, y + s * 1.6 + g.V * 0.5),
  hat: (g, c, y, s) => { const q = s * 0.9 + g.V * 0.35, h = s * 1.2 + g.V * 0.5; g.dg(c - q, y, c, y + h); g.dg(c + q, y, c, y + h); },
  dots: (g, c, y, s) => { const d = Math.max(s * 1.05, g.V * 0.95); g.dot(c - d, y + s * 0.75, 1.05); g.dot(c + d, y + s * 0.75, 1.05); },
  tilde: (g, c, y, s) => { const q = Math.max(s, g.V * 1.05), h = Math.max(s * 0.7, g.H * 1.05); g.path([[c - q * 1.3, y + g.b], [c - q * 1.3, y + g.b + h, 1], [c, y + g.b + h, 1], [c, y + g.b, 1], [c + q * 1.3, y + g.b, 1], [c + q * 1.3, y + g.b + h]]); },
  circle: (g, c, y, s) => { const q = Math.max(s * 0.75, g.V * 0.95); g.ring(c - q, y + 22 + g.b, c + q, y + 22 + g.b + q * 1.7); },
  hook: (g, c) => g.path([[c, 10], [c, -80], [c + 30, -80, 1], [c + 30, DESC + g.b, 1], [c - 70, DESC + g.b]], ['j', '']),
};
const ACCENTS = {};
[['acute', 'áéíóúýÁÉÍÓÚÝ', 'aeiouyAEIOUY'], ['grave', 'àèìòùÀÈÌÒÙ', 'aeiouAEIOU'], ['hat', 'âêîôûÂÊÎÔÛ', 'aeiouAEIOU'],
  ['dots', 'äëïöüÿÄËÏÖÜ', 'aeiouyAEIOU'], ['tilde', 'ãñõÃÑÕ', 'anoANO'], ['circle', 'åÅ', 'aA'], ['hook', 'çÇ', 'cC']]
  .forEach(([mark, to, from]) => Array.from(to).forEach((ch, i) => { ACCENTS[ch] = [from[i], mark]; }));

const ALIASES = { '’': "'", '‘': "'", '“': '"', '”': '"', '—': '–', '\u00a0': ' ' };

/** What the alphabet strip shows, and everything the font contains. */
export const SETS = [
  { id: 'lower', label: 'Lowercase', chars: Array.from('abcdefghijklmnopqrstuvwxyz') },
  { id: 'upper', label: 'Capitals', chars: Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ') },
  { id: 'figures', label: 'Figures', chars: Array.from('0123456789') },
  { id: 'marks', label: 'Punctuation', chars: Array.from('.,:;!?¡¿-–_\'"()/+=&#') },
];
export const CHARS = [...SETS.flatMap((s) => s.chars), ...Object.keys(ACCENTS)];
export const ALIAS_OF = ALIASES;

/** Whether a letter has a second, modular drawing. */
export const hasForms = (ch) => !!LETTERS[ACCENTS[ch]?.[0] ?? ch]?.[3];
/** The letter whose settings an accented one follows. */
export const baseOf = (ch) => ACCENTS[ALIASES[ch] ?? ch]?.[0] ?? ALIASES[ch] ?? ch;

function addPart(g, part) {
  const cx = part.x * g.w, cy = part.y, k = part.size / 100;
  const from = g.contours.length;
  const half = 130 * k;
  if (part.type === 'dot') g.dot(cx, cy, 1.3 * k);
  if (part.type === 'bar') g.bar(cx - half, cx + half, cy);
  if (part.type === 'stem') g.path([[cx, cy - half], [cx, cy + half + 0.01]]);
  if (part.type === 'slash') g.dg(cx - half * 0.7, cy - half, cx + half * 0.7, cy + half, ['', '']);
  if (part.type === 'ring') { const q = Math.max(half * 0.8, g.V * 0.8); g.ring(cx - q, cy - q, cx + q, cy + q); }
  if (part.type === 'arch') { const q = Math.max(half, g.V * 0.8); g.path([[cx - q, cy - half], [cx - q, cy + half, 1], [cx + q, cy + half, 1], [cx + q, cy - half]]); }
  if (part.turn) {
    const a = (part.turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    for (let i = from; i < g.contours.length; i += 1) {
      g.contours[i] = map(g.contours[i], (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
    }
  }
  return g.contours.slice(from);
}

const map = (cmds, f) => cmds.map(([c, ...n]) => {
  const out = [c];
  for (let i = 0; i < n.length; i += 2) out.push(...f(n[i], n[i + 1]));
  return out;
});
const spread = (contours) => {
  let x0 = Infinity, x1 = -Infinity;
  contours.forEach((c) => c.forEach((cmd) => { for (let i = 1; i < cmd.length; i += 2) { x0 = Math.min(x0, cmd[i]); x1 = Math.max(x1, cmd[i]); } }));
  return [x0, x1];
};

/** The settings one letter is drawn with: the alphabet's, then its own. */
export const settingsFor = (design, ch) => ({ ...DEFAULTS, ...design.all, ...design.letters?.[baseOf(ch)]?.set });
export const partsFor = (design, ch) => [...(design.parts ?? []), ...(design.letters?.[baseOf(ch)]?.parts ?? [])];

/**
 * Draws a letter. Returns { contours, advance, origin, width, parts } with
 * outlines as M/L/C/Z commands, y up, from the baseline; `origin` is where
 * the letter's own box starts, and `parts` the outlines of each added part.
 */
export function drawLetter(design, char) {
  const ch = ALIASES[char] ?? char;
  const p = settingsFor(design, ch);
  if (ch === ' ') return { contours: [], advance: 190 * (p.width / 100) + p.spacing * 0.8, origin: 0, width: 0, parts: [] };
  const [root, mark] = ACCENTS[ch] ?? [ch];
  const def = LETTERS[root];
  if (!def) return null;
  const [base, sides, classic, modular, modWidth] = def;
  // With square corners a modular v is a u, and an R an A.
  const mod = p.form === 'modular' && modular && !(p.curves < 25 && 'vVR'.includes(root));
  const lower = /[a-z]/.test(root);
  // Slabs are for letters and figures, not for quotes and slashes.
  const g = desk(/[a-z0-9]/i.test(root) ? p : { ...p, serif: 0 }, mod ? modWidth ?? base : base, lower);
  if (mark && mark !== 'hook' && root === 'i') g.stem(g.l, 0, g.x);
  else (mod ? modular : classic)(g);
  // Spaced by the letter itself: its marks and parts may hang over.
  const [x0, x1] = spread(g.contours);

  if (mark) {
    const small = { ...p, weight: Math.min(p.weight * 0.78, 120), serif: 0 };
    const pen = desk(small, 300, true);
    const s = 58 + p.weight * 0.12;
    MARKS[mark](pen, (x0 + x1) / 2, (lower ? p.xHeight : CAP) + 48 + p.weight * 0.16, s);
    g.contours.push(...pen.contours);
  }
  const parts = partsFor(design, ch).map((part) => addPart(g, part));

  const room = p.serif > 0 ? 0.55 : 1;
  const gap = { i: Math.max(4, p.spacing - p.weight * 0.1) * room, o: Math.max(3, p.spacing * 0.58 - p.weight * 0.06), v: p.spacing * 0.2 };
  const left = gap[sides[0]], right = gap[sides[1]];
  const lean = Math.tan((p.slant * Math.PI) / 180);
  const mid = lower ? p.xHeight / 2 : CAP / 2;
  const place = (c) => map(c, (x, y) => [x - x0 + left + (y - mid) * lean, y]);
  return { contours: g.contours.map(place), parts: parts.map((c) => c.map(place)), advance: x1 - x0 + left + right, origin: left - x0, width: g.w };
}

const n1 = (v) => Math.round(v * 10) / 10;
/** Outlines as SVG path data, y down. */
export const toPath = (contours, dx = 0, dy = 0) => contours.map((c) => c.map(([cmd, ...n]) => cmd + n.map((v, i) => n1(i % 2 ? dy - v : dx + v)).join(' ')).join('')).join('');

/** A line of text as one path. Returns { d, width }. */
export function setLine(design, text) {
  let x = 0, d = '';
  for (const ch of text) {
    const g = drawLetter(design, ch);
    if (!g) continue;
    d += toPath(g.contours, x);
    x += g.advance;
  }
  return { d, width: x };
}

// ── Places to start ───────────────────────────────────────────

export const STARTS = [
  { id: 'plain', label: 'Plain', set: {} },
  { id: 'pebble', label: 'Pebble', set: { weight: 150, ends: 'round', width: 104, form: 'modular', spacing: 62 } },
  { id: 'arcade', label: 'Arcade', set: { weight: 112, curves: 0, form: 'modular', width: 92, xHeight: 520 } },
  { id: 'gazette', label: 'Gazette', set: { weight: 104, contrast: 72, serif: 34, xHeight: 460, width: 104, tension: 58 } },
  { id: 'saloon', label: 'Saloon', set: { weight: 92, contrast: -95, serif: 40, width: 78, xHeight: 540, curves: 60 } },
  { id: 'capsule', label: 'Capsule', set: { weight: 84, curves: 100, tension: 82, width: 82, xHeight: 560, form: 'modular' } },
  { id: 'wire', label: 'Wire', set: { weight: 22, ends: 'round', width: 112, spacing: 88, xHeight: 440 } },
  { id: 'chisel', label: 'Chisel', set: { weight: 128, ends: 'angled', contrast: 40, curves: 45, slant: 8, width: 96 } },
];

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = (a, b) => Math.round(a + Math.random() * (b - a));
/** A new alphabet nobody asked for, kept within reason. */
export function surprise() {
  const weight = pick([between(24, 60), between(70, 130), between(130, 200)]);
  return {
    weight, contrast: Math.random() < 0.55 ? 0 : between(-80, 78), width: between(72, 135), xHeight: between(420, 580),
    curves: pick([0, 100, 100, between(25, 90)]), tension: between(45, 85), slant: Math.random() < 0.2 ? between(5, 14) : 0,
    spacing: between(50, 90), serif: Math.random() < 0.28 ? between(15, 45) : 0, ends: pick(['flat', 'flat', 'round', 'angled']), form: pick(['classic', 'modular']),
  };
}
