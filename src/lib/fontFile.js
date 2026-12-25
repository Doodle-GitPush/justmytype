import { ALIAS_OF, CHARS, DEFAULTS, drawLetter, toPath, UPM } from './fontMaker.mjs';

const NAMES = { ' ': 'space' };
const nameOf = (ch) => NAMES[ch] ?? (/[A-Za-z]/.test(ch) && ch.length === 1 && ch < '\x7f' ? ch : `uni${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`);

/** Melts a letter's overlapping strokes into clean outlines. */
function weld(paper, contours) {
  const shape = new paper.CompoundPath({ pathData: toPath(contours), fillRule: 'nonzero', insert: false });
  const whole = shape.unite(undefined, { insert: false });
  // A shape that came out a different size went wrong: keep the strokes.
  const a = shape.bounds, b = whole.bounds;
  if (whole.isEmpty() || Math.abs(a.width - b.width) > 2 || Math.abs(a.height - b.height) > 2) return null;
  whole.reorient(true, false);
  return whole.children ?? [whole];
}

/** Fonts keep whole numbers. Rounding here, not step by step, stops the errors adding up. */
const snap = (path) => ({
  moveTo: (...n) => path.moveTo(...n.map(Math.round)),
  lineTo: (...n) => path.lineTo(...n.map(Math.round)),
  curveTo: (...n) => path.curveTo(...n.map(Math.round)),
  close: () => path.close(),
});

function trace(path, loops) {
  loops.forEach(({ curves, closed }) => {
    if (!closed || !curves.length) return;
    path.moveTo(curves[0].point1.x, -curves[0].point1.y);
    curves.forEach((c) => {
      const { point1: p, point2: q, handle1: a, handle2: b } = c;
      if (c.isStraight()) path.lineTo(q.x, -q.y);
      else path.curveTo(p.x + a.x, -(p.y + a.y), q.x + b.x, -(q.y + b.y), q.x, -q.y);
    });
    path.close();
  });
}

function traceRaw(path, contours) {
  contours.flat().forEach(([c, ...n]) => {
    if (c === 'M') path.moveTo(...n);
    else if (c === 'L') path.lineTo(...n);
    else if (c === 'C') path.curveTo(...n);
    else path.close();
  });
}

/**
 * The design as an OpenType font: a File, ready to download or to load. The
 * two libraries it takes are only fetched when someone gets this far.
 */
export async function makeFontFile(design) {
  const [{ Font, Glyph, Path }, { default: paper }] = await Promise.all([import('opentype.js'), import('paper/dist/paper-core')]);
  paper.setup(new paper.Size(1, 1));

  const aliases = Object.entries(ALIAS_OF).reduce((all, [from, to]) => ({ ...all, [to]: [...(all[to] ?? []), from.codePointAt(0)] }), {});
  const glyph = (ch) => {
    const g = drawLetter(design, ch);
    const path = new Path();
    if (g.contours.length) {
      let loops = null;
      try { loops = weld(paper, g.contours); } catch { /* keep the strokes */ }
      if (loops) trace(snap(path), loops); else traceRaw(snap(path), g.contours);
    }
    const code = ch.codePointAt(0);
    return new Glyph({ name: nameOf(ch), unicode: code, unicodes: [code, ...(aliases[ch] ?? [])], advanceWidth: Math.max(0, Math.round(g.advance)), path });
  };

  const x = design.all?.xHeight ?? DEFAULTS.xHeight, w = design.all?.weight ?? DEFAULTS.weight;
  const blank = new Path();
  [[60, 0, 440, 700], [110, 50, 390, 650]].forEach(([l, b, r, t], i) => {
    const pts = [[l, b], [l, t], [r, t], [r, b]];
    (i ? pts.reverse() : pts).forEach(([px, py], j) => (j ? blank.lineTo(px, py) : blank.moveTo(px, py)));
    blank.close();
  });
  const family = (design.name || 'My Font').trim();
  const font = new Font({
    familyName: family, styleName: 'Regular', unitsPerEm: UPM, ascender: 960, descender: -260,
    description: 'Made with JustMyType',
    glyphs: [new Glyph({ name: '.notdef', advanceWidth: 500, path: blank }), ...[' ', ...CHARS].map(glyph)],
  });
  if (font.tables?.os2) Object.assign(font.tables.os2, { sxHeight: x, sCapHeight: 700, usWeightClass: Math.max(100, Math.min(900, Math.round(w / 24) * 100)) });
  return new File([font.toArrayBuffer()], `${family}.otf`, { type: 'font/otf' });
}
