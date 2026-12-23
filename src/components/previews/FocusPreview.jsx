import { useLayoutEffect, useRef, useState } from 'react';
import { AlignLeft, AlignCenter, AlignRight, Lock, Unlock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { gsap, useGSAP, EASE, DUR, prefersReducedMotion } from '@/lib/gsap';
import { SAMPLE } from '../../data/content';
import { stack, fxStyle, textStyle } from '../../lib/typeStyles';
import { captureLines, endGlide, glideBoxesFrom, glideFrom, MAKE_ROOM, ROOM } from '../../lib/glideLines';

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

// Hovering a line tints it, and the one being edited keeps the tint. The
// spread shadow pads the tint out without taking any room in the layout.
const EDITABLE = 'rounded-md transition-[background-color,box-shadow] duration-150 hover:bg-foreground/[0.04] hover:shadow-[0_0_0_8px_hsl(var(--foreground)/0.04)]';
const EDITING = 'bg-foreground/[0.04] shadow-[0_0_0_8px_hsl(var(--foreground)/0.04)]';

/**
 * Typing straight into a line. Its DOM text is the truth while it has
 * focus; cleared and left, it goes back to the sample.
 */
const editInPlace = (onChange, sample) => ({
  onInput: (e) => onChange?.(e.currentTarget.textContent),
  onBlur: (e) => {
    if (e.currentTarget.textContent.trim()) return;
    e.currentTarget.textContent = sample;
    onChange?.(sample);
  },
  // Words only — not the fonts and colours of wherever they came from.
  onPaste: (e) => {
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s+/g, ' ').trim());
  },
  onKeyDown: (e) => {
    if (e.key === 'Escape') { e.currentTarget.blur(); return; }
    // Enter finishes, like everywhere else; Shift+Enter is a new line — a
    // plain break, not a nested <div>, so textContent (and sizeFor's
    // length check) reads as one plain string.
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) document.execCommand('insertLineBreak');
      else e.currentTarget.blur();
    }
  },
});

const ALIGN_KEY = 'jmt:focus-align';
const ALIGNS = [
  { id: 'left', label: 'Align left', Icon: AlignLeft },
  { id: 'center', label: 'Align centre', Icon: AlignCenter },
  { id: 'right', label: 'Align right', Icon: AlignRight },
];
const readAlign = () => {
  try { return localStorage.getItem(ALIGN_KEY) || 'center'; } catch { return 'center'; }
};

/**
 * "Heading Inter" — and, pressed, a lock that keeps that font when New
 * Pair rolls. The lock shows on hover and stays while it's on (touch, with
 * no hover, always gets a faint one). It hangs outside the label, on the
 * side away from the centre, so appearing never shifts the text.
 */
function PairLabel({ role, font, locked, onToggle, side }) {
  const Icon = locked ? Lock : Unlock;
  return (
    <button
      type="button"
      onClick={(e) => {
        onToggle();
        // After a mouse press let go of focus, so Space is New Pair again.
        if (e.detail > 0) e.currentTarget.blur();
      }}
      aria-pressed={locked}
      aria-label={`${locked ? 'Unlock' : 'Lock'} ${role.toLowerCase()} font, ${font}`}
      title={locked ? 'Locked — New Pair keeps it. Click to unlock' : 'Lock — New Pair will keep this font'}
      className={cn('group/label relative min-w-0 max-w-full py-2 -my-2 cursor-pointer', side === 'left' ? 'justify-self-end' : 'justify-self-start')}
    >
      <span className="block truncate">
        <span className="text-muted-foreground/70">{role}</span>
        <span className={cn('ml-1.5 transition-colors group-hover/label:text-foreground', locked ? 'text-foreground' : 'text-foreground/60')}>{font}</span>
      </span>
      {/* The padding here bridges label and icon, so moving onto the icon keeps the hover. */}
      <span
        className={cn(
          'absolute top-1/2 -translate-y-1/2 py-2 transition-opacity duration-150 text-foreground',
          side === 'left' ? 'right-full pr-1.5' : 'left-full pl-1.5',
          locked ? 'opacity-100' : 'opacity-0 group-hover/label:opacity-100 group-focus-visible/label:opacity-100 pointer-coarse:opacity-40'
        )}
      >
        <Icon size={12} strokeWidth={2} />
      </span>
    </button>
  );
}

export default function FocusPreview({ primaryFont, secondaryFont, pControls, sControls, text, revealKey, bodyLineHeight, onTextChange, primaryLocked, setPrimaryLocked, secondaryLocked, setSecondaryLocked, editTarget, onEditTarget, lifted, room, lead, onLeadChange }) {
  const wordRef = useRef(null);
  const subRef = useRef(null);
  const [align, setAlignState] = useState(readAlign);
  const setAlign = (a) => {
    setAlignState(a);
    try { localStorage.setItem(ALIGN_KEY, a); } catch { /* a per-viewer nicety */ }
  };
  // The lines' places just before an alignment change, for them to glide from.
  const glideRef = useRef(null);
  const labelsRef = useRef(null);
  const chooseAlign = (a) => {
    if (a === align) return;
    if (!prefersReducedMotion()) {
      glideRef.current = {
        labels: [...labelsRef.current.children].map((el) => el.getBoundingClientRect().left),
        lines: [wordRef.current, subRef.current].filter(Boolean).map((el) => [el, captureLines(el)]),
      };
    }
    setAlign(a);
  };
  useLayoutEffect(() => {
    const from = glideRef.current;
    if (!from) return;
    glideRef.current = null;
    glideBoxesFrom([...labelsRef.current.children], from.labels);
    from.lines.forEach(([el, before]) => glideFrom(el, before));
  }, [align]);
  useLayoutEffect(() => {
    const els = [wordRef.current, subRef.current];
    return () => els.forEach((el) => el && endGlide(el));
  }, []);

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
        // Each line owns its own DOM text while it's being typed into
        // directly — writing it back from state mid-edit would reset the
        // cursor to the start on every keystroke. Only push external
        // changes (dock edits, Generate Pair, initial mount) into it.
        if (wordRef.current && document.activeElement !== wordRef.current) {
          wordRef.current.textContent = text;
        }
        if (subRef.current && document.activeElement !== subRef.current) {
          subRef.current.textContent = lead;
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

      // Only the line whose font is changing leaves and returns; a locked one
      // (or one that rolled the same font) stays exactly as it is.
      const changing = [
        (primaryFont !== shown.primaryFont || pControls.weight !== shown.pWeight) && wordRef.current,
        (secondaryFont !== shown.secondaryFont || sControls.weight !== shown.sWeight) && subRef.current,
      ].filter(Boolean);
      if (!changing.length) { sync(); return; }

      gsap.to(changing, {
        opacity: 0,
        filter: 'blur(20px)',
        duration: DUR.fast,
        ease: EASE.in,
        overwrite: 'auto',
        onComplete: () => {
          sync();
          gsap.fromTo(
            changing,
            { opacity: 0, filter: 'blur(20px)' },
            { opacity: 1, filter: 'blur(0px)', duration: DUR.base, ease: EASE.out, stagger: 0.06, overwrite: 'auto' }
          );
        },
      });
    },
    { dependencies: [text, lead, primaryFont, secondaryFont, pControls.weight, sControls.weight, revealKey] }
  );

  return (
    <div
      className={cn(
        'flex-1 flex flex-col items-center justify-start px-4 sm:px-8 min-h-0 motion-safe:transition-[padding] duration-500 ease-[cubic-bezier(0.65,0,0.35,1)]',
        // Lift the type clear of the Filters panel, and on phones of the
        // editor, which is a bottom sheet there.
        lifted ? 'pt-6 lg:pt-[52px]' : room ? 'pt-6 lg:pt-[max(40px,calc(50vh-200px))]' : 'pt-[max(40px,calc(50vh-200px))]'
      )}
    >
      {/* The block hangs from a fixed point near the middle of the page,
          so the labels on top never move: a longer headline or a new pair
          grows the type downward instead of pushing them up. */}
      <div className={cn('w-full max-w-[640px] flex flex-col', items, ROOM, MAKE_ROOM[room], room === 'left' && 'lg:max-xl:max-w-[560px]')} style={{ textAlign: align }}>
        {/* Which face is which, lined up with the type: against its left or
            right edge, or as two halves meeting at the centre line. */}
        <div
          ref={labelsRef}
          className={cn(
            'w-full grid gap-4 sm:gap-12 mb-7 sm:mb-9 text-[12px] sm:text-[12.5px] whitespace-nowrap',
            align === 'center' ? 'grid-cols-2' : 'grid-cols-[minmax(0,auto)_minmax(0,auto)]',
            align === 'left' && 'justify-start',
            align === 'right' && 'justify-end'
          )}
        >
          <PairLabel role="Heading" side="left" font={shown.primaryFont} locked={primaryLocked} onToggle={() => setPrimaryLocked((v) => !v)} />
          <PairLabel role="Subtext" side="right" font={shown.secondaryFont} locked={secondaryLocked} onToggle={() => setSecondaryLocked((v) => !v)} />
        </div>

        <div
          ref={wordRef}
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          role="textbox"
          aria-label="Preview text"
          title="Click to edit — or just start typing"
          data-ambient-edit
          data-type-target
          onClick={() => onEditTarget?.('heading')}
          {...editInPlace(onTextChange, SAMPLE.title)}
          className={cn('w-full tracking-tight text-foreground [text-wrap:balance] hyphens-none outline-none cursor-text caret-foreground', EDITABLE, editTarget === 'heading' && EDITING)}
          style={{
            fontFamily: stack(shown.primaryFont),
            fontWeight: shown.pWeight,
            fontSize: sizeFor(shown.text.length, pControls.size),
            lineHeight: pControls.lh,
            letterSpacing: `${pControls.ls}em`,
            ...fxStyle(shown.primaryFont, pControls),
            ...textStyle(pControls),
          }}
        />

        <div
          ref={subRef}
          data-type-target
          onClick={() => onEditTarget?.('subtext')}
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          role="textbox"
          aria-label="Preview subtext"
          title="Click to edit"
          {...editInPlace(onLeadChange, SAMPLE.lead)}
          className={cn('w-full mt-6 sm:mt-7 text-foreground [text-wrap:balance] outline-none cursor-text caret-foreground', EDITABLE, editTarget === 'subtext' && EDITING)}
          style={{
            fontFamily: stack(shown.secondaryFont),
            fontWeight: shown.sWeight,
            fontSize: `${sControls.size}px`,
            lineHeight: bodyLineHeight,
            letterSpacing: `${sControls.ls}em`,
            ...fxStyle(shown.secondaryFont, sControls),
            ...textStyle(sControls),
          }}
        />

        <div role="radiogroup" aria-label="Text alignment" className="relative self-center mt-8 sm:mt-10 flex items-center gap-1 p-1 rounded-full bg-card border border-border">
          {/* The marker travels with the text: one 44px button plus the 4px gap per step. */}
          <span
            aria-hidden="true"
            className="absolute left-1 top-1 w-11 h-8 rounded-full bg-foreground motion-safe:transition-transform duration-500 ease-[cubic-bezier(0.65,0,0.35,1)]"
            style={{ transform: `translateX(${Math.max(0, ALIGNS.findIndex((a) => a.id === align)) * 48}px)` }}
          />
          {ALIGNS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={align === id}
              aria-label={label}
              onClick={() => chooseAlign(id)}
              className={cn(
                'relative w-11 h-8 rounded-full flex items-center justify-center transition-colors duration-300',
                align === id ? 'text-background' : 'text-foreground hover:bg-muted'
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
