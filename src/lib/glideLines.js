import { gsap, DUR } from './gsap';

/**
 * Gliding between alignments. `text-align` can't be transitioned, so each
 * painted line is measured where it is, the alignment changes, and the line
 * travels from its old place to its new one.
 *
 * The lines exist only while they move: they stand in for the element's own
 * nodes, which go back the moment the glide ends or someone starts typing.
 */
const running = new WeakMap();

/** Every painted line of `el`: its words, left edge and top. */
const readLines = (el) => {
  const minDrop = (parseFloat(getComputedStyle(el).lineHeight) || 16) * 0.5;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const lines = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    let i = 0;
    for (const ch of node.data) {
      range.setStart(node, i);
      range.setEnd(node, i + ch.length);
      i += ch.length;
      const line = lines[lines.length - 1];
      if (!ch.trim()) { if (line) line.text += ' '; continue; }
      const rect = range.getBoundingClientRect();
      if (line && Math.abs(rect.top - line.top) < minDrop) line.text += ch;
      else lines.push({ text: ch, left: rect.left, top: rect.top });
    }
  }
  return lines.map((l) => ({ ...l, text: l.text.trimEnd() }));
};

/** Put the element's own nodes back, wherever the glide had got to. */
export const endGlide = (el) => {
  const run = running.get(el);
  if (!run) return;
  running.delete(el);
  run.tween.kill();
  el.removeEventListener('focus', run.end);
  // New words may have landed mid-glide; those win.
  if (run.spans[0].parentNode === el) el.replaceChildren(...run.nodes);
};

/** Where the lines are now — mid-glide included, so a change of mind carries on from there. */
export const captureLines = (el) => {
  const lines = readLines(el);
  endGlide(el);
  return lines;
};

/** Call once the new alignment is in the DOM, with what `captureLines` saw. */
export const glideFrom = (el, before) => {
  const after = readLines(el);
  if (!after.length || after.length !== before.length) return;
  const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 0;

  const nodes = [...el.childNodes];
  const spans = after.map((line, i) => {
    const span = document.createElement('span');
    span.textContent = line.text;
    span.style.cssText = 'display:block;white-space:pre;will-change:transform';
    // Keep the gap a blank line leaves.
    const gap = i && lineHeight ? line.top - after[i - 1].top - lineHeight : 0;
    if (gap > 2) span.style.marginTop = `${gap}px`;
    return span;
  });
  el.replaceChildren(...spans);

  const end = () => endGlide(el);
  const tween = gsap.fromTo(
    spans,
    { x: (i) => before[i].left - after[i].left },
    { x: 0, duration: DUR.base, ease: 'power3.inOut', stagger: 0.035, onComplete: end }
  );
  running.set(el, { tween, spans, nodes, end });
  el.addEventListener('focus', end);
};
