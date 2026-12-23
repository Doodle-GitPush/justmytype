import { cn } from '@/lib/utils';
import { useRef, useState, useEffect } from 'react';
import { gsap, useGSAP, EASE, DUR, prefersReducedMotion } from '@/lib/gsap';
import { SAMPLE } from '../data/content';
import { typeStyle } from '../lib/typeStyles';
import FocusPreview from './previews/FocusPreview';
import ArticlePreview from './previews/ArticlePreview';
import HeroPreview from './previews/HeroPreview';
import SpecimenPreview from './previews/SpecimenPreview';
import ComparePreview from './previews/ComparePreview';
import LayoutsPreview from './previews/LayoutsPreview';
import GlyphsPreview from './previews/GlyphsPreview';

const VIEWS = {
  focus: FocusPreview,
  article: ArticlePreview,
  hero: HeroPreview,
  specimen: SpecimenPreview,
  compare: ComparePreview,
  layouts: LayoutsPreview,
  glyphs: GlyphsPreview,
};

export default function PreviewArea({
  activeTab,
  primaryFont,
  pControls,
  secondaryFont,
  sControls,
  sampleText,
  setSampleText,
  leadText, setLeadText,
  bodyLineHeight,
  revealKey,
  pageRevealKey,
  primaryLocked, setPrimaryLocked,
  secondaryLocked, setSecondaryLocked,
  editTarget, onEditTarget, lifted, room,
}) {
  const stage = useRef(null);
  const reduced = prefersReducedMotion();
  // The tab currently painted — lags `activeTab` by one exit animation.
  // With reduced motion there is no exit tween, so it tracks `activeTab` directly.
  const [pendingTab, setPendingTab] = useState(activeTab);
  const shownTab = reduced ? activeTab : pendingTab;

  const pStyle = typeStyle(primaryFont, pControls);
  const sStyle = typeStyle(secondaryFont, sControls, bodyLineHeight);
  const text = sampleText || SAMPLE.title;

  // Animate the outgoing view out, then swap. Replaces AnimatePresence mode="wait".
  useEffect(() => {
    if (reduced || activeTab === pendingTab) return;
    const el = stage.current;
    if (!el) return;

    const tween = gsap.to(el, {
      opacity: 0,
      y: -12,
      scale: 0.985,
      duration: DUR.fast,
      ease: EASE.in,
      onComplete: () => setPendingTab(activeTab),
    });
    return () => tween.kill();
  }, [activeTab, pendingTab, reduced]);

  // Animate the incoming view in.
  useGSAP(
    () => {
      const el = stage.current;
      if (!el) return;
      if (prefersReducedMotion()) {
        gsap.set(el, { opacity: 1, y: 0, scale: 1 });
        return;
      }
      gsap.fromTo(
        el,
        { opacity: 0, y: 14, scale: 0.99 },
        { opacity: 1, y: 0, scale: 1, duration: DUR.base, ease: EASE.out, clearProps: 'transform' }
      );
    },
    { dependencies: [shownTab] }
  );

  const View = VIEWS[shownTab] ?? ArticlePreview;

  return (
    <main
      id="jmt-preview-area"
      className={`flex-1 h-auto lg:h-full overflow-visible lg:overflow-hidden flex flex-col p-3 px-4 pb-28 lg:pb-7 relative ${
        // Page-like views start below the logo and toolbar and stay clear of
        // the view rail; Focus hangs from the middle anyway.
        shownTab === 'focus' ? 'lg:px-6'
          // With a panel on the left, a page moves over whole rather than hide behind it.
          : cn('lg:pt-[68px] lg:px-[96px] motion-safe:transition-[padding] duration-500 ease-[cubic-bezier(0.65,0,0.35,1)]', room === 'left' && 'xl:pl-[434px] xl:pr-6')
      }`}
    >
      <div className="flex-1 flex flex-col overflow-visible lg:overflow-y-auto scrollbar-hide relative min-h-0 pt-2">
        <div ref={stage} className="flex-1 flex flex-col">
          <View
            pStyle={pStyle}
            sStyle={sStyle}
            pControls={pControls}
            sControls={sControls}
            primaryFont={primaryFont}
            secondaryFont={secondaryFont}
            text={text}
            revealKey={shownTab === 'focus' ? revealKey : pageRevealKey}
            bodyLineHeight={bodyLineHeight}
            onTextChange={setSampleText}
            lead={leadText || SAMPLE.lead}
            onLeadChange={setLeadText}
            primaryLocked={primaryLocked} setPrimaryLocked={setPrimaryLocked}
            secondaryLocked={secondaryLocked} setSecondaryLocked={setSecondaryLocked}
            editTarget={editTarget} onEditTarget={onEditTarget}
            lifted={lifted}
            room={room}
          />
        </div>
      </div>
    </main>
  );
}
