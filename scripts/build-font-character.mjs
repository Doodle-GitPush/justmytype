// Builds public/font-character.json: how each family *feels*, for matching a
// brief. Source: the hand-assessed tags in Google's open fonts repository
// (github.com/google/fonts, tags/all/families.csv), squeezed to what the
// matcher uses.
//
//   git clone --depth 1 --filter=blob:none --no-checkout https://github.com/google/fonts
//   (cd fonts && git sparse-checkout set --no-cone '/tags/*' && git checkout)
//   node scripts/build-font-character.mjs fonts/tags/all/families.csv
//
// Output: { feels, stats, styles, fonts: { family: [heading, body, quality, styles] } }
//   heading, body  one letter per feel, 'a'–'z' for 0–100, '.' where unrated;
//                  as set in bold for headings and regular for body ('' = same)
//   stats          [mean, spread] of each feel over all families, to judge
//                  "very calm" against how calm fonts generally are
//   quality        0–100: drawing, spacing and concept, averaged
//   styles         one character per style, indexing `styles` from 'A'
import { readFile, writeFile } from 'node:fs/promises';

const source = process.argv[2];
if (!source) { console.error('Usage: node scripts/build-font-character.mjs path/to/families.csv'); process.exit(1); }

const FEELS = ['Active', 'Artistic', 'Awkward', 'Business', 'Calm', 'Childlike', 'Competent', 'Cute', 'Excited', 'Fancy', 'Futuristic', 'Happy', 'Innovative', 'Loud', 'Playful', 'Rugged', 'Sincere', 'Sophisticated', 'Stiff', 'Vintage'];
const QUALITY = ['Drawing', 'Spacing', 'Concept'];
const STYLE_GROUPS = new Set(['Sans', 'Serif', 'Slab', 'Script', 'Theme', 'Special use']);

const known = new Set(JSON.parse(await readFile(new URL('../public/font-metadata.json', import.meta.url), 'utf8')).map((f) => f.family));
const fonts = new Map();
const styles = [];

for (const line of (await readFile(source, 'utf8')).split(/\r?\n/)) {
  // family, axis position (may be quoted, with commas), /Group/Tag, score
  const m = line.match(/^("[^"]*"|[^,]*),("[^"]*"|[^,]*),\/([^/]+)\/([^,]+),([\d.]+)\s*$/);
  if (!m) continue;
  const [, rawFamily, at, group, tag, score] = m;
  const family = rawFamily.replace(/"/g, '');
  if (!known.has(family)) continue;
  if (!fonts.has(family)) fonts.set(family, { feels: {}, quality: [], styles: new Set() });
  const f = fonts.get(family);
  if (group === 'Expressive' && FEELS.includes(tag)) (f.feels[tag] ??= []).push([Number(at.match(/wght@([\d.]+)/)?.[1] ?? 0), Number(score)]);
  else if (group === 'Quality' && QUALITY.includes(tag)) f.quality.push(Number(score));
  else if (STYLE_GROUPS.has(group) && Number(score) >= 60) {
    const name = `${group}/${tag}`;
    if (!styles.includes(name)) styles.push(name);
    f.styles.add(styles.indexOf(name));
  }
}

// Rated at a few weights: take the nearest to the one it'll be used at.
const at = (rows, weight) => (rows ? rows.reduce((best, r) => (Math.abs((r[0] || weight) - weight) < Math.abs((best[0] || weight) - weight) ? r : best))[1] : null);
const letters = (f, weight) => FEELS.map((t) => { const v = at(f.feels[t], weight); return v === null ? '.' : String.fromCharCode(97 + Math.round((v / 100) * 25)); }).join('');

const out = {};
for (const [family, f] of [...fonts].sort(([a], [b]) => a.localeCompare(b))) {
  const heading = letters(f, 700), body = letters(f, 400);
  const quality = f.quality.length ? Math.round(f.quality.reduce((a, b) => a + b, 0) / f.quality.length) : 50;
  out[family] = [heading, body === heading ? '' : body, quality, [...f.styles].map((i) => String.fromCharCode(65 + i)).join('')];
}
const stats = FEELS.map((_, i) => {
  const all = Object.values(out).map(([h]) => h[i]).filter((c) => c !== '.').map((c) => (c.charCodeAt(0) - 97) * 4);
  const mean = all.reduce((a, b) => a + b, 0) / all.length;
  return [Math.round(mean), Math.round(Math.sqrt(all.reduce((a, b) => a + (b - mean) ** 2, 0) / all.length))];
});

await writeFile(new URL('../public/font-character.json', import.meta.url), JSON.stringify({ feels: FEELS, stats, styles, fonts: out }));
console.log(`${Object.keys(out).length} families, ${styles.length} styles.`);
