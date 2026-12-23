import { useState, useMemo, useEffect, useRef, useLayoutEffect } from 'react';
import { X, Filter, XCircle, Lock, Unlock, Upload, Wand2, Shuffle, Newspaper, Terminal, Smile, Gem, Radio, Type, Eye, RotateCcw } from 'lucide-react';
import { TABS } from '../data/constants';
import { SAMPLE } from '../data/content';
import StudioLauncher from './StudioLauncher';
import { MOODS } from '../lib/pairing';
import MagneticSelect from './MagneticSelect';
import { MOOD_MARKS } from '../data/moodMarks';
import { track } from '../lib/achievements';
import FontSection from './FontSection';
import FontControls from './FontControls';
import { stack, CONTROL_DEFAULTS } from '../lib/typeStyles';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { FONT_METADATA, loadCustomFont } from '../data/fonts';
import { gsap, useGSAP, EASE, DUR, prefersReducedMotion } from '@/lib/gsap';
import { cn } from "@/lib/utils";
import { MAKE_ROOM, ROOM } from '../lib/glideLines';

const CATEGORIES = ['Sans Serif', 'Serif', 'Display', 'Handwriting', 'Monospace'];
const WEIGHT_GROUPS = [
    { label: 'Light', min: 100, max: 300 },
    { label: 'Regular', min: 400, max: 500 },
    { label: 'Bold', min: 600, max: 900 }
];

function Pill({ active, onClick, children, count, disabled, className }) {
    return (
        <button
            onClick={onClick}
            disabled={disabled}
            aria-pressed={active}
            className={cn(
                "text-[11px] px-3 py-1.5 rounded-full border font-medium transition-all duration-200 active:scale-95 flex items-center gap-1.5",
                active
                    ? "bg-foreground text-background border-foreground"
                    : "bg-transparent text-muted-foreground border-border hover:border-foreground/40 hover:text-foreground",
                disabled && "opacity-40 cursor-not-allowed hover:border-border hover:text-muted-foreground active:scale-100",
                className
            )}
        >
            {children}
            {count !== undefined && (
                <span className={cn("tabular-nums", active ? "opacity-80" : "opacity-50")}>
                    {count}
                </span>
            )}
        </button>
    );
}

/**
 * One face of the pair, in the Typeface panel: which role it plays, its
 * name, and a lock that keeps it when New Pair rolls the other.
 */
function PairRow({ role, font, isLocked, onToggleLock }) {
    const nameRef = useRef(null);
    const prevFont = useRef(font);

    useLayoutEffect(() => {
        if (font === prevFont.current) return;
        prevFont.current = font;
        if (!nameRef.current || prefersReducedMotion()) return;
        gsap.fromTo(nameRef.current, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: DUR.base, ease: EASE.out, overwrite: 'auto' });
    }, [font]);

    return (
        <div className="flex-1 min-w-0 flex items-center gap-2 h-12 pl-4 pr-1.5 rounded-2xl bg-card border border-border">
            <div className="flex-1 min-w-0 leading-tight">
                <div className="text-[11px] text-muted-foreground">{role}</div>
                <div ref={nameRef} className="text-[14px] text-foreground truncate" style={{ fontFamily: stack(font) }}>{font}</div>
            </div>
            <button
                onClick={onToggleLock}
                aria-pressed={isLocked}
                aria-label={`${isLocked ? 'Unlock' : 'Lock'} ${font}`}
                title={isLocked ? 'Locked — New Pair keeps it' : 'Lock — New Pair keeps it'}
                className={cn(
                    "shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-colors",
                    isLocked ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
            >
                {isLocked ? <Lock size={14} /> : <Unlock size={14} />}
            </button>
        </div>
    );
}

// Cluster order is MOODS order, so "Any" sits at the hub.
const MOOD_ICONS = {
    any: Shuffle,
    editorial: Newspaper,
    tech: Terminal,
    playful: Smile,
    luxury: Gem,
    retro: Radio,
};
const MOOD_OPTIONS = MOODS.map(m => ({ ...m, mark: MOOD_MARKS[m.id], icon: MOOD_ICONS[m.id] }));

const MOOD_BLURBS = {
    any: 'Anything goes — contrasting pairs from well-loved families.',
    editorial: 'Serif headlines built for long reads.',
    tech: 'Crisp sans and mono, precise and quiet.',
    playful: 'Display and script faces over a friendly sans.',
    luxury: 'Refined, high-contrast serifs over a light sans.',
    retro: 'Slabs and display faces with some character.',
};

function Section({ icon: Icon, title, aside, children }) {
    return (
        <div className="flex flex-col mb-5 last:mb-0">
            <div className="flex items-center justify-between mb-3 pl-1">
                <div className="flex items-center gap-2">
                    <Icon size={12} className="text-muted-foreground" />
                    <span className="text-[12px] font-medium text-muted-foreground">
                        {title}
                    </span>
                </div>
                {aside}
            </div>
            {children}
        </div>
    );
}

/**
 * The app's one bottom-anchored control surface: a chat-style input whose
 * text becomes the specimen's dummy text (bound live, no submit step), plus
 * a "Tune" drawer that absorbs everything the old left sidebar held —
 * category/weight/italic filters, line height, and the per-font search +
 * size/weight/leading/tracking controls. Nothing lost, just tucked away by
 * default so the type stays the thing you're looking at.
 */
export default function TypeDock({
    makeRoom,
    sampleText, setSampleText,
    leadText, setLeadText,
    primaryFont, setPrimaryFont,
    secondaryFont, setSecondaryFont,
    pControls, setPControls,
    sControls, setSControls,
    primaryLocked, setPrimaryLocked,
    secondaryLocked, setSecondaryLocked,
    fontList,
    bodyLineHeight, setBodyLineHeight,
    onFilteredListChange,
    isTuneOpen, setIsTuneOpen,
    generateRandomPair,
    onFontAdded,
    onOpenStudio,
    mood, setMood,
    pairReason,
    activeTab, setActiveTab,
}) {
    const view = TABS.find(t => t.id === activeTab) ?? TABS[0];
    const ViewIcon = view.icon;
    const dockRef = useRef(null);
    const spinRef = useRef(null);
    const fontFileRef = useRef(null);
    const tuneContentRef = useRef(null);
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [selectedWeights, setSelectedWeights] = useState([]);
    const [requireItalic, setRequireItalic] = useState(false);
    const [fontDragOver, setFontDragOver] = useState(false);
    const [fontUploading, setFontUploading] = useState(false);
    const [fontUploadError, setFontUploadError] = useState(null);

    // This is the "from anywhere" entry point, not scoped to a slot the way
    // a per-font search popover is — so it defaults the result to Primary,
    // the one that's front and centre in every view, rather than just
    // registering it and leaving the person to go find it in a list.
    const handleFontFile = async (file) => {
        if (!file) return;
        setFontUploadError(null);
        setFontUploading(true);
        try {
            const family = await loadCustomFont(file);
            setPrimaryFont(family);
            track('upload');
            onFontAdded?.(family);
        } catch (err) {
            setFontUploadError(err.message || 'Could not load that font.');
        } finally {
            setFontUploading(false);
        }
    };

    const hasFilters = selectedCategories.length > 0 || selectedWeights.length > 0 || requireItalic;
    const clearFilters = () => {
        setSelectedCategories([]);
        setSelectedWeights([]);
        setRequireItalic(false);
    };

    // FONT_METADATA.find() per font turned every filter pass into O(list ×
    // metadata) — ~1,900 × ~1,930 comparisons worst case. A lookup map
    // makes each check O(1) instead. FONT_METADATA is a plain module
    // export, not React state, so it can't be a real dependency — fontList
    // changing is what actually signals it was just replaced (both are
    // reassigned together in fetchAllFonts).
    const metaByFamily = useMemo(() => {
        const map = new Map();
        for (const m of FONT_METADATA) map.set(m.family, m);
        return map;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fontList]);

    // One pass computes the filtered list and every facet's count together,
    // so picking a filter shows how many fonts it would leave *before*
    // you click it — each count reflects the other active facets, not the
    // one it belongs to (turning on Serif still tells you how many Bold
    // Serif fonts there are even while Bold is already selected).
    const { filteredList, categoryCounts, weightCounts, italicCount } = useMemo(() => {
        const catCounts = Object.fromEntries(CATEGORIES.map(c => [c, 0]));
        const wCounts = Object.fromEntries(WEIGHT_GROUPS.map(w => [w.label, 0]));
        let italicN = 0;
        const list = [];

        for (const fName of fontList) {
            const meta = metaByFamily.get(fName);
            // Locally bundled fonts with no Google data (e.g. Wanted Sans)
            // have nothing to check against — keep them, but they can't
            // count toward a category/weight/italic facet we know nothing
            // about for them.
            if (!meta) { list.push(fName); continue; }

            const passesCategory = selectedCategories.length === 0 || selectedCategories.includes(meta.category);
            const passesItalic = !requireItalic || meta.hasItalic;
            const passesWeight = selectedWeights.length === 0 || selectedWeights.some(label => {
                const group = WEIGHT_GROUPS.find(w => w.label === label);
                return meta.weights.some(w => w >= group.min && w <= group.max);
            });

            if (passesCategory && passesItalic && passesWeight) list.push(fName);

            if (passesWeight && passesItalic && meta.category in catCounts) catCounts[meta.category] += 1;
            if (passesCategory && passesItalic) {
                for (const w of WEIGHT_GROUPS) {
                    if (meta.weights.some(mw => mw >= w.min && mw <= w.max)) wCounts[w.label] += 1;
                }
            }
            if (passesCategory && passesWeight && meta.hasItalic) italicN += 1;
        }

        return { filteredList: list, categoryCounts: catCounts, weightCounts: wCounts, italicCount: italicN };
    }, [fontList, metaByFamily, selectedCategories, selectedWeights, requireItalic]);

    useEffect(() => {
        if (onFilteredListChange) onFilteredListChange(filteredList);
    }, [filteredList]); // eslint-disable-line react-hooks/exhaustive-deps

    const toggle = (list, setList) => (value) =>
        setList(list.includes(value) ? list.filter(v => v !== value) : [...list, value]);

    const handleGenerate = () => {
        generateRandomPair();
        if (spinRef.current && !prefersReducedMotion()) {
            gsap.fromTo(spinRef.current, { y: 6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: EASE.out });
        }
    };


    // Click outside the dock closes the Tune drawer. Radix Popover renders
    // its content in a portal on document.body, not inside dockRef's DOM
    // subtree — so picking a font from the search results (a portaled
    // popover) looked like an outside click and slammed the whole drawer
    // shut instead of just that popover. Anything landing inside a
    // popper-portaled node is "inside" for this purpose too.
    useEffect(() => {
        if (!isTuneOpen) return;
        const handler = (e) => {
            if (e.target.closest('[data-radix-popper-content-wrapper]')) return;
            if (dockRef.current && !dockRef.current.contains(e.target)) setIsTuneOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [isTuneOpen, setIsTuneOpen]);

    // Entrance for the bar itself.
    useGSAP(
        () => {
            if (prefersReducedMotion()) return;
            gsap.from(gsap.utils.selector(dockRef)('[data-bar]'), {
                opacity: 0,
                y: 24,
                duration: DUR.slow,
                ease: EASE.out,
                delay: 0.15,
            });
        },
        { scope: dockRef }
    );

    // Tune's content rides its own blur-and-settle on top of the grid-rows
    // height morph — condensing in like glass instead of just fading. Slow
    // enough now to actually watch it happen rather than just registering
    // a flicker; closing is the same shape in reverse, a bit quicker since
    // dismissing doesn't need the same lingering read.
    const tuneFirstRun = useRef(true);
    useGSAP(
        () => {
            const el = tuneContentRef.current;
            if (!el) return;

            // Mount always starts closed — nothing to animate away from
            // yet, so just land on the closed values instead of tweening
            // into a zero-height region nobody can see.
            if (tuneFirstRun.current) {
                tuneFirstRun.current = false;
                gsap.set(el, isTuneOpen
                    ? { opacity: 1, filter: 'blur(0px)', scale: 1, y: 0 }
                    : { opacity: 0, filter: 'blur(10px)', scale: 0.97, y: -4 });
                return;
            }

            if (prefersReducedMotion()) return;

            if (isTuneOpen) {
                gsap.fromTo(
                    el,
                    { opacity: 0, filter: 'blur(18px)', scale: 0.94, y: -10 },
                    { opacity: 1, filter: 'blur(0px)', scale: 1, y: 0, duration: 0.5, ease: EASE.type, overwrite: 'auto' }
                );
            } else {
                gsap.to(el, {
                    opacity: 0, filter: 'blur(12px)', scale: 0.96, y: -6,
                    duration: 0.32, ease: EASE.in, overwrite: 'auto',
                });
            }
        },
        { dependencies: [isTuneOpen] }
    );

    return (
        <div
            ref={dockRef}
            className={cn("fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-3 px-3 sm:px-4 pb-[calc(env(safe-area-inset-bottom)+20px)] lg:pb-7 pointer-events-none", ROOM, makeRoom && MAKE_ROOM)}
        >
            {/* The Typeface panel: the pair, your text, mood, filters and
                each face's settings. It grows up out of the dock and is
                gone otherwise, so the type is all you see. */}
            <div
                className={cn(
                    "pointer-events-auto w-full max-w-[560px] grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                    isTuneOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                )}
            >
                <div className={cn("overflow-hidden rounded-[28px]", isTuneOpen && "bg-card border border-border shadow-[0_24px_60px_-20px_rgb(0_0_0/0.25)]")}>
                    <div
                        ref={tuneContentRef}
                        className="max-h-[min(62vh,560px)] overflow-y-auto scrollbar-hide p-4 sm:p-5"
                        {...(isTuneOpen ? {} : { inert: true, 'aria-hidden': 'true' })}
                        /* A font file can be dropped anywhere in this panel,
                           not just on the upload row — the row is the
                           discoverable target, this is the forgiving one. */
                        onDragOver={(e) => { e.preventDefault(); setFontDragOver(true); }}
                        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFontDragOver(false); }}
                        onDrop={(e) => {
                            e.preventDefault();
                            setFontDragOver(false);
                            handleFontFile(e.dataTransfer.files?.[0]);
                        }}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <span className="text-[14px] font-semibold text-foreground">Typeface</span>
                            <button
                                onClick={() => setIsTuneOpen(false)}
                                aria-label="Close typeface panel"
                                className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="flex gap-2 mb-2">
                            <PairRow role="Heading" font={primaryFont} isLocked={primaryLocked} onToggleLock={() => setPrimaryLocked(!primaryLocked)} />
                            <PairRow role="Subtext" font={secondaryFont} isLocked={secondaryLocked} onToggleLock={() => setSecondaryLocked(!secondaryLocked)} />
                        </div>
                        <p className="text-[11.5px] text-muted-foreground px-1 mb-5 min-h-[1em]">{pairReason}</p>

                        <Section icon={Eye} title="View">
                            <div role="radiogroup" aria-label="Preview mode" className="grid grid-cols-4 gap-1.5">
                                {TABS.map((t, i) => {
                                    const Icon = t.icon;
                                    const on = t.id === activeTab;
                                    return (
                                        <button
                                            key={t.id}
                                            role="radio"
                                            aria-checked={on}
                                            onClick={() => setActiveTab(t.id)}
                                            title={`${t.label} (${i + 1})`}
                                            className={cn(
                                                "h-[54px] rounded-2xl border flex flex-col items-center justify-center gap-1 text-[11.5px] font-medium transition-colors",
                                                on ? "bg-foreground text-background border-foreground" : "bg-background text-foreground/80 border-border hover:border-foreground/30 hover:text-foreground"
                                            )}
                                        >
                                            <Icon size={15} />
                                            {t.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </Section>

                        <Section
                            icon={Type}
                            title="Your text"
                            aside={((sampleText && sampleText !== SAMPLE.title) || (leadText && leadText !== SAMPLE.lead)) && (
                                <button onClick={() => { setSampleText(SAMPLE.title); setLeadText(SAMPLE.lead); }} className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground">
                                    <RotateCcw size={11} /> Reset
                                </button>
                            )}
                        >
                            <button
                                onClick={() => {
                                    // For touch, where there's no keyboard to start typing with:
                                    // back to Focus, panel closed, caret in the headline.
                                    setActiveTab('focus');
                                    setIsTuneOpen(false);
                                    setTimeout(() => {
                                        const el = document.querySelector('[data-ambient-edit]');
                                        if (!el) return;
                                        el.focus();
                                        const r = document.createRange();
                                        r.selectNodeContents(el);
                                        window.getSelection().removeAllRanges();
                                        window.getSelection().addRange(r);
                                    }, 450);
                                }}
                                className="mb-2 h-9 px-4 rounded-full border border-border bg-background text-[12.5px] font-medium text-foreground hover:border-foreground/30 transition-colors"
                            >
                                Edit the text now
                            </button>
                            <p className="text-[12px] leading-relaxed text-muted-foreground px-1">
                                Just start typing — anywhere, in any view — and the specimen becomes your words. Paste to drop in a whole line, click the headline or subtext to edit it in place, and press Enter when you’re done (Shift+Enter for a new line).
                            </p>
                        </Section>

                        <Section icon={Wand2} title="New Pair mood">
                            <div data-stroke="on" className="flex items-center gap-2 pr-4 bg-background rounded-2xl border">
                                <MagneticSelect options={MOOD_OPTIONS} value={mood} onChange={setMood} label="Generate mood" />
                                <div className="min-w-0 flex-1">
                                    <div className="text-[15px] font-semibold text-foreground">{MOODS.find(m => m.id === mood)?.label}</div>
                                    <p className="text-[11px] leading-snug text-muted-foreground mt-1">{MOOD_BLURBS[mood]}</p>
                                </div>
                            </div>
                        </Section>

                        <Section
                            icon={Filter}
                            title="Filters"
                            aside={
                                <div className="flex items-center gap-3">
                                    {hasFilters && (
                                        <button onClick={clearFilters} className="text-[10px] font-bold text-foreground hover:opacity-70 transition-opacity uppercase tracking-wider flex items-center gap-1">
                                            <XCircle size={10} strokeWidth={2.5} /> Clear
                                        </button>
                                    )}
                                    <span className="text-[10px] font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-full tabular-nums">{filteredList.length}</span>
                                </div>
                            }
                        >
                            <div className="flex flex-col gap-4 p-4 bg-background rounded-2xl border">
                                <div className="flex flex-col gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => fontFileRef.current?.click()}
                                        disabled={fontUploading}
                                        className={cn(
                                            "flex items-center gap-2 w-full px-3 py-2.5 rounded-xl border border-dashed text-[11px] font-medium transition-colors",
                                            fontDragOver ? "border-foreground bg-muted text-foreground" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"
                                        )}
                                    >
                                        <Upload size={13} className="shrink-0" />
                                        {fontUploading ? 'Loading font…' : fontDragOver ? 'Drop to load' : 'Upload your own font — click or drop anywhere here'}
                                    </button>
                                    <input ref={fontFileRef} type="file" accept=".ttf,.otf,.woff,.woff2" className="hidden" onChange={(e) => handleFontFile(e.target.files?.[0])} />
                                    {fontUploadError && <span className="text-[10px] text-destructive px-1">{fontUploadError}</span>}
                                </div>

                                <div className="h-px bg-border/60 w-full" />

                                <div className="flex flex-col gap-3">
                                    <span className="text-[11px] font-medium text-foreground">Category</span>
                                    <div className="flex flex-wrap gap-2">
                                        {CATEGORIES.map(cat => {
                                            const active = selectedCategories.includes(cat);
                                            return (
                                                <Pill key={cat} active={active} disabled={!active && categoryCounts[cat] === 0} count={categoryCounts[cat]} onClick={() => toggle(selectedCategories, setSelectedCategories)(cat)}>
                                                    {cat}
                                                </Pill>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="h-px bg-border/60 w-full" />

                                <div className="flex flex-col gap-3">
                                    <span className="text-[11px] font-medium text-foreground">Weight & Style</span>
                                    <div className="flex flex-wrap gap-2">
                                        {WEIGHT_GROUPS.map(w => {
                                            const active = selectedWeights.includes(w.label);
                                            return (
                                                <Pill key={w.label} active={active} disabled={!active && weightCounts[w.label] === 0} count={weightCounts[w.label]} onClick={() => toggle(selectedWeights, setSelectedWeights)(w.label)}>
                                                    {w.label}
                                                </Pill>
                                            );
                                        })}
                                        <Pill active={requireItalic} disabled={!requireItalic && italicCount === 0} count={italicCount} onClick={() => setRequireItalic(!requireItalic)} className="italic">
                                            Italic
                                        </Pill>
                                    </div>
                                </div>

                                {filteredList.length === 0 && (
                                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-muted/60 text-[11px] text-muted-foreground">
                                        <span>No fonts match these filters.</span>
                                        <button onClick={clearFilters} className="font-semibold text-foreground hover:opacity-70 transition-opacity shrink-0">Clear</button>
                                    </div>
                                )}
                            </div>
                        </Section>

                        <Accordion type="multiple" defaultValue={["primary"]} className="w-full">
                            {[
                                {
                                    value: 'primary', label: 'Heading', font: primaryFont, setFont: setPrimaryFont,
                                    controls: pControls, setControls: setPControls, locked: primaryLocked,
                                    lhValue: pControls.lh, setLh: (v) => setPControls({ ...pControls, lh: v }),
                                },
                                {
                                    value: 'secondary', label: 'Subtext', font: secondaryFont, setFont: setSecondaryFont,
                                    controls: sControls, setControls: setSControls, locked: secondaryLocked,
                                    lhValue: bodyLineHeight, setLh: setBodyLineHeight,
                                },
                            ].map((item) => (
                                <AccordionItem key={item.value} value={item.value} className="border-b-0 mb-3 last:mb-0">
                                    <AccordionTrigger className="w-full py-3 px-4 bg-background border rounded-2xl data-[state=open]:rounded-b-none data-[state=open]:border-b-0 hover:no-underline font-medium text-[11px] text-muted-foreground transition-all focus:ring-0">
                                        <div className="flex flex-col items-start text-left gap-0.5 min-w-0">
                                            <span>{item.label}{item.locked && ' · Locked'}</span>
                                            <span className="text-[15px] font-medium text-foreground truncate max-w-[300px]" style={{ fontFamily: stack(item.font) }}>{item.font}</span>
                                        </div>
                                    </AccordionTrigger>
                                    <AccordionContent className="pt-5 px-4 pb-5 border border-t-0 rounded-b-2xl bg-background">
                                        <FontSection
                                            font={item.font}
                                            setFont={item.setFont}
                                            controls={item.controls}
                                            setControls={item.setControls}
                                            lhValue={item.lhValue}
                                            setLh={item.setLh}
                                            fontList={filteredList}
                                            sizeBase={item.value === 'primary' ? CONTROL_DEFAULTS.heading.size : undefined}
                                        />
                                    </AccordionContent>
                                </AccordionItem>
                            ))}
                        </Accordion>
                    </div>
                </div>
            </div>

            {/* The dock: two pills, as in the brief — Typeface opens the
                panel above, New Pair rolls a new pairing — and the studio. */}
            <div data-bar className="pointer-events-auto flex items-center gap-2">
                <button
                    onClick={() => setIsTuneOpen(v => !v)}
                    aria-expanded={isTuneOpen}
                    aria-label={`Typeface — view (${view.label}), the pair, filters and settings`}
                    className={cn(
                        "h-10 pl-1 pr-4 rounded-full flex items-center gap-2 border transition-all active:scale-95",
                        isTuneOpen ? "bg-foreground text-background border-foreground" : "bg-card text-foreground border-border hover:border-foreground/30"
                    )}
                >
                    <span className={cn("w-8 h-8 rounded-full flex items-center justify-center", isTuneOpen ? "bg-background text-foreground" : "bg-foreground text-background")}>
                        <ViewIcon size={14} />
                    </span>
                    <span className="text-[13.5px] font-semibold">Typeface</span>
                </button>

                <button
                    onClick={handleGenerate}
                    aria-label="New pair"
                    title="New pair (Space)"
                    className="h-10 px-5 rounded-full bg-foreground text-background text-[13.5px] font-medium flex items-center transition-all hover:opacity-90 active:scale-95"
                >
                    <span ref={spinRef} className="inline-block">New Pair</span>
                </button>

                <StudioLauncher onOpen={onOpenStudio} />
            </div>
        </div>
    );
}
