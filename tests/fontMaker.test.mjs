import test from 'node:test';
import assert from 'node:assert/strict';
import { baseOf, CHARS, DEFAULTS, drawLetter, STARTS, surprise } from '../src/lib/fontMaker.mjs';
const plain = { all: {}, parts: [], letters: {} };
const same = (a, b) => assert.deepEqual(a, b);
const sound = (design, name) => CHARS.forEach((ch) => {
  const g = drawLetter(design, ch);
  assert.ok(g.contours.length, `${name} ${ch} is empty`);
  assert.ok(g.advance > 0, `${name} ${ch} has no width`);
  g.contours.flat().forEach((c) => c.slice(1).forEach((n) => assert.ok(Number.isFinite(n) && Math.abs(n) < 4000, `${name} ${ch} went astray`)));
});
test('every letter draws in every starting style', () => STARTS.forEach((s) => sound({ ...plain, all: s.set }, s.id)));
test('and at the ends of every slider', () => {
  const ends = { weight: [12, 220], width: [55, 160], xHeight: [380, 620], contrast: [-100, 85], slant: [-12, 20], spacing: [0, 160], curves: [0, 100], tension: [20, 95], serif: [0, 70] };
  for (const [key, values] of Object.entries(ends)) for (const v of values) for (const cut of ['flat', 'round', 'angled']) for (const form of ['classic', 'modular']) sound({ ...plain, all: { [key]: v, ends: cut, form } }, `${key} ${v} ${cut} ${form}`);
});
test('surprises stay sound', () => { for (let i = 0; i < 60; i += 1) { const all = surprise(); sound({ ...plain, all }, JSON.stringify(all)); } });
test('a letter can differ without changing the rest, and its accents follow it', () => {
  const design = { ...plain, letters: { n: { set: { weight: 200 }, parts: [] } } };
  same(drawLetter(design, 'o'), drawLetter(plain, 'o'));
  assert.notDeepEqual(drawLetter(design, 'n'), drawLetter(plain, 'n'));
  assert.notDeepEqual(drawLetter(design, 'ñ'), drawLetter(plain, 'ñ'));
  assert.equal(baseOf('ñ'), 'n');
});
test('parts do not disturb the spacing', () => {
  const part = { id: 'a', type: 'dot', x: 1.6, y: 300, size: 200, turn: 0 };
  assert.equal(drawLetter({ ...plain, parts: [part] }, 'e').advance, drawLetter(plain, 'e').advance);
  assert.equal(DEFAULTS.weight, 96);
});
