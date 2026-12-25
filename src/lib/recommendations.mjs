/**
 * Pure, deterministic ranking shared by the editor and agent CLI. No network or DOM.
 *
 * A brief is read for tones ("elegant") and subjects ("architecture"), see
 * briefLexicon.mjs. Every font is then scored on how it feels, using the
 * ratings in public/font-character.json (pass them as `options.character`;
 * without them it falls back to broad categories), and pairs are scored on
 * how the two work together.
 */
import { MOOD_CONCEPTS, PROJECT_CONCEPTS, SUBJECTS, TONES } from './briefLexicon.mjs';
import { CURATED } from './curatedPairs.mjs';

export const PROJECTS = ['website', 'product', 'editorial', 'brand'];
export const LANGUAGES = ['latin', 'latin-ext', 'cyrillic', 'greek', 'devanagari', 'arabic', 'hebrew', 'japanese', 'korean'];

const DISPLAY_ONLY = /\b(SC|Caps|Hairline|Stencil|Decorative|Outline|Shadow|Inline|Display|Headline|Infant|Guides)\b/;
const UNREADABLE = /Barcode|Redacted|Symbols|Icons|Emoji|^Flow |Yarndings|Wavefont|Blank/;
// Free to use, but they're somebody else's voice.
const HOUSE = /^(Google Sans|YouTube|Product Sans)/;
const serif = f => f.category === 'Serif' || /Serif/.test(f.stroke ?? '') && f.stroke !== 'Sans Serif';
const weights = f => f.weights?.length ? f.weights : [400];
const weight = (f, target) => weights(f).reduce((a, b) => Math.abs(b - target) < Math.abs(a - target) ? b : a);
const covers = (f, language) => (f.subsets ?? ['latin']).includes(language);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// ── Reading the brief ─────────────────────────────────────────

// "not too playful", "no serifs", "not corporate or stuffy", "less formal"
const NEGATED = /(?:\b(?:not|no|non|never|without|avoid\w*|nothing|less|isn['’]?t|don['’]?t)\b)(?:\s+(?:[\w-]+\s+n?or|too|very|overly|at|all|be|look|feel|want|anything|a|an|the|so|that|and|or|really|it|to|any|bit))*[\s-]*$/i;
const matcher = words => new RegExp(`(?<![\\p{L}\\p{N}])(?:${words})(?![\\p{L}\\p{N}])`, 'giu');

// Asking for a kind of letter outright.
const STYLES = [
  { say: 'sans', words: 'sans(?:[- ]serifs?)?|grotesks?|grotesques?', test: f => f.category === 'Sans Serif' },
  { say: 'slab', words: 'slabs?(?:[- ]serifs?)?|egyptian', test: f => f.stroke === 'Slab Serif' },
  { say: 'serif', words: '(?<!sans[- ]|slab[- ])serifs?|serifed', test: serif },
  { say: 'monospace', words: 'mono(?:space[d]?)?|typewriter', test: f => f.category === 'Monospace' },
  { say: 'script', words: 'scripts?|cursive|calligraph\\w*|brush lettering', test: f => f.category === 'Handwriting' },
];

const LEXICON = [
  ...TONES.map(c => ({ ...c, weight: c.strong ? 1.6 : 1, pattern: matcher(c.words) })),
  ...SUBJECTS.map(c => ({ ...c, weight: 0.6, pattern: matcher(c.words) })),
];
const STYLE_PATTERNS = STYLES.map(s => ({ ...s, pattern: matcher(s.words) }));

/** Whether a pattern is in the text, and whether it's wanted: 1, −1, or 0 for absent. */
function sense(text, pattern) {
  let found = 0;
  for (const m of text.matchAll(pattern)) {
    if (!NEGATED.test(text.slice(Math.max(0, m.index - 40), m.index))) return 1;
    found = -1;
  }
  return found;
}

function readBrief(text) {
  const concepts = [], styles = [];
  for (const c of LEXICON) {
    const s = sense(text, c.pattern);
    if (s) concepts.push({ concept: c, weight: s > 0 ? c.weight : -0.8 });
  }
  for (const st of STYLE_PATTERNS) {
    const s = sense(text, st.pattern);
    if (s) styles.push({ ...st, sign: s });
  }
  return { concepts, styles };
}

/**
 * What a brief comes to: the mood it's nearest, and `heard`, the tones and
 * subjects found in it, most telling first.
 */
export function resolveBrief({ brief = '', mood = 'any', project = 'website', language = 'latin' } = {}) {
  const text = String(brief).slice(0, 1000);
  const { concepts, styles } = readBrief(text);
  const wanted = concepts.filter(c => c.weight > 0);
  return {
    brief: text, project, language,
    mood: mood === 'any' ? wanted.find(c => c.concept.mood)?.concept.mood ?? 'any' : mood,
    heard: [...wanted.map(c => c.concept.say), ...styles.filter(s => s.sign > 0).map(s => s.say)],
  };
}

// ── Judging a font ────────────────────────────────────────────

const groupOf = style => style.slice(0, style.indexOf('/') + 1);

/** Unpacks font-character.json rows as they're needed. */
function reader(character) {
  const cache = new Map();
  return (family, role) => {
    const row = character?.fonts?.[family];
    if (!row) return null;
    const key = `${role}:${family}`;
    if (!cache.has(key)) {
      const code = (role === 'body' && row[1]) || row[0];
      const feel = {};
      character.feels.forEach((name, i) => {
        if (code[i] === '.') return;
        const [mean, spread] = character.stats[i];
        feel[name] = clamp(((code.charCodeAt(i) - 97) * 4 - mean) / spread, -2.2, 2.2);
      });
      cache.set(key, { feel, quality: row[2], styles: [...row[3]].map(c => character.styles[c.charCodeAt(0) - 65]) });
    }
    return cache.get(key);
  };
}

/** How well a font answers one concept, roughly −2 to 3. */
function answers(f, c, concept) {
  const byCategory = concept.cat?.[f.category] ?? 0;
  if (!c) return byCategory * 1.6;
  let sum = 0, total = 0;
  for (const [name, w] of Object.entries(concept.feel)) {
    // Nobody rated it for this: a small mark against, if it was wanted.
    sum += w * (c.feel[name] ?? (w > 0 ? -0.35 : -0.2));
    total += Math.abs(w);
  }
  const likes = c.styles.map(s => concept.like?.[s] ?? concept.like?.[groupOf(s)] ?? 0);
  const avoided = c.styles.some(s => !concept.like?.[s] && concept.avoid?.some(a => a === s || a === groupOf(s)));
  return (sum / total) * 1.15 + Math.max(0, ...likes) * 0.8 + byCategory * 0.35 - (avoided ? 1.3 : 0);
}

// Well-used fonts are a safe bet, but the few everyone uses say nothing.
const standing = (f, role) => {
  const rank = f.pop ?? 1900;
  const known = clamp(1.25 - Math.log10(Math.max(rank, 60) / 60) * 0.95, -0.2, 1.25);
  return rank <= 25 ? known - (role === 'heading' ? 0.9 : 0.35) : known;
};

const PLAIN_THEMES = new Set(['Theme/Techno']);

function judge(f, c, role, wants) {
  const { concepts, styles, project, language } = wants;
  let score = standing(f, role) * (role === 'body' ? 0.7 : 0.8) - (HOUSE.test(f.family) ? 1.8 : 0);
  if (c) score += clamp((c.quality - 70) / 14, -1.6, 1.2) * 0.6;

  for (const { concept, weight: w } of concepts) {
    const fit = answers(f, c, concept);
    // The heading carries the voice; the body only mustn't argue with it.
    score += (w < 0 ? Math.max(0, fit) : fit) * w * (role === 'body' ? 0.4 : 1.5);
  }
  if (role === 'heading') {
    for (const s of styles) score += (s.test(f) ? 1 : 0) * (s.sign > 0 ? 3.2 : -5);
    // Costume lettering has to be asked for.
    const costume = c?.styles.filter(s => s.startsWith('Theme/') && !PLAIN_THEMES.has(s)) ?? [];
    if (costume.length && !costume.some(s => concepts.some(x => x.weight > 0 && x.concept.like?.[s]))) score -= 1.6;
    if (f.category === 'Display' && !concepts.some(x => x.weight > 0 && x.concept.cat?.Display)) score -= 1.1;
    if (f.category === 'Handwriting' && !concepts.some(x => x.weight > 0 && x.concept.cat?.Handwriting) && !styles.some(s => s.say === 'script' && s.sign > 0)) score -= 1.8;
    if (f.category === 'Monospace' && !concepts.some(x => x.concept.cat?.Monospace) && !styles.some(s => s.say === 'monospace')) score -= 1;
    if (concepts.some(x => x.weight > 0 && x.concept.bold) && Math.max(...weights(f)) >= 700) score += 0.3;
  } else {
    // Reading face: even, sober, with the weights and italics text needs.
    if (c) score += ((c.feel.Competent ?? 0) + (c.feel.Business ?? 0) - Math.max(0, c.feel.Awkward ?? 0) - Math.max(0, c.feel.Rugged ?? 0) * 0.5) * 0.28;
    if (c?.styles.some(s => s.startsWith('Theme/'))) score -= 1.6;
    score += Math.min(weights(f).length, 6) * 0.1 + (f.hasItalic ? 0.45 : 0);
    if (f.category === 'Monospace') score -= concepts.some(x => x.concept.cat?.Monospace) ? 0.4 : 2.4;
    for (const { concept, weight: w } of concepts) if (w > 0) score += (concept.cat?.[f.category] ?? 0) * w * 0.7;
    for (const s of styles) if (s.sign < 0 && s.test(f)) score -= 5;
    if (project === 'product' && f.category === 'Sans Serif') score += 0.8;
  }
  if (language.startsWith('latin') && f.script) score -= 1.6;
  return score;
}

// ── Pairing them ──────────────────────────────────────────────

const pairKey = (h, b) => `${h}|${b}`;
const KNOWN = new Map(CURATED.map(([h, b, moods]) => [pairKey(h, b), moods]));
const GENERIC = new Set(['Libre', 'DM', 'IBM', 'Source', 'Open', 'Old', 'New', 'Space', 'Red', 'Big', 'Work', 'One', 'Rubik', 'Baloo', 'Zen', 'Noto']);
const root = family => { const [a, b = ''] = family.split(' '); return GENERIC.has(a) ? `${a} ${b}` : a; };

function together(h, b, ch, cb, mood) {
  let score = 0;
  const moods = KNOWN.get(pairKey(h.family, b.family));
  if (moods) score += moods.includes(mood) ? 1.3 : 0.7;
  const contrast = serif(h) !== serif(b) || h.category !== b.category;
  if (contrast) return score + 1;
  if (root(h.family) === root(b.family)) return score - 0.9;
  // Two of the same kind: near-twins look like a mistake.
  const shared = ch && cb && cb.styles.some(s => ch.styles.includes(s));
  return score - (serif(h) ? 1 : shared ? 1.1 : 0.2);
}

const FEEL_WORDS = {
  Active: 'energetic', Artistic: 'artistic', Awkward: 'offbeat', Business: 'businesslike', Calm: 'calm', Childlike: 'childlike', Competent: 'assured', Cute: 'cute', Excited: 'excitable', Fancy: 'ornate',
  Futuristic: 'futuristic', Happy: 'cheerful', Innovative: 'inventive', Loud: 'loud', Playful: 'playful', Rugged: 'rugged', Sincere: 'sincere', Sophisticated: 'sophisticated', Stiff: 'upright', Vintage: 'vintage',
};
const list = words => words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0];

function explain(h, b, ch, wants) {
  const reasons = [];
  const pull = new Map();
  if (ch) {
    for (const { concept, weight: w } of wants.concepts) {
      if (w <= 0) continue;
      for (const [name, v] of Object.entries(concept.feel)) if (v > 0 && (ch.feel[name] ?? 0) > 0.35) pull.set(name, (pull.get(name) ?? 0) + v * w * ch.feel[name]);
    }
  }
  const traits = [...pull].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([name]) => FEEL_WORDS[name]);
  if (traits.length) reasons.push(`${h.family} comes across as ${list(traits)}.`);
  const contrast = serif(h) !== serif(b) || h.category !== b.category;
  if (KNOWN.has(pairKey(h.family, b.family))) reasons.push('One of our tried and tested pairings.');
  reasons.push(contrast ? 'Different structures, so heading and text never blur together.' : root(h.family) === root(b.family) ? 'Drawn as one family, so they agree on the details.' : 'Close relatives: let size and weight do the separating.');
  reasons.push(b.hasItalic ? `${b.family} has a true regular and italics for longer reading.` : `${b.family} has a true regular weight for reading.`);
  return reasons;
}

export function recommendPairs(metadata, options = {}) {
  const requirements = resolveBrief(options);
  const { project, language, mood } = requirements;
  if (!PROJECTS.includes(project) || !LANGUAGES.includes(language)) throw new Error('Unsupported project or language');
  if (!['any', ...Object.keys(MOOD_CONCEPTS)].includes(mood)) throw new Error('Unsupported mood');

  const { concepts, styles } = readBrief(requirements.brief);
  // A chosen mood leads and the brief colours it in.
  const chosen = options.mood && options.mood !== 'any' ? MOOD_CONCEPTS[options.mood] : null;
  if (chosen) {
    concepts.forEach(c => { c.weight *= 0.5; });
    concepts.unshift({ concept: chosen, weight: 1.4 });
  }
  if (PROJECT_CONCEPTS[project]) concepts.push({ concept: PROJECT_CONCEPTS[project], weight: concepts.length ? 0.5 : 1 });
  // A brief full of adjectives shouldn't drown out everything else.
  const load = concepts.reduce((a, c) => a + Math.abs(c.weight), 0);
  if (load > 2) concepts.forEach(c => { c.weight *= 2 / load; });
  const wants = { concepts, styles, project, language };

  const pool = options.pool ? new Set(options.pool) : null;
  const available = metadata.filter(f => !f.custom && (!pool || pool.has(f.family)) && covers(f, language) && !UNREADABLE.test(f.family));
  const bodySafe = f => ['Serif', 'Sans Serif', 'Monospace'].includes(f.category) && !DISPLAY_ONLY.test(f.family) && weights(f).includes(400);
  const characterOf = reader(options.character);
  const candidates = (role, locked) => available
    .filter(f => (role !== 'body' || bodySafe(f)) && (!locked || f.family === locked))
    .map(f => { const c = characterOf(f.family, role); return { f, c, score: judge(f, c, role, wants) }; })
    .sort((a, b) => b.score - a.score || a.f.family.localeCompare(b.f.family))
    .slice(0, 80);

  const headings = candidates('heading', options.lockedHeading), bodies = candidates('body', options.lockedBody);
  const pairs = [];
  for (const h of headings) for (const b of bodies) {
    if (h.f.family === b.f.family) continue;
    pairs.push({ h, b, score: h.score + b.score + together(h.f, b.f, h.c, b.c, mood) });
  }
  pairs.sort((a, b) => b.score - a.score || a.h.f.family.localeCompare(b.h.f.family) || a.b.f.family.localeCompare(b.b.f.family));

  // Diversify the shortlist so a designer sees alternatives, not one heading
  // repeated, nor its near relations. Text faces may come back further down.
  const result = [], seen = new Set(), used = new Map();
  const limit = clamp(Number(options.limit) || 3, 1, 20);
  const take = ({ h, b, score }) => {
    result.push({
      heading: h.f.family, body: b.f.family, headingWeight: weight(h.f, 700), bodyWeight: weight(b.f, 400),
      rankScore: Math.round(score * 10) / 10, reasons: explain(h.f, b.f, h.c, wants), requirements,
    });
    seen.add(root(h.f.family)); used.set(b.f.family, (used.get(b.f.family) ?? 0) + 1);
  };
  while (result.length < limit) {
    const repeats = result.length < 6 ? 0 : 1;
    const next = pairs.find(({ h, b }) => (options.lockedHeading ? !result.some(r => r.body === b.f.family) : !seen.has(root(h.f.family)))
      && (options.lockedBody || (used.get(b.f.family) ?? 0) <= repeats)
      // Nor the same two the other way up.
      && !result.some(r => r.heading === b.f.family && r.body === h.f.family));
    if (!next) break;
    take(next);
  }
  return result;
}

export function agentHandoff(pair) {
  const { heading, body, headingWeight, bodyWeight } = pair;
  const query = (name, w) => `family=${encodeURIComponent(name).replace(/%20/g, '+')}:wght@${w}`;
  const stylesheet = `https://fonts.googleapis.com/css2?${query(heading, headingWeight)}&${query(body, bodyWeight)}&display=swap`;
  return { schemaVersion: 1, ...pair, source: 'Google Fonts', stylesheet,
    css: `@import url('${stylesheet}');\n:root { --font-heading: '${heading}'; --font-body: '${body}'; }\nh1, h2, h3 { font-family: var(--font-heading), serif; font-weight: ${headingWeight}; line-height: 1.15; }\nbody { font-family: var(--font-body), sans-serif; font-weight: ${bodyWeight}; line-height: 1.6; }`,
    note: 'Scores are relative metadata heuristics, not measured quality or confidence. Verify font licenses and exact character coverage for your project.' };
}
