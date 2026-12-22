import { useRef, useState } from 'react';
import { AlignLeft, AlignCenter, AlignRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { gsap, useGSAP, EASE, DUR, prefersReducedMotion } from '@/lib/gsap';
import { SAMPLE } from '../../data/content';
import { stack, fxStyle } from '../../lib/typeStyles';

// Primary's default Size control value — the scale below is relative to
// this, so leaving the slider untouched reproduces the old fixed clamps.
const DEFAULT_SIZE = 24;

/**
 * Big centered display type still has to answer to text length first — a
 * pasted paragraph and a single word can't share one clamp — but the Size
 * control needs a real, visible effect too. It scales all three numbers
 * in the clamp proportionally, so dragging it up or down moves the whole
 * length-aware curve instead of being silently ignored.
 */
const sizeFor = (len, size) => {
  const scale = size / DEFAULT_SIZE;
  if (len > 70) return `clamp(${18 * scale}px,${2.7 * scale}vw,${30 * scale}px)`;
  if (len > 40) return `clamp(${21 * scale}px,${3.2 * scale}vw,${38 * scale}px)`;
  if (len > 20) return `clamp(${26 * scale}px,${4.6 * scale}vw,${60 * scale}px)`;
  return `clamp(${38 * scale}px,${7.6 * scale}vw,${118 * scale}px)`;
};

const ALIGN_KEY = 'jmt:focus-align';
const ALIGNS = [
  { id: 'left', label: 'Align left', Icon: AlignLeft },
  { id: 'center', label: 'Align centre', Icon: AlignCenter },
  { id: 'right', label: 'Align right', Icon: AlignRight },
];
const readAlign = () => {
  try { return localStorage.getItem(ALIGN_KEY) || 'center'; } catch { return 'center'; }
};

export default function FocusPreview({ primaryFont, secondaryFont, pControls, sControls, text, revealKey, bodyLineHeight, onTextChange }) {
  const wordRef = useRef(null);
  const subRef = useRef(null);
  const [align, setAlignState] = useState(readAlign);
  const setAlign = (a) => {
    setAlignState(a);
    try { localStorage.setItem(ALIGN_KEY, a); } catch { /* a per-viewer nicety */ }
  };
  const items = align === 'left' ? 'items-start' : align === 'right' ? 'items-end' : 'items-center';

  // What's actually painted right now — lags the incoming props until a
  // blur-out has something real to fade away from before swapping in.
  const [shown, setShown] = useState({
    text, primaryFont, secondaryFont,
    pWeight: pControls.weight, sWeight: sControls.weight,
  });
  const firstRun = useRef(true);
  const prevRevealKey = useRef(revealKey);

  useGSAP(
    () => {
      const els = [wordRef.current, subRef.current].filter(Boolean);
      if (!els.length) return;

      const sync = () => {
        setShown({
          text, primaryFont, secondaryFont,
          pWeight: pControls.weight, sWeight: sControls.weight,
        });
        // The headline owns its own DOM text while it's being typed into
        // directly — writing it back from state mid-edit would reset the
        // cursor to the start on every keystroke. Only push external
        // changes (dock edits, Generate Pair, initial mount) into it.
        if (wordRef.current && document.activeElement !== wordRef.current) {
          wordRef.current.textContent = text;
        }
      };

      // First paint: blur straight in, nothing to blur out from.
      if (firstRun.current) {
        firstRun.current = false;
        prevRevealKey.current = revealKey;
        sync();
        if (prefersReducedMotion()) { gsap.set(els, { opacity: 1, filter: 'blur(0px)' }); return; }
        gsap.fromTo(
          els,
          { opacity: 0, filter: 'blur(20px)' },
          { opacity: 1, filter: 'blur(0px)', duration: DUR.slow, ease: EASE.out, stagger: 0.08 }
        );
        return;
      }

      // Only a real pairing change (Generate Pair) gets the blur transition.
      // Typing, a manual font pick, or a weight tweak should land instantly —
      // re-blurring on every keystroke would fight the person mid-type.
      const isRegenerate = revealKey !== prevRevealKey.current;
      prevRevealKey.current = revealKey;

      if (!isRegenerate || prefersReducedMotion()) {
        sync();
        if (prefersReducedMotion()) gsap.set(els, { opacity: 1, filter: 'blur(0px)' });
        return;
      }

      gsap.to(els, {
        opacity: 0,
        filter: 'blur(20px)',
        duration: DUR.fast,
        ease: EASE.in,
        overwrite: 'auto',
        onComplete: () => {
          sync();
          gsap.fromTo(
            els,
            { opacity: 0, filter: 'blur(20px)' },
            { opacity: 1, filter: 'blur(0px)', duration: DUR.base, ease: EASE.out, stagger: 0.06, overwrite: 'auto' }
          );
        },
      });
    },
    { dependencies: [text, primaryFont, secondaryFont, pControls.weight, sControls.weight, revealKey] }
  );

  return (
    <div className="relative flex-1 flex flex-col items-center justify-center px-4 sm:px-8 pt-24 sm:pt-[calc(14vh+48px)] min-h-0">
      {/* Which face is which — pinned to the page, not to the type, so a
          longer headline, a new pair or a change of alignment never moves
          them. Each label starts at a fixed point either side of the
          centre; a long font name runs on to the right and truncates
          rather than shifting anything. */}
      <div className="absolute inset-x-0 top-8 sm:top-[14vh] flex justify-center px-4 text-[12px] sm:text-[12.5px] whitespace-nowrap pointer-events-none">
        <div className="grid grid-cols-2 gap-6 sm:gap-10 w-full max-w-[440px]">
          <span className="min-w-0 truncate"><span className="text-muted-foreground/70">Heading</span><span className="ml-1.5 text-foreground/60">{shown.primaryFont}</span></span>
          <span className="min-w-0 truncate"><span className="text-muted-foreground/70">Subtext</span><span className="ml-1.5 text-foreground/60">{shown.secondaryFont}</span></span>
        </div>
      </div>

      {/* One column, as wide as the headline needs; alignment moves the
          type within it, so the pill stays put. */}
      <div className={cn('w-full max-w-[640px] flex flex-col', items)} style={{ textAlign: align }}>
        <div
          ref={wordRef}
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          role="textbox"
          aria-label="Preview text"
          title="Click to edit"
          onInput={(e) => onTextChange?.(e.currentTarget.textContent)}
          onKeyDown={(e) => {
            // Plain line break, not a nested <div> — keeps textContent (and
            // sizeFor's length check) reading the same plain string the dock
            // textarea would produce for the same input.
            if (e.key === 'Enter') {
              e.preventDefault();
              document.execCommand('insertLineBreak');
            }
          }}
          className="w-full tracking-tight text-foreground [text-wrap:balance] hyphens-none outline-none cursor-text rounded-lg"
          style={{
            fontFamily: stack(shown.primaryFont),
            fontWeight: shown.pWeight,
            fontSize: sizeFor(shown.text.length, pControls.size),
            lineHeight: pControls.lh,
            letterSpacing: `${pControls.ls}em`,
            ...fxStyle(shown.primaryFont, pControls),
          }}
        />

        <div
          ref={subRef}
          className="w-full mt-5 sm:mt-6 text-foreground [text-wrap:balance]"
          style={{
            fontFamily: stack(shown.secondaryFont),
            fontWeight: shown.sWeight,
            fontSize: `${sControls.size * 0.94}px`,
            lineHeight: bodyLineHeight,
            letterSpacing: `${sControls.ls}em`,
            ...fxStyle(shown.secondaryFont, sControls),
          }}
        >
          {SAMPLE.lead}
        </div>

        <div role="radiogroup" aria-label="Text alignment" className="self-center mt-8 sm:mt-10 flex items-center gap-1 p-1 rounded-full bg-card border border-border">
          {ALIGNS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={align === id}
              aria-label={label}
              onClick={() => setAlign(id)}
              className={cn(
                'w-11 h-8 rounded-full flex items-center justify-center transition-colors',
                align === id ? 'bg-foreground text-background' : 'text-foreground hover:bg-muted'
              )}
            >
              <Icon size={15} strokeWidth={1.75} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
