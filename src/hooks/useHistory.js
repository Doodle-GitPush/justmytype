import { useCallback, useState } from 'react';

const DEPTH = 80;
const PAUSE = 700; // ms; changes closer together than this are one step

/**
 * State with undo and redo. `change(next, key)` takes a value or an updater;
 * a run of changes with the same key (one slider's drag) is a single step.
 */
export default function useHistory(initial) {
  const [log, setLog] = useState(() => ({ past: [], now: typeof initial === 'function' ? initial() : initial, future: [], key: null, at: 0 }));
  const change = useCallback((next, key = null) => {
    const at = Date.now();
    setLog((l) => {
      const now = typeof next === 'function' ? next(l.now) : next;
      if (now === l.now) return l;
      const same = key && key === l.key && at - l.at < PAUSE;
      return { past: same ? l.past : [...l.past.slice(-DEPTH), l.now], now, future: [], key, at };
    });
  }, []);
  const undo = useCallback(() => setLog((l) => (l.past.length ? { past: l.past.slice(0, -1), now: l.past.at(-1), future: [l.now, ...l.future], key: null, at: 0 } : l)), []);
  const redo = useCallback(() => setLog((l) => (l.future.length ? { past: [...l.past, l.now], now: l.future[0], future: l.future.slice(1), key: null, at: 0 } : l)), []);
  return { value: log.now, change, undo, redo, canUndo: log.past.length > 0, canRedo: log.future.length > 0 };
}
