import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { recommendPairs, agentHandoff, resolveBrief } from '../src/lib/recommendations.mjs';
const data = JSON.parse(await readFile(new URL('../public/font-metadata.json', import.meta.url)));
const meta = name => data.find(f => f.family === name);
test('deterministic, diverse recommendations use real body weights', () => {
  const options = { brief: 'An elegant luxury fashion website' };
  const pairs = recommendPairs(data, options);
  assert.equal(pairs.length, 3);
  assert.deepEqual(pairs, recommendPairs(data, options));
  assert.equal(new Set(pairs.map(p => p.heading)).size, 3);
  for (const p of pairs) {
    assert.notEqual(p.heading, p.body);
    assert.equal(p.requirements.mood, 'luxury');
    assert.ok(meta(p.body).weights.includes(400));
    assert.ok(meta(p.heading).weights.includes(p.headingWeight));
    assert.equal(meta(p.heading).category, 'Serif');
  }
});
test('a project requirement changes the ranked shortlist', () => {
  assert.notDeepEqual(recommendPairs(data, { project: 'product' }), recommendPairs(data, { project: 'editorial' }));
});
test('both faces cover the requested subset', () => {
  const pairs = recommendPairs(data, { language: 'devanagari' });
  assert.ok(pairs.length > 0);
  pairs.forEach(p => [p.heading, p.body].forEach(f => assert.ok(meta(f).subsets.includes('devanagari'))));
});
test('explicit moods override brief inference', () => {
  recommendPairs(data, { brief: 'luxury fashion', mood: 'tech' }).forEach(p => assert.equal(p.requirements.mood, 'tech'));
});
test('locks, filters, and unsatisfiable constraints never silently fall back', () => {
  recommendPairs(data, { lockedHeading: 'Inter' }).forEach(p => assert.equal(p.heading, 'Inter'));
  recommendPairs(data, { lockedBody: 'Lora' }).forEach(p => assert.equal(p.body, 'Lora'));
  assert.deepEqual(recommendPairs(data, { pool: [] }), []);
  assert.deepEqual(recommendPairs(data, { pool: ['Inter'] }), []);
  assert.deepEqual(recommendPairs(data, { lockedBody: 'Pacifico' }), []);
  assert.deepEqual(recommendPairs(data, { lockedHeading: 'Inter', language: 'arabic' }), []);
  assert.throws(() => recommendPairs(data, { language: 'unsupported' }));
});
test('handoff includes usable CSS, weights and a versioned contract', () => {
  const payload = agentHandoff(recommendPairs(data)[0]);
  assert.equal(payload.schemaVersion, 1);
  assert.ok(payload.stylesheet.startsWith('https://fonts.googleapis.com/css2?'));
  assert.ok(payload.css.includes(payload.heading));
  assert.ok(payload.css.includes(payload.body));
});
test('CLI produces JSON and returns nonzero for malformed input', () => {
  const script = new URL('../scripts/recommend-fonts.mjs', import.meta.url).pathname;
  const output = JSON.parse(execFileSync(process.execPath, [script, '--project', 'product', '--limit', '2'], { cwd: '/tmp', encoding: 'utf8' }));
  assert.equal(output.pairs.length, 2);
  const invalid = spawnSync(process.execPath, [script, '--project', 'invalid']);
  assert.equal(invalid.status, 1);
  assert.ok(JSON.parse(invalid.stderr).error);
});

const character = JSON.parse(await readFile(new URL('../public/font-character.json', import.meta.url)));
const styled = (family, style) => [...character.fonts[family][3]].some(c => character.styles[c.charCodeAt(0) - 65].startsWith(style));
const headings = (brief, extra) => recommendPairs(data, { brief, character, limit: 6, ...extra }).map(p => p.heading);
test('a brief is read for tones, subjects, styles and refusals', () => {
  assert.deepEqual(resolveBrief({ brief: 'An elegant site for an architecture studio' }).heard, ['elegant', 'architecture']);
  assert.deepEqual(resolveBrief({ brief: 'A bank, but not corporate or too serious' }).heard, ['law and finance']);
  assert.deepEqual(resolveBrief({ brief: 'sans serif' }).heard, ['sans']);
  assert.deepEqual(resolveBrief({ brief: 'the application was appalling' }).heard, []);
});
test('ratings steer the headings', () => {
  assert.ok(headings('Heavy metal gig').some(f => styled(f, 'Theme/Blackletter')));
  assert.ok(headings('1920s art deco bar').some(f => styled(f, 'Theme/Art Deco')));
  assert.ok(headings('Wedding invitations').some(f => styled(f, 'Script/Formal')));
  headings('A law firm').forEach(f => assert.ok(!styled(f, 'Theme/') && !styled(f, 'Script/'), f));
  headings('modern but no serifs').forEach(f => assert.notEqual(meta(f).category, 'Serif'));
});
test('longer shortlists extend shorter ones', () => {
  const brief = 'a warm bakery';
  assert.deepEqual(headings(brief, { limit: 12 }).slice(0, 4), headings(brief, { limit: 4 }));
});
