import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { Moon, Sun, Check, Copy, Keyboard, Info, Link2, Trophy, Sparkles } from 'lucide-react';
import TypeDock from './components/TypeDock';
import Logo from './components/Logo';
import TypeEditor from './components/TypeEditor';
import ViewRail from './components/ViewRail';
import ProjectBrief, { BriefButton } from './components/ProjectBrief';
import PreviewArea from './components/PreviewArea';
import StudioTeaser from './components/studio/StudioTeaser';
import FontInfoPanel from './components/FontInfoPanel';
import AchievementsPanel from './components/AchievementsPanel';
import Presence from './components/motion/Presence';
import Preloader from './components/Preloader';
import { TABS } from './data/constants';
import { FONTS, fetchAllFonts, loadCustomFont } from './data/fonts';
import { SAMPLE } from './data/content';
import { loadFont, whenFontReady, familyQuery } from './lib/fontLoader';
import { fallbackFor, fxStyle, textStyle, CONTROL_DEFAULTS } from './lib/typeStyles';
import { track, onUnlock } from './lib/achievements';
import { DUR } from './lib/gsap';
import { buildShareUrl, readShareState } from './lib/shareLink';
import { generatePair, headingWeight, bodyWeight } from './lib/pairing';
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { Analytics } from "@vercel/analytics/react";

// Studios and games only load when opened — they're most of the code and
// none of the first paint.
const AnimateStudio = lazy(() => import('./components/AnimateStudio'));
const PosterStudio = lazy(() => import('./components/PosterStudio'));
const FontMaker = lazy(() => import('./components/FontMaker'));
const LabStudio = lazy(() => import('./components/LabStudio'));
const KernGame = lazy(() => import('./components/KernGame'));
const MatchGame = lazy(() => import('./components/MatchGame'));
const StudioHome = lazy(() => import('./components/studio/StudioHome'));

const SHORTCUTS = [
  { keys: ['Space'], label: 'Generate new pair (next candidate in Compare)' },
  { keys: ['A–Z'], label: 'Start typing anywhere to make it your text' },
  { keys: ['⌘V'], label: 'Paste anywhere to use that text' },
  { keys: ['Enter'], label: 'Finish typing (Shift+Enter for a new line)' },
  { keys: ['1'], label: 'Focus preview' },
  { keys: ['2'], label: 'Article preview' },
  { keys: ['3'], label: 'Hero preview' },
  { keys: ['4'], label: 'Specimen preview' },
  { keys: ['5'], label: 'Compare preview' },
  { keys: ['6'], label: 'Realistic layouts' },
  { keys: ['7'], label: 'Glyph explorer' },
  { keys: ['?'], label: 'Show this shortcuts panel' },
  { keys: ['Esc'], label: 'Close any panel' },
];

// A compact icon circle for the desktop toolbar that grows rightward on
// hover (or keyboard focus) to reveal a label, rather than a floating
// tooltip — same idea the old preview-mode pill used,
// but that one animates max-width, which looks snappy rather than smooth:
// the box reaches its actual content width the moment max-width crosses
// it, then sits idle for whatever's left of the transition, so it visibly
// front-loads instead of moving at a constant rate. A grid track animating
// from 0fr to 1fr doesn't have that ceiling — its width tracks the eased
// curve for the whole duration, the same trick TypeDock's Tune drawer
// already uses for its height reveal. The label itself also slides and
// fades in on its own faster beat, so the reveal reads as two things
// happening (the pill growing, the word arriving) rather than one flat
// width change.
const ToolbarIconButton = ({ label, className, icon, ...props }) => (
  <button
    className={cn(
      "group flex items-center h-8 bg-card border border-border rounded-full text-foreground transition-colors duration-200 hover:bg-card active:scale-95",
      className
    )}
    {...props}
  >
    <span className="shrink-0 w-8 h-8 flex items-center justify-center [&>svg]:size-[14px]">{icon}</span>
    <span
      className={cn(
        "grid grid-cols-[0fr] group-hover:grid-cols-[1fr] group-focus-visible:grid-cols-[1fr]",
        "transition-[grid-template-columns] duration-[380ms] ease-[cubic-bezier(0.16,1,0.3,1)]"
      )}
    >
      <span className="overflow-hidden min-w-0">
        <span
          className={cn(
            "block text-[13px] font-medium whitespace-nowrap pl-0.5 pr-3.5",
            "opacity-0 -translate-x-1 transition-[opacity,transform] duration-200 ease-out",
            "group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0"
          )}
        >
          {label}
        </span>
      </span>
    </span>
  </button>
);

export default function App() {
  // Read once per mount — a shared link's pairing/controls become the
  // starting state instead of the hardcoded defaults below, wherever it
  // specifies them. Recomputing on every render is harmless (it's just a
  // query-string parse), and only the state initializers below — which
  // React only ever calls once — actually consume the result.
  const shared = readShareState();

  const [isTuneOpen, setIsTuneOpen] = useState(false);
  // Which line the type editor is open on: 'heading', 'subtext' or null.
  const [editTarget, setEditTarget] = useState(null);
  const [briefOpen, setBriefOpen] = useState(false);
  const [isDark, setIsDark] = useState(() =>
    window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  );
  const [activeTab, setActiveTab] = useState(() => shared?.activeTab ?? 'focus');
  // Studios and games are full takeovers, not overlays — entering one
  // replaces the whole editor shell; Back is its own explicit control.
  // null | 'home' | 'animate' | 'poster' | 'lab' | 'kern' | 'match'
  const [studio, setStudio] = useState(null);
  // Which side of the Studio home is showing, and whether the open studio
  // was reached from there (so Back returns to the gallery, not the editor).
  const [homeSection, setHomeSection] = useState('create');
  const [fromHome, setFromHome] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [unlockToast, setUnlockToast] = useState(null);

  // Celebrate each achievement the moment it unlocks.
  // Unlocks queue up and are celebrated one at a time — and never over the
  // preloader (dark mode unlocks "Night Owl" the instant the app mounts).
  const [unlockQueue, setUnlockQueue] = useState([]);
  useEffect(() => onUnlock((a) => setUnlockQueue((q) => [...q, a])), []);

  // 'create' / 'play' open the Studio home on that side; a studio id opens
  // that studio straight away; 'pair' returns to the editor.
  const openStudio = (id) => {
    if (id === 'achievements') { setShowAchievements(true); return; }
    if (id === 'pair') { setStudio(null); return; }
    if (id === 'create' || id === 'play') {
      setHomeSection(id);
      setStudio('home');
      return;
    }
    setFromHome(studio === 'home');
    setStudio(id);
  };
  const exitStudio = () => setStudio(fromHome ? 'home' : null);

  // Type Match's "Use pair" — straight into the editor with sensible weights.
  const applyPair = (heading, body) => {
    loadFont(heading);
    loadFont(body);
    setPrimaryFont(heading);
    setSecondaryFont(body);
    setPrimaryControls(c => ({ ...c, weight: headingWeight(heading) }));
    setSecondaryControls(c => ({ ...c, weight: bodyWeight(body) }));
    setStudio(null);
    setRevealKey(k => k + 1);
  };
  const [bodyLineHeight, setBodyLineHeight] = useState(() => shared?.bodyLineHeight ?? CONTROL_DEFAULTS.subtext.lh);

  const [primaryFont, setPrimaryFont] = useState(() => shared?.primaryFont ?? 'Plus Jakarta Sans');
  const [primaryLocked, setPrimaryLocked] = useState(false);
  const [primaryControls, setPrimaryControls] = useState(() => shared?.primaryControls ?? CONTROL_DEFAULTS.heading);

  const [secondaryFont, setSecondaryFont] = useState(() => shared?.secondaryFont ?? 'Urbanist');
  const [secondaryLocked, setSecondaryLocked] = useState(false);
  const [secondaryControls, setSecondaryControls] = useState(() => shared?.secondaryControls ?? CONTROL_DEFAULTS.subtext);

  const [sampleText, setSampleText] = useState(() => shared?.sampleText ?? SAMPLE.title);
  const [leadText, setLeadText] = useState(() => shared?.leadText ?? SAMPLE.lead);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [linkCopyError, setLinkCopyError] = useState(false);
  const [filteredFonts, setFilteredFonts] = useState(FONTS);
  // The filters that show in the type as well as choosing it.
  const [filterStyle, setFilterStyle] = useState({ weights: [], italic: false });

  const [infoFont, setInfoFont] = useState(null);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const [infoMenuOpen, setInfoMenuOpen] = useState(false);
  const infoRef = useRef(null);

  const [fontToast, setFontToast] = useState(null);
  const handleFontAdded = (family) => {
    setFontToast(`${family} added and set as Primary`);
    setTimeout(() => setFontToast(null), 4000);
  };

  // Fresh from the Font Maker: straight in as the heading, one weight.
  const applyMadeFont = async (file) => {
    const family = await loadCustomFont(file);
    setPrimaryFont(family);
    setPrimaryControls((c) => ({ ...c, weight: 400 }));
    setPrimaryLocked(false);
    setEditTarget(null);
    setStudio(null);
    setFontToast(`${family} is now your heading`);
    setTimeout(() => setFontToast(null), 4000);
  };

  // Which kind of pairing Generate aims for — remembered between visits.
  const [mood, setMood] = useState(() => {
    try { return localStorage.getItem('jmt:mood') || 'any'; } catch { return 'any'; }
  });
  useEffect(() => {
    try { localStorage.setItem('jmt:mood', mood); } catch { /* storage unavailable */ }
  }, [mood]);
  // Why the generator chose the current pair, shown under the font pills.
  const [pairReason, setPairReason] = useState(null);

  // Bumped on every generate so the preview replays its entrance animation.
  const [revealKey, setRevealKey] = useState(0);
  // The page-like views replay their whole entrance on a new pair — but not
  // around a locked font, which should sit still while the other one swaps.
  const [pageRevealKey, setPageRevealKey] = useState(0);

  // Preloader gating: appReady reflects real asset load (font metadata +
  // the two starting webfonts); booted flips once the preloader's own
  // type-in animation has also finished, so the main tree never mounts
  // mid-typewriter even on a fast connection.
  const [appReady, setAppReady] = useState(false);
  const [booted, setBooted] = useState(false);
  const bootedRef = useRef(false);
  useEffect(() => { bootedRef.current = booted; }, [booted]);

  useEffect(() => {
    if (!booted || unlockToast || !unlockQueue.length) return;
    const [a, ...rest] = unlockQueue;
    // Deferred a tick so the state updates land outside the effect body.
    const show = setTimeout(() => {
      setUnlockQueue(rest);
      setUnlockToast(a);
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        import('canvas-confetti').then(({ default: confetti }) =>
          confetti({ particleCount: 90, spread: 70, origin: { y: 0.15 }, zIndex: 200 })
        );
      }
    }, 400);
    return () => clearTimeout(show);
  }, [booted, unlockToast, unlockQueue]);

  useEffect(() => {
    if (!unlockToast) return;
    const hide = setTimeout(() => setUnlockToast(null), 4200);
    return () => clearTimeout(hide);
  }, [unlockToast]);

  // The ?s= param has done its job feeding the state initializers above —
  // clear it so the address bar doesn't keep showing a link that no longer
  // matches what's on screen the moment something changes, and so the
  // Share button always builds a fresh one from current state rather than
  // someone re-sharing whatever they were sent.
  useEffect(() => {
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  useEffect(() => {
    // Promise.allSettled — a rejected font load must never hang the
    // preloader forever. whenFontReady already carries its own timeout.
    Promise.allSettled([
      fetchAllFonts(),
      whenFontReady(primaryFont),
      whenFontReady(secondaryFont),
    ]).then(() => setAppReady(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.setAttribute('data-theme', isDark ? 'dark' : 'light');
    if (isDark) track('dark');
  }, [isDark]);

  useEffect(() => {
    if (!infoMenuOpen) return;
    const handler = (e) => {
      if (infoRef.current && !infoRef.current.contains(e.target)) setInfoMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [infoMenuOpen]);

  // Whatever set the pair — first visit, a shared link, a pick, New Pair —
  // both faces get fetched.
  useEffect(() => { loadFont(primaryFont); loadFont(secondaryFont); }, [primaryFont, secondaryFont]);

  // Rolls with what's set, or with what's just been changed and hasn't
  // reached state yet.
  const rollPair = useCallback(({ fonts = filteredFonts, mood: withMood = mood, weights = filterStyle.weights } = {}) => {
    if (primaryLocked && secondaryLocked) return;

    const pool = fonts?.length > 1 ? fonts : FONTS;
    const { heading, body, reason } = generatePair({
      pool,
      mood: withMood,
      lockedHeading: primaryLocked ? primaryFont : undefined,
      lockedBody: secondaryLocked ? secondaryFont : undefined,
    });

    // A generated pair also lands on sensible weights — a bold-ish heading
    // and a regular body — rather than whatever the previous pair was left
    // on, which the new family may not even ship.
    if (!primaryLocked && heading) {
      loadFont(heading);
      setPrimaryFont(heading);
      setPrimaryControls(c => ({ ...c, weight: headingWeight(heading, weights) }));
    }
    if (!secondaryLocked && body) {
      loadFont(body);
      setSecondaryFont(body);
      setSecondaryControls(c => ({ ...c, weight: bodyWeight(body, weights) }));
    }
    setPairReason(reason);
    setRevealKey(k => k + 1);
    if (!primaryLocked && !secondaryLocked) setPageRevealKey(k => k + 1);
    track('generate', { fonts: [heading, body], mood: withMood });
  }, [primaryLocked, secondaryLocked, primaryFont, secondaryFont, filteredFonts, filterStyle, mood]);

  const generateRandomPair = useCallback(() => rollPair(), [rollPair]);

  // A filter turned on brings in a pair that fits it there and then; one
  // turned off leaves the pair, which still fits. Weight and italic show in
  // the type itself, on whichever faces aren't locked.
  const handleFilters = ({ fonts, weights, italic, added }) => {
    setFilteredFonts(fonts);
    setFilterStyle({ weights, italic });
    if (italic !== filterStyle.italic && !primaryLocked) setPrimaryControls(c => ({ ...c, italic: italic || undefined }));
    if (added && fonts.length > 1) { rollPair({ fonts, weights }); return; }
    if (String(weights) === String(filterStyle.weights)) return;
    if (!primaryLocked) setPrimaryControls(c => ({ ...c, weight: headingWeight(primaryFont, weights) }));
    if (!secondaryLocked) setSecondaryControls(c => ({ ...c, weight: bodyWeight(secondaryFont, weights) }));
  };

  const chooseMood = (next) => {
    if (next === mood) return;
    setMood(next);
    rollPair({ mood: next });
  };

  // ── Ambient text editing ────────────────────────────
  // There's no text box: the specimen is the text. Start typing anywhere
  // and it becomes your words; paste anywhere to drop a line in. In Focus
  // the headline itself takes the keystrokes (with a real caret); other
  // views start a new line of text, with a small "Typing" note until
  // Enter, Esc or a click elsewhere.
  const [typing, setTyping] = useState(false);
  const typingRef = useRef(false);
  useEffect(() => { typingRef.current = typing; }, [typing]);
  const isSample = (t) => !t || t === SAMPLE.title;

  const startTyping = useCallback((char) => {
    const el = activeTab === 'focus' && document.querySelector('[data-ambient-edit]');
    if (el) {
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      // Over the sample text, the first key replaces it; over your own, it carries on.
      if (!isSample(sampleText)) range.collapse(false);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      document.execCommand('insertText', false, char);
      return;
    }
    // No caret to show where you are, so a fresh burst of typing starts a
    // fresh line rather than tacking onto the old one.
    setSampleText(char);
    setTyping(true);
  }, [activeTab, sampleText]);

  useEffect(() => {
    if (!typing) return undefined;
    const stop = () => setTyping(false);
    window.addEventListener('pointerdown', stop);
    return () => window.removeEventListener('pointerdown', stop);
  }, [typing]);
  useEffect(() => { setTyping(false); }, [activeTab, studio]);

  useEffect(() => {
    const onPaste = (e) => {
      if (studio) return;
      const tag = e.target.tagName?.toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag) || e.target.isContentEditable) return;
      const text = e.clipboardData?.getData('text/plain')?.replace(/\s+/g, ' ').trim();
      if (!text) return;
      e.preventDefault();
      setSampleText(text.slice(0, 240));
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [studio]);

  // ── Keyboard shortcuts ──────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      if (!bootedRef.current) return;
      // Studios own the keyboard while they're open.
      if (studio) return;
      const tag = e.target.tagName?.toLowerCase();
      if (['input', 'textarea', 'select', 'button', 'a'].includes(tag) || e.target.isContentEditable || e.target.closest('[role="dialog"]')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Mid-typing (outside Focus), every key belongs to the text.
      if (typingRef.current) {
        e.preventDefault();
        if (e.key === 'Enter' || e.key === 'Escape') setTyping(false);
        else if (e.key === 'Backspace') setSampleText((t) => t.slice(0, -1));
        else if (e.key.length === 1) setSampleText((t) => t + e.key);
        return;
      }

      const tabIndex = TABS.findIndex((_, i) => e.key === String(i + 1));
      if (tabIndex !== -1) { setActiveTab(TABS[tabIndex].id); return; }

      switch (e.key) {
        case ' ':
          // In Compare, Space cycles candidate fonts instead — that view
          // owns its own Space listener while it's mounted.
          if (activeTab === 'compare') break;
          // Only hijack Space when it isn't being used to scroll a panel.
          e.preventDefault();
          generateRandomPair();
          break;
        case '?': setShowShortcuts(v => !v); break;
        case 'Escape':
          setShowShortcuts(false);
          setInfoFont(null);
          setIsTuneOpen(false);
          setInfoMenuOpen(false);
          break;
        default:
          // Any other visible character starts typing.
          if (e.key.length === 1 && e.key.trim()) {
            e.preventDefault();
            startTyping(e.key);
          }
          break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [generateRandomPair, activeTab, studio, startTyping]);

  // The type editor belongs to Focus, and yields to the Filters panel.
  const editing = activeTab === 'focus' && !isTuneOpen ? editTarget : null;

  // One panel at a time: the brief on the left, the editor on the right.
  const openBrief = () => { setBriefOpen(true); setEditTarget(null); setIsTuneOpen(false); };
  const closeBrief = useCallback(() => setBriefOpen(false), []);
  const room = editing ? 'right' : briefOpen ? 'left' : null;

  // ── Copy CSS ────────────────────────────────────────
  const handleCopyCss = async () => {
    const rule = (selector, family, c, lh) => {
      const fx = fxStyle(family, c);
      const st = textStyle(c);
      return [
        `${selector} {`,
        `  font-family: '${family}', ${fallbackFor(family)};`,
        `  font-size: ${c.size}px;`,
        `  font-weight: ${c.weight};`,
        `  line-height: ${lh};`,
        `  letter-spacing: ${c.ls}em;`,
        fx.fontVariationSettings && `  font-variation-settings: ${fx.fontVariationSettings};`,
        fx.fontFeatureSettings && `  font-feature-settings: ${fx.fontFeatureSettings};`,
        c.tt && `  text-transform: ${c.tt};`,
        c.italic && '  font-style: italic;',
        st.textDecorationLine && `  text-decoration: ${st.textDecorationLine};`,
        c.ws && `  word-spacing: ${c.ws}em;`,
        c.color && `  color: ${c.color};`,
        c.op !== undefined && `  opacity: ${c.op};`,
        c.outline && `  -webkit-text-stroke: ${c.outline}px currentColor;`,
        c.outline && '  -webkit-text-fill-color: transparent;',
        '}',
      ].filter(Boolean).join('\n');
    };

    const css = `/* JustMyType — Generated CSS */
@import url('https://fonts.googleapis.com/css2?${familyQuery(primaryFont)}&${familyQuery(secondaryFont)}&display=swap');

${rule('.heading', primaryFont, primaryControls, primaryControls.lh)}

${rule('.body', secondaryFont, secondaryControls, bodyLineHeight)}`;

    try {
      await navigator.clipboard.writeText(css);
      track('css');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fails on insecure origins — say so instead of flashing a false success.
      setCopyError(true);
      setTimeout(() => setCopyError(false), 2600);
    }
  };

  // ── Share link ──────────────────────────────────────
  const handleCopyShareLink = async () => {
    const url = buildShareUrl({
      primaryFont, primaryControls,
      secondaryFont, secondaryControls,
      bodyLineHeight, sampleText, leadText, activeTab,
    });
    try {
      await navigator.clipboard.writeText(url);
      track('share');
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      setLinkCopyError(true);
      setTimeout(() => setLinkCopyError(false), 2600);
    }
  };

  return (
    <>
      {!booted && <Preloader ready={appReady} onFinish={() => setBooted(true)} />}

      {/* A studio replaces the whole editor shell below rather than
          overlaying it — the dock, preview tabs, and toolbar all disappear
          while it's up, and Back is the only way out. */}
      <Suspense fallback={<div className="fixed inset-0 z-[90] bg-paper" />}>
        {booted && studio === 'home' && (
          <StudioHome
            section={homeSection}
            onSection={openStudio}
            onPick={openStudio}
            onAchievements={() => setShowAchievements(true)}
            primaryFont={primaryFont}
            secondaryFont={secondaryFont}
            pControls={primaryControls}
            text={sampleText || SAMPLE.title}
          />
        )}
        {booted && studio === 'animate' && (
          <AnimateStudio
            primaryFont={primaryFont}
            pControls={primaryControls}
            secondaryFont={secondaryFont}
            sControls={secondaryControls}
            text={sampleText || SAMPLE.title}
            onExit={exitStudio}
          />
        )}
        {booted && studio === 'poster' && (
          <PosterStudio
            primaryFont={primaryFont}
            pControls={primaryControls}
            secondaryFont={secondaryFont}
            sControls={secondaryControls}
            text={sampleText || SAMPLE.title}
            onExit={exitStudio}
          />
        )}
        {booted && studio === 'maker' && <FontMaker onExit={exitStudio} onUse={applyMadeFont} />}
        {booted && studio === 'lab' && (
          <LabStudio
            primaryFont={primaryFont}
            pControls={primaryControls}
            secondaryFont={secondaryFont}
            sControls={secondaryControls}
            text={sampleText || SAMPLE.title}
            onExit={exitStudio}
          />
        )}
        {booted && studio === 'kern' && <KernGame onExit={exitStudio} />}
        {booted && studio === 'match' && <MatchGame onExit={exitStudio} onApply={applyPair} />}
      </Suspense>

      <AchievementsPanel open={showAchievements} onOpenChange={setShowAchievements} />

      <Presence
        show={!!unlockToast}
        from={{ opacity: 0, y: -16, scale: 0.96 }} to={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }}
        duration={DUR.fast}
        role="status"
        className="fixed top-5 left-1/2 -translate-x-1/2 z-[120] flex items-center gap-3 bg-foreground text-background pl-3 pr-5 py-2.5 rounded-2xl shadow-2xl cursor-pointer"
        onClick={() => { setUnlockToast(null); setShowAchievements(true); }}
      >
        <span className="w-9 h-9 rounded-xl bg-amber-400 text-black flex items-center justify-center"><Trophy size={17} /></span>
        <span>
          <span className="block text-[10px] uppercase tracking-widest opacity-70">Achievement unlocked</span>
          <span className="block text-[14px] font-semibold">{unlockToast?.title}</span>
        </span>
      </Presence>

      {booted && !studio && (
      <div className="w-screen min-h-[100dvh] lg:h-screen flex flex-col lg:flex-row overflow-y-auto overflow-x-hidden lg:overflow-hidden relative font-sans text-foreground">

        <FontInfoPanel font={infoFont} onClose={() => setInfoFont(null)} />

        {/* Keyboard shortcuts */}
        <Presence
          show={showShortcuts}
          from={{ opacity: 0 }} to={{ opacity: 1 }} exit={{ opacity: 0 }}
          duration={DUR.fast}
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60]"
          onClick={() => setShowShortcuts(false)}
        />
        <Presence
          show={showShortcuts}
          from={{ opacity: 0, scale: 0.95, y: 20 }}
          to={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 12 }}
          duration={DUR.base}
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
          className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[70] w-[400px] max-w-[90vw] bg-background border border-border rounded-2xl shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2.5">
              <Keyboard size={16} className="text-primary" />
              <span className="font-semibold text-foreground text-[15px]">Keyboard Shortcuts</span>
            </div>
            <button
              onClick={() => setShowShortcuts(false)}
              className="text-[11px] px-2.5 py-1 bg-muted rounded-lg text-muted-foreground hover:text-foreground transition-colors font-mono"
            >
              Esc
            </button>
          </div>
          <div className="p-5 flex flex-col gap-2">
            {SHORTCUTS.map(({ keys, label }) => (
              <div key={label} className="flex items-center justify-between">
                <span className="text-[13px] text-muted-foreground">{label}</span>
                <div className="flex items-center gap-1">
                  {keys.map(k => (
                    <kbd key={k} className="text-[11px] px-2 py-0.5 bg-muted border border-border rounded-md font-mono text-foreground min-w-[28px] text-center">
                      {k}
                    </kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Presence>

        {/* Mobile header */}
        <header className="lg:hidden flex items-center justify-end gap-2 px-3 sm:px-4 py-2.5 z-40 shrink-0">
          <div className="mr-auto"><Logo onClick={() => setActiveTab('focus')} /></div>

          <button
            onClick={() => (briefOpen ? setBriefOpen(false) : openBrief())}
            aria-label="Match a brief"
            aria-expanded={briefOpen}
            className="flex items-center justify-center w-8 h-8 rounded-full bg-[#ff5316] text-[#140700] shrink-0"
          >
            <Sparkles size={14} />
          </button>
          <button
            onClick={handleCopyShareLink}
            aria-label="Copy a link to this exact pairing"
            className={`flex items-center justify-center w-8 h-8 rounded-full border transition-colors shrink-0 ${
              linkCopied ? 'text-emerald-600 bg-emerald-500/10 border-emerald-500/20'
                : linkCopyError ? 'text-destructive border-destructive/30'
                : 'bg-card text-foreground border-border'
            }`}
          >
            {linkCopied ? <Check size={14} /> : <Link2 size={14} />}
          </button>

          <div className="flex items-center h-8 z-50 bg-card border border-border rounded-full shrink-0">
            <div className="flex items-center gap-1.5 px-2.5 rounded-full">
              <Sun size={13} className={!isDark ? 'text-foreground' : 'text-muted-foreground'} />
              <Switch checked={isDark} onCheckedChange={setIsDark} aria-label="Dark mode" className="scale-[0.75] origin-center -mx-1" />
              <Moon size={13} className={isDark ? 'text-foreground' : 'text-muted-foreground'} />
            </div>
          </div>
        </header>

        <div className="hidden lg:block absolute top-6 left-8 z-50">
          <Logo onClick={() => setActiveTab('focus')} />
        </div>

        {/* Desktop floating actions */}
        <div className="hidden lg:flex absolute top-6 right-8 items-center gap-3 z-50">

          {/* Font details — one button for two fonts, so it picks which. */}
          <div className="relative" ref={infoRef}>
            <ToolbarIconButton
              onClick={() => setInfoMenuOpen(v => !v)}
              aria-expanded={infoMenuOpen}
              aria-label="Font details"
              label="Font details"
              icon={<Info size={15} />}
            />

            <Presence
              show={infoMenuOpen}
              from={{ opacity: 0, y: 6, scale: 0.97 }}
              to={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.97 }}
              duration={DUR.fast}
              className="absolute right-0 top-[calc(100%+8px)] w-56 bg-background border border-border rounded-xl shadow-xl overflow-hidden z-50 origin-top-right"
            >
              {[
                { role: 'Primary', font: primaryFont },
                { role: 'Secondary', font: secondaryFont },
              ].map(({ role, font }) => (
                <button
                  key={role}
                  onClick={() => { setInfoFont(font); setInfoMenuOpen(false); }}
                  className="w-full flex flex-col items-start gap-0.5 px-4 py-2.5 hover:bg-muted transition-colors text-left"
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{role}</span>
                  <span className="text-[13px] font-medium text-foreground truncate max-w-full">{font}</span>
                </button>
              ))}
            </Presence>
          </div>

          <ToolbarIconButton
            onClick={handleCopyCss}
            aria-label={copied ? 'Copied!' : copyError ? 'Copy failed' : 'Copy CSS'}
            label={copied ? 'Copied!' : copyError ? 'Copy failed' : 'Copy CSS'}
            icon={copied ? <Check size={15} /> : <Copy size={15} />}
            className={
              copied ? 'text-emerald-600 bg-emerald-500/10 border-emerald-500/20'
                : copyError ? 'text-destructive border-destructive/30'
                : undefined
            }
          />

          <ToolbarIconButton
            onClick={handleCopyShareLink}
            aria-label={linkCopied ? 'Copied!' : linkCopyError ? 'Copy failed' : 'Share — copy a link to this exact pairing'}
            label={linkCopied ? 'Copied!' : linkCopyError ? 'Copy failed' : 'Share'}
            icon={linkCopied ? <Check size={14} /> : <Link2 size={14} />}
            className={
              linkCopied ? 'text-emerald-600 bg-emerald-500/10 border-emerald-500/20'
                : linkCopyError ? 'text-destructive border-destructive/30'
                : undefined
            }
          />

          <ToolbarIconButton
            onClick={() => setIsDark(v => !v)}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            label={isDark ? 'Switch to light' : 'Switch to dark'}
            icon={isDark ? <Moon size={15} /> : <Sun size={15} />}
          />
        </div>

        {/* Custom font added — confirms the drop/upload worked and where
            to find it, since it doesn't auto-assign to either slot. */}
        <Presence
          show={!!fontToast}
          from={{ opacity: 0, y: -16 }} to={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
          duration={DUR.fast}
          role="status"
          className="fixed top-6 left-1/2 -translate-x-1/2 z-[80] bg-primary text-primary-foreground text-[13px] font-medium px-4 py-2.5 rounded-xl shadow-lg"
        >
          {fontToast}
        </Presence>

        <ProjectBrief
          open={briefOpen} onClose={closeBrief}
          mood={mood} setMood={setMood} pool={filteredFonts}
          primaryFont={primaryFont} secondaryFont={secondaryFont}
          primaryLocked={primaryLocked} secondaryLocked={secondaryLocked}
          onApply={pair => {
            applyPair(pair.heading, pair.body);
            setPairReason(pair.reasons[0]);
          }}
          onMotion={() => { setBriefOpen(false); openStudio('animate'); }}
        />
        <BriefButton open={briefOpen} onClick={() => (briefOpen ? setBriefOpen(false) : openBrief())} tucked={!!editing} />

        {typing && (
          <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-[76px] lg:bottom-[84px] z-40 flex items-center gap-2 h-7 px-3 rounded-full bg-card border border-border text-[11.5px] text-muted-foreground pointer-events-none">
            <span className="w-[2px] h-3 bg-foreground animate-pulse" />
            Typing · <span className="text-foreground">Enter</span> to finish
          </div>
        )}

        <ViewRail
          value={activeTab}
          onChange={(id) => { if (id !== activeTab) setEditTarget(null); setActiveTab(id); }}
          tucked={!!editing}
          still={briefOpen}
        />

        <TypeDock
          room={room}
          setPrimaryFont={setPrimaryFont} setPControls={setPrimaryControls}
          fontList={FONTS}
          onFilters={handleFilters}
          isTuneOpen={isTuneOpen} setIsTuneOpen={(v) => { setEditTarget(null); if (v) setBriefOpen(false); setIsTuneOpen(v); }}
          generateRandomPair={generateRandomPair}
          mood={mood} setMood={chooseMood}
          pairReason={pairReason}
          onFontAdded={handleFontAdded}
          onOpenStudio={openStudio}
          activeTab={activeTab} setActiveTab={setActiveTab}
        />

        <PreviewArea
          activeTab={activeTab}
          primaryFont={primaryFont} pControls={primaryControls}
          secondaryFont={secondaryFont} sControls={secondaryControls}
          sampleText={sampleText} setSampleText={setSampleText}
          leadText={leadText} setLeadText={setLeadText}
          primaryLocked={primaryLocked} setPrimaryLocked={setPrimaryLocked}
          secondaryLocked={secondaryLocked} setSecondaryLocked={setSecondaryLocked}
          lifted={isTuneOpen}
          room={room}
          editTarget={editing} onEditTarget={(t) => { setEditTarget(t); setIsTuneOpen(false); setBriefOpen(false); }}
          bodyLineHeight={bodyLineHeight}
          revealKey={revealKey}
          pageRevealKey={pageRevealKey}
        />


        <TypeEditor
          target={editing} setTarget={setEditTarget}
          fontList={filteredFonts}
          heading={{
            font: primaryFont, setFont: setPrimaryFont,
            controls: primaryControls, setControls: setPrimaryControls,
            lh: primaryControls.lh, setLh: (v) => setPrimaryControls((c) => ({ ...c, lh: v })),
          }}
          subtext={{
            font: secondaryFont, setFont: setSecondaryFont,
            controls: secondaryControls, setControls: setSecondaryControls,
            lh: bodyLineHeight, setLh: setBodyLineHeight,
          }}
        />

        <StudioTeaser
          trigger={revealKey}
          blocked={isTuneOpen || !!editing || briefOpen}
          primaryFont={primaryFont}
          weight={primaryControls.weight}
          onOpen={openStudio}
        />

        {/* Plain line, no pill — this is a credit, not a control. */}
        <div className="fixed bottom-3 right-4 lg:bottom-5 lg:right-6 text-[10px] sm:text-[11px] font-medium text-muted-foreground/70 z-40 transition-opacity hover:opacity-100 hidden sm:flex items-center gap-1">
          Onboarded by <a href="https://www.priyanshjolapara.com" target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-primary transition-colors">Priyansh</a>
        </div>

        <Analytics />
      </div>
      )}
    </>
  );
}
