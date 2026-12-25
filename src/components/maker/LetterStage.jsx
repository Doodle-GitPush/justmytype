import { useMemo, useRef, useState } from 'react';
import useElementSize from '../../hooks/useElementSize';
import { ASC, CAP, DESC, drawLetter, partsFor, settingsFor, toPath } from '../../lib/fontMaker.mjs';
import { cn } from '@/lib/utils';

const ORANGE = '#ff5316';
const TOP = 985, BOTTOM = -285; // what the stage shows, in font units
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Something to take hold of on the letter. `along` turns a drag, in font units, into a new value. */
function Handle({ x, y, k, label, value, min, max, step = 1, along, onChange, cursor, tip = 'top' }) {
  const [held, setHeld] = useState(false);
  const from = useRef(null);
  const set = (v) => onChange(Math.round(clamp(v, min, max)));
  const width = label.length * 7.2 + 52;
  const dx = tip === 'right' ? 18 : tip === 'left' ? -width - 18 : -width / 2, dy = tip === 'top' ? -44 : tip === 'bottom' ? 18 : -13;
  return (
    <g
      transform={`translate(${x} ${y}) scale(${1 / k})`}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      style={{ cursor }}
      className="group outline-none touch-none"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = { x: e.clientX, y: e.clientY, value };
        setHeld(true);
      }}
      onPointerMove={(e) => {
        const f = from.current;
        if (f) set(f.value + along((e.clientX - f.x) / k, (f.y - e.clientY) / k));
      }}
      onPointerUp={(e) => { from.current = null; setHeld(false); e.currentTarget.blur(); }}
      onPointerCancel={() => { from.current = null; setHeld(false); }}
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
        if (!by) return;
        e.preventDefault();
        e.stopPropagation();
        set(value + by * step * (e.shiftKey ? 10 : 1));
      }}
    >
      <circle r="18" fill="transparent" />
      <circle r="7" fill={ORANGE} stroke="hsl(var(--card))" strokeWidth="2.5" className={cn('transition-[r] duration-150 group-hover:[r:9px] group-focus-visible:[r:9px]', held && '[r:9px]')} />
      <g transform={`translate(${dx} ${dy})`} className={cn('pointer-events-none transition-opacity duration-150', held ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100')}>
        <rect width={width} height="26" rx="13" className="fill-foreground" />
        <text x="12" y="17" className="fill-background text-[12px] font-medium">{label}</text>
        <text x={width - 12} y="17" textAnchor="end" className="fill-background text-[12px] font-medium tabular-nums opacity-70">{Math.round(value)}</text>
      </g>
    </g>
  );
}

/**
 * The letter being worked on, big, between its lines. Its handles change
 * whatever's in scope (the alphabet, or only this letter); parts that have
 * been added can be picked up and moved.
 */
export default function LetterStage({ design, char, onSet, picked, onPick, onMovePart }) {
  const boxRef = useRef(null);
  const { w, h } = useElementSize(boxRef);
  const grab = useRef(null);

  const g = useMemo(() => drawLetter(design, char), [design, char]);
  const p = settingsFor(design, char);
  const parts = partsFor(design, char);
  // How far one point of Width moves the letter's edge, so it stays under the pointer.
  const give = useMemo(() => {
    const at = (width) => drawLetter({ ...design, letters: {}, all: { ...p, width } }, char).advance;
    return (at(p.width + 10) - at(p.width)) / 20;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design, char]);

  const k = Math.max(0.05, Math.min(h / (TOP - BOTTOM), w / (g.advance + 340)));
  const vw = w / k, vh = h / k;
  const left = (vw - g.advance) / 2, base = (vh - (TOP - BOTTOM)) / 2 + TOP;
  const lower = /\p{Ll}/u.test(char);
  const top = lower ? p.xHeight : CAP;
  const lines = [[lower && /[bdfhkl]/.test(char) ? ASC : CAP, 'Capitals'], [p.xHeight, 'x-height'], [0, 'Baseline'], [DESC, 'Tails']];
  const tuck = 24 + p.curves * 1.15;
  const lsb = g.origin ?? 0;

  return (
    <div ref={boxRef} className="absolute inset-0 overflow-hidden" onPointerDown={() => onPick(null)}>
      {w > 0 && (
        <svg width={w} height={h} viewBox={`0 0 ${vw} ${vh}`} role="group" aria-label={`The letter ${char}`} className="block text-foreground select-none">
          {lines.map(([y, name]) => (
            <g key={name} className="text-foreground">
              <line x1="0" x2={vw} y1={base - y} y2={base - y} stroke="currentColor" strokeOpacity={y === 0 ? 0.28 : 0.13} strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <text transform={`translate(${16 / k} ${base - y - 7 / k}) scale(${1 / k})`} className="fill-muted-foreground text-[11px]">{name}</text>
            </g>
          ))}
          <path d={toPath(g.contours, left, base)} fill="currentColor" />
          {g.parts.map((outline, i) => {
            const part = parts[i];
            return (
              <path
                key={part.id}
                d={toPath(outline, left, base)}
                fill={picked === part.id ? ORANGE : 'currentColor'}
                stroke={picked === part.id ? ORANGE : 'transparent'}
                strokeWidth={14 / k}
                strokeOpacity="0.25"
                strokeLinejoin="round"
                className="cursor-grab active:cursor-grabbing touch-none"
                aria-label={`${part.type}, drag to move`}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onPick(part.id);
                  grab.current = { x: e.clientX, y: e.clientY, part };
                }}
                onPointerMove={(e) => {
                  const f = grab.current;
                  if (!f) return;
                  onMovePart(f.part.id, {
                    x: clamp(f.part.x + (e.clientX - f.x) / k / Math.max(60, g.width), -0.8, 1.8),
                    y: Math.round(clamp(f.part.y + (f.y - e.clientY) / k, DESC, 940)),
                  });
                }}
                onPointerUp={() => { grab.current = null; }}
                onPointerCancel={() => { grab.current = null; }}
              />
            );
          })}
          <Handle x={left - 58} y={base - p.xHeight} k={k} label="x-height" value={p.xHeight} min={380} max={620} along={(_, dy) => dy} onChange={(v) => onSet('xHeight', v)} cursor="ns-resize" tip="left" />
          <Handle x={left + Math.max(0, lsb) + p.weight} y={base + 62} k={k} label="Weight" value={p.weight} min={12} max={220} along={(dx) => dx} onChange={(v) => onSet('weight', v)} cursor="ew-resize" tip="bottom" />
          {give > 0.4 && <Handle x={left + g.advance + 46} y={base - top / 2} k={k} label="Width" value={p.width} min={55} max={160} along={(dx) => dx / give} onChange={(v) => onSet('width', v)} cursor="ew-resize" tip="top" />}
          <Handle x={left + g.advance + 40 - tuck * 0.55} y={base - top - 78 + tuck * 0.55} k={k} label="Curves" value={p.curves} min={0} max={100} along={(dx, dy) => (-dx - dy) / 1.27} onChange={(v) => onSet('curves', v)} cursor="nesw-resize" tip="top" />
        </svg>
      )}
    </div>
  );
}
