let pending;

/**
 * How each font feels (public/font-character.json), fetched the first time
 * a brief is opened. Resolves to null if it can't be had: the matcher then
 * works from broad categories.
 */
export default function fontCharacter() {
  pending ??= fetch('/font-character.json')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .catch(() => { pending = undefined; return null; });
  return pending;
}
