import { FONT_METADATA } from '../data/fonts';

// One module, one cache. Previously App, FontSection and FontInfoPanel each
// kept a private Set, so every family was requested two or three times.
const requested = new Set();

/** Families bundled locally via @font-face — never fetch these from Google. */
const LOCAL_FAMILIES = new Set(['Wanted Sans']);

/**
 * Ask Google Fonts only for the weights a family actually publishes.
 * 1,077 of 1,926 families ship a single weight; requesting 300–800 for those
 * just makes the browser synthesise the rest.
 */
const axisFor = (family) => {
  const meta = FONT_METADATA.find((m) => m.family === family);
  if (!meta?.weights?.length) return '';

  const weights = [...meta.weights].sort((a, b) => a - b);
  return meta.hasItalic
    ? `:ital,wght@${weights.map((w) => `0,${w}`).join(';')};${weights.map((w) => `1,${w}`).join(';')}`
    : `:wght@${weights.join(';')}`;
};

/**
 * For a variable family, request every axis as a full range instead, so
 * the axis sliders and in-between weights render real instances rather
 * than snapping to the nearest static cut. The CSS2 API wants registered
 * (lowercase) axes alphabetically first, then custom (uppercase) ones.
 */
const variableAxisFor = (family) => {
  const meta = FONT_METADATA.find((m) => m.family === family);
  const axes = (meta?.axes ?? []).filter(([tag]) => tag !== 'ital');
  if (!axes.length) return null;

  const lower = axes.filter(([t]) => t === t.toLowerCase()).sort(([a], [b]) => a.localeCompare(b));
  const upper = axes.filter(([t]) => t !== t.toLowerCase()).sort(([a], [b]) => (a < b ? -1 : 1));
  const ordered = [...lower, ...upper];
  const tags = ordered.map(([t]) => t).join(',');
  const ranges = ordered.map(([, min, max]) => `${min}..${max}`).join(',');

  return meta.hasItalic
    ? `:ital,${tags}@0,${ranges};1,${ranges}`
    : `:${tags}@${ranges}`;
};

/** `family=Name:axes@…` — the same request the app makes, for Copy CSS. */
export const familyQuery = (family) =>
  `family=${family.replace(/\s+/g, '+')}${variableAxisFor(family) ?? axisFor(family)}`;

const cssUrl = (family, axis) =>
  `https://fonts.googleapis.com/css2?family=${family.replace(/\s+/g, '+')}${axis}&display=swap`;

// Which weights and axes to ask for comes from the font database. Anything
// wanted before that's here waits for it: asked for blind, Google sends the
// Regular alone, and every other weight is then faked.
let openGate;
const dataReady = new Promise((resolve) => { openGate = resolve; });

/** Call once the font database has loaded, or failed to. */
export const fontDataReady = () => openGate();

const arrivals = new Map(); // family → promise of its stylesheet

export function loadFont(family) {
  if (!family || requested.has(family) || LOCAL_FAMILIES.has(family)) return;
  requested.add(family);
  arrivals.set(family, dataReady.then(() => request(family)));
}

const request = (family) => new Promise((resolve) => {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.onload = resolve;
  const variable = variableAxisFor(family);
  link.href = cssUrl(family, variable ?? axisFor(family));
  // A few families publish axis ranges the API won't serve for every
  // style — fall back to the static weights rather than no font at all.
  link.onerror = variable
    ? () => { link.onerror = resolve; link.href = cssUrl(family, axisFor(family)); }
    : resolve;
  document.head.appendChild(link);
});

/** Marks a family as already loaded — for fonts added directly via the
 *  FontFace API (user uploads), so loadFont never tries to fetch them
 *  from Google afterwards. */
export function registerLoadedFont(family) {
  requested.add(family);
}

// ── Previews for the font list ────────────────────────

const previews = new Map(); // family → promise of a CSS font-family
const ready = new Map(); // family → that font-family, once it can paint

/** The font-family to show a name in right now, or null if it isn't here yet. */
export const readyPreview = (family) => ready.get(family) ?? null;

/**
 * Just enough of a family to write its own name — a couple of KB, against
 * the hundreds a full variable font can take. It goes in under a private
 * alias so it never stands in for the real thing. Resolves to a CSS
 * font-family, or null if the font couldn't be fetched.
 */
export function previewFont(family) {
  if (previews.has(family)) return previews.get(family);
  const own = `'${family}', sans-serif`;
  const job = (async () => {
    // Uploads and bundled fonts are already here in full.
    if (LOCAL_FAMILIES.has(family) || FONT_METADATA.find((m) => m.family === family)?.custom) return own;
    const css = await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/\s+/g, '+')}&text=${encodeURIComponent([...new Set(family)].join(''))}`)
      .then((r) => (r.ok ? r.text() : ''));
    const url = css.match(/url\(([^)]+)\)/)?.[1];
    if (!url) return null;
    const alias = `jmt-preview-${family.replace(/[^A-Za-z0-9]+/g, '-')}`;
    const face = await new FontFace(alias, `url(${url})`).load();
    document.fonts.add(face);
    return `${alias}, sans-serif`;
  })().catch(() => null).then((name) => {
    if (name) ready.set(family, name);
    else previews.delete(family); // offline, say — worth another go later
    return name;
  });
  previews.set(family, job);
  return job;
}

/** Resolves once the family has actually painted (or after `timeout` ms). */
export function whenFontReady(family, timeout = 3000) {
  loadFont(family);
  if (!family || !document.fonts) return Promise.resolve();

  return Promise.race([
    Promise.resolve(arrivals.get(family))
      .then(() => document.fonts.load(`400 16px "${family}"`))
      .then(() => document.fonts.ready),
    new Promise((resolve) => setTimeout(resolve, timeout)),
  ]);
}
