/** Pure, deterministic ranking shared by the editor and agent CLI. No network or DOM. */
export const PROJECTS = ['website', 'product', 'editorial', 'brand'];
export const LANGUAGES = ['latin', 'latin-ext', 'cyrillic', 'greek', 'devanagari', 'arabic', 'hebrew', 'japanese', 'korean'];
const MOOD_WORDS = {
  editorial: /editorial|magazine|journal|literary|publishing/i,
  tech: /tech|software|saas|dashboard|developer|digital/i,
  playful: /playful|friendly|kids|children|fun|joyful/i,
  luxury: /luxury|elegant|premium|fashion|refined/i,
  retro: /retro|vintage|nostalgic|heritage/i,
};
const DISPLAY_ONLY = /\b(SC|Caps|Hairline|Stencil|Decorative|Outline|Shadow|Inline|Display)\b/;
const serif = f => f.category === 'Serif' || /Serif/.test(f.stroke ?? '') && f.stroke !== 'Sans Serif';
const weights = f => f.weights?.length ? f.weights : [400];
const weight = (f, target) => weights(f).reduce((a, b) => Math.abs(b - target) < Math.abs(a - target) ? b : a);
const covers = (f, language) => (f.subsets ?? ['latin']).includes(language);
const moodFit = (f, mood, role) => {
  if (mood === 'any') return 0;
  if (role === 'body') return (mood === 'editorial' ? serif(f) : f.category === 'Sans Serif') ? 8 : 0;
  if (mood === 'editorial' || mood === 'luxury') return serif(f) ? 22 : -12;
  if (mood === 'tech') return ['Sans Serif', 'Monospace'].includes(f.category) ? 22 : -12;
  if (mood === 'playful') return ['Display', 'Handwriting'].includes(f.category) ? 22 : 0;
  if (mood === 'retro') return f.category === 'Display' || f.stroke === 'Slab Serif' ? 22 : 0;
  return 0;
};
export function resolveBrief({ brief = '', mood = 'any', project = 'website', language = 'latin' } = {}) {
  const inferred = Object.entries(MOOD_WORDS).find(([, pattern]) => pattern.test(brief))?.[0];
  return { brief: String(brief).slice(0, 1000), project, language, mood: mood === 'any' ? inferred ?? 'any' : mood };
}
export function recommendPairs(metadata, options = {}) {
  const requirements = resolveBrief(options);
  const { project, language, mood } = requirements;
  if (!PROJECTS.includes(project) || !LANGUAGES.includes(language)) throw new Error('Unsupported project or language');
  if (!['any', ...Object.keys(MOOD_WORDS)].includes(mood)) throw new Error('Unsupported mood');
  const pool = options.pool ? new Set(options.pool) : null;
  const available = metadata.filter(f => !f.custom && (!pool || pool.has(f.family)) && covers(f, language));
  const bodySafe = f => ['Serif', 'Sans Serif', 'Monospace'].includes(f.category) && !DISPLAY_ONLY.test(f.family) && weights(f).includes(400);
  const quality = f => 12 / (1 + (f.pop ?? 1600) / 150) + Math.min(weights(f).length, 5);
  const roleScore = (f, role) => quality(f) + moodFit(f, mood, role)
    + (project === 'product' && f.category === 'Sans Serif' ? 15 : 0)
    + (project === 'editorial' && role === 'heading' && serif(f) ? 15 : 0)
    + (project === 'brand' && role === 'heading' && f.category === 'Display' ? 10 : 0)
    + (role === 'body' && f.hasItalic ? 4 : 0)
    - (role === 'body' && f.category === 'Monospace' ? 14 : 0)
    - (language.startsWith('latin') && f.script ? 20 : 0);
  const candidates = role => available.filter(f => role !== 'body' || bodySafe(f))
    .filter(f => !(role === 'heading' ? options.lockedHeading : options.lockedBody) || f.family === (role === 'heading' ? options.lockedHeading : options.lockedBody))
    .sort((a, b) => roleScore(b, role) - roleScore(a, role) || a.family.localeCompare(b.family)).slice(0, 70);
  const pairs = [];
  for (const h of candidates('heading')) for (const b of candidates('body')) {
    if (h.family === b.family) continue;
    const contrast = serif(h) !== serif(b) || h.category !== b.category;
    const raw = roleScore(h, 'heading') + roleScore(b, 'body') + (contrast ? 14 : project === 'product' || mood === 'tech' ? 10 : 0);
    const reasons = [contrast ? 'Distinct heading and body structure creates hierarchy.' : 'A restrained pairing for a consistent visual voice.', 'Body face includes a true regular weight for reading.'];
    if (mood !== 'any' && moodFit(h, mood, 'heading') > 0) reasons.push(`Heading structure fits the ${mood} direction.`);
    if (b.hasItalic) reasons.push('Body italics support emphasis and longer content.');
    pairs.push({ heading: h.family, body: b.family, headingWeight: weight(h, 700), bodyWeight: weight(b, 400), rankScore: Math.round(raw * 10) / 10, reasons, requirements });
  }
  pairs.sort((a, b) => b.rankScore - a.rankScore || a.heading.localeCompare(b.heading) || a.body.localeCompare(b.body));
  // Diversify the shortlist so a designer sees alternatives, not one heading repeated.
  const result = [], headings = new Set(), bodies = new Set();
  const limit = Math.max(1, Math.min(20, Number(options.limit) || 3));
  for (const pair of pairs) {
    if ((headings.has(pair.heading) && !options.lockedHeading) || (bodies.has(pair.body) && !options.lockedBody)) continue;
    result.push(pair); headings.add(pair.heading); bodies.add(pair.body);
    if (result.length >= limit) break;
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
