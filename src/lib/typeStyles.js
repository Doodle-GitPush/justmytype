import { FONT_METADATA } from '../data/fonts';

const FALLBACK = {
  Serif: 'serif',
  Monospace: 'monospace',
  Handwriting: 'cursive',
  Display: 'sans-serif',
  'Sans Serif': 'sans-serif',
};

const metaOf = (family) => FONT_METADATA.find((m) => m.family === family);

/** A category-appropriate generic fallback beats hard-coding `sans-serif`. */
export const fallbackFor = (family) =>
  FALLBACK[metaOf(family)?.category] ?? 'sans-serif';

export const stack = (family) => `'${family}', ${fallbackFor(family)}`;

// ── Variable axes ─────────────────────────────────────

const AXIS_NAMES = {
  wght: 'Weight', wdth: 'Width', opsz: 'Optical size', slnt: 'Slant', ital: 'Italic',
  GRAD: 'Grade', SOFT: 'Softness', WONK: 'Wonky', CASL: 'Casual', CRSV: 'Cursive',
  MONO: 'Monospace', XTRA: 'Counter width', XOPQ: 'Thick stroke', YOPQ: 'Thin stroke',
  YTLC: 'Lowercase height', YTUC: 'Uppercase height', YTAS: 'Ascender', YTDE: 'Descender',
  YTFI: 'Figure height', ELSH: 'Element shape', ELXP: 'Element expansion', ELGR: 'Element grid',
  MORF: 'Morph', ROND: 'Roundness', BLED: 'Bleed', SCAN: 'Scanlines', XROT: 'Rotation X',
  YROT: 'Rotation Y', SHRP: 'Sharpness', FLAR: 'Flare', VOLM: 'Volume', INFM: 'Informality',
  SPAC: 'Spacing', EDPT: 'Extrusion depth', EHLT: 'Edge highlight', HEXP: 'Hyper expansion',
  YEAR: 'Year', ARRR: 'AR-RR', BNCE: 'Bounce', SZP1: 'Segment size 1', SZP2: 'Segment size 2',
  XPN1: 'Horizontal pos 1', XPN2: 'Horizontal pos 2', YPN1: 'Vertical pos 1', YPN2: 'Vertical pos 2',
  YELA: 'Vertical element alignment', SHLN: 'Shadow length',
};

export const axisName = (tag) => AXIS_NAMES[tag] ?? tag;

/** [{ tag, min, max, def }] for a variable family, [] otherwise. */
export const axesFor = (family) =>
  (metaOf(family)?.axes ?? []).map(([tag, min, max, def]) => ({ tag, min, max, def }));

/** The wght axis range, when the family is variable in weight. */
export const weightRangeFor = (family) => {
  const w = axesFor(family).find((a) => a.tag === 'wght');
  return w ? [w.min, w.max] : null;
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * `font-variation-settings` for the axes this family actually has — values
 * left over from a previous font's axes are simply ignored, so nothing
 * needs resetting when the font changes. Weight stays on `font-weight`.
 */
export const variationSettings = (family, axes) => {
  if (!axes) return undefined;
  const parts = axesFor(family)
    .filter((a) => a.tag !== 'wght' && axes[a.tag] !== undefined && axes[a.tag] !== a.def)
    .map((a) => `'${a.tag}' ${clamp(axes[a.tag], a.min, a.max)}`);
  return parts.length ? parts.join(', ') : undefined;
};

// ── OpenType features ─────────────────────────────────

/** Features offered in the UI. `on` = the browser's default for that feature. */
export const OT_FEATURES = [
  { tag: 'kern', label: 'Kerning', on: true },
  { tag: 'liga', label: 'Ligatures', on: true },
  { tag: 'calt', label: 'Contextual', on: true },
  { tag: 'dlig', label: 'Rare ligatures' },
  { tag: 'swsh', label: 'Swash' },
  { tag: 'salt', label: 'Alternates' },
  { tag: 'smcp', label: 'Small caps' },
  { tag: 'c2sc', label: 'Caps → small' },
  { tag: 'onum', label: 'Old-style nums' },
  { tag: 'lnum', label: 'Lining nums' },
  { tag: 'tnum', label: 'Tabular nums' },
  { tag: 'frac', label: 'Fractions' },
  { tag: 'zero', label: 'Slashed zero' },
  { tag: 'case', label: 'Case-sensitive' },
  { tag: 'ss01', label: 'Set 1' },
  { tag: 'ss02', label: 'Set 2' },
  { tag: 'ss03', label: 'Set 3' },
  { tag: 'ss04', label: 'Set 4' },
  { tag: 'ss05', label: 'Set 5' },
];

const DEFAULT_ON = new Set(OT_FEATURES.filter((f) => f.on).map((f) => f.tag));

export const featureEnabled = (features, tag) => features?.[tag] ?? DEFAULT_ON.has(tag);

/** `font-feature-settings` — only features that differ from the browser default. */
export const featureSettings = (features) => {
  if (!features) return undefined;
  const parts = Object.entries(features)
    .filter(([tag, on]) => on !== DEFAULT_ON.has(tag))
    .map(([tag, on]) => `'${tag}' ${on ? 1 : 0}`);
  return parts.length ? parts.join(', ') : undefined;
};

/** Axes + features as style props, for places that set their own size/weight. */
export const fxStyle = (family, controls) => ({
  fontVariationSettings: variationSettings(family, controls?.axes),
  fontFeatureSettings: featureSettings(controls?.features),
});

// ── Text styling ──────────────────────────────────────

export const CASES = ['uppercase', 'lowercase', 'capitalize'];

/** A case applied to the words themselves, for where CSS can't be left to it. */
export const setCase = (text, tt) => {
  if (tt === 'uppercase') return text.toUpperCase();
  if (tt === 'lowercase') return text.toLowerCase();
  if (tt === 'capitalize') return text.replace(/(^|[\s—–-])(\p{L})/gu, (_, gap, letter) => gap + letter.toUpperCase());
  return text;
};

/** What each line starts from, and goes back to on Reset. */
export const CONTROL_DEFAULTS = {
  heading: { size: 24, weight: 700, lh: 1.3, ls: 0 },
  subtext: { size: 15, weight: 400, lh: 1.7, ls: 0 },
};

/**
 * Case, italics, lines, word spacing, colour and outline — all optional
 * extras on a font's controls, so an untouched font adds nothing. Opacity
 * goes through the colour rather than `opacity`, which the entrance
 * animations own.
 *
 * controls: { tt, italic, underline, strike, ws (em), color (#rrggbb), op (0–1), outline (px) }
 */
export const textStyle = (c) => {
  if (!c) return {};
  const out = {};
  if (c.tt) out.textTransform = c.tt;
  if (c.italic) out.fontStyle = 'italic';
  const lines = [c.underline && 'underline', c.strike && 'line-through'].filter(Boolean);
  if (lines.length) {
    out.textDecorationLine = lines.join(' ');
    out.textDecorationThickness = 'from-font';
    out.textUnderlineOffset = '0.12em';
  }
  if (c.ws) out.wordSpacing = `${c.ws}em`;
  if (c.color) out.color = c.color;
  if (c.op !== undefined && c.op < 1) {
    out.color = `color-mix(in srgb, ${c.color ?? 'var(--color-foreground)'} ${Math.round(c.op * 100)}%, transparent)`;
  }
  // Outlined type is hollow: the stroke takes the colour, the fill goes.
  if (c.outline) {
    out.WebkitTextStroke = `${c.outline}px currentColor`;
    out.WebkitTextFillColor = 'transparent';
  }
  return out;
};

/** The extras worth sharing, checked — they may arrive from a link. */
export const pickTextStyle = (c) => {
  if (!c || typeof c !== 'object') return {};
  const out = {};
  if (CASES.includes(c.tt)) out.tt = c.tt;
  for (const k of ['italic', 'underline', 'strike']) if (c[k] === true) out[k] = true;
  const num = (k, lo, hi) => { if (typeof c[k] === 'number' && c[k] >= lo && c[k] <= hi) out[k] = c[k]; };
  num('ws', -0.5, 2);
  num('op', 0, 1);
  num('outline', 0, 8);
  if (/^#[0-9a-f]{6}$/i.test(c.color ?? '')) out.color = c.color;
  return out;
};

/** Just the face — family plus its axes/features — without size or spacing. */
export const faceOf = (style) => ({
  fontFamily: style.fontFamily,
  fontStyle: style.fontStyle,
  fontVariationSettings: style.fontVariationSettings,
  fontFeatureSettings: style.fontFeatureSettings,
});

/** Build the inline style object for a font + its controls. */
export const typeStyle = (family, controls, lineHeightOverride) => ({
  fontFamily: stack(family),
  fontSize: `${controls.size}px`,
  fontWeight: controls.weight,
  lineHeight: lineHeightOverride ?? controls.lh,
  letterSpacing: `${controls.ls}em`,
  ...fxStyle(family, controls),
  ...textStyle(controls),
});
