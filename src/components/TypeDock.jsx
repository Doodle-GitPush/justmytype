import { useState, useMemo, useEffect, useRef } from 'react';
import { X, Filter, XCircle, Upload, Shuffle, Newspaper, Terminal, Smile, Gem, Radio } from 'lucide-react';
import { TABS } from '../data/constants';
import StudioLauncher from './StudioLauncher';
import { MOODS } from '../lib/pairing';
import DialSegmented from './dial/DialSegmented';
import DialSwitch from './dial/DialSwitch';
import { FOCUS, ROW } from './dial/row';
import { track } from '../lib/achievements';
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

const MOOD_ICONS = {
    any: Shuffle,
    editorial: Newspaper,
    tech: Terminal,
    playful: Smile,
    luxury: Gem,
    retro: Radio,
};
const MOOD_OPTIONS = MOODS.map(m => ({ id: m.id, label: m.label, Icon: MOOD_ICONS[m.id] }));
const VIEW_OPTIONS = TABS.map(t => ({ id: t.id, label: t.label, Icon: t.icon }));

const MOOD_BLURBS = {
    any: 'Anything goes — contrasting pairs from well-loved families.',
    editorial: 'Serif headlines built for long reads.',
    tech: 'Crisp sans and mono, precise and quiet.',
    playful: 'Display and script faces over a friendly sans.',
    luxury: 'Refined, high-contrast serifs over a light sans.',
    retro: 'Slabs and display faces with some character.',
};

/** A titled group of dial rows, with its current choice spelled out on the right. */
function Group({ title, value, className, children }) {
    return (
        <div className={cn("flex flex-col gap-1.5", className)}>
            <div className="flex items-baseline justify-between gap-3 px-0.5">
                <h3 className="text-[12px] font-medium text-foreground">{title}</h3>
                {value && <span className="text-[11.5px] text-muted-foreground">{value}</span>}
            </div>
            {children}
        </div>
    );
}

/**
 * The dock along the bottom: Filters, New Pair and Studio. Filters opens a
 * panel for what New Pair and the font list draw from — mood, category,
 * weight, italics and your own files — in the same dial controls as the
 * type editor. On phones the views are in there too.
 */
export default function TypeDock({
    makeRoom,
    setPrimaryFont, setPControls,
    fontList,
    onFilters,
    isTuneOpen, setIsTuneOpen,
    generateRandomPair,
    onFontAdded,
    onOpenStudio,
    mood, setMood,
    pairReason,
    activeTab, setActiveTab,
}) {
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
            // An uploaded file is one weight; anything else would be faked.
            setPControls(c => ({ ...c, weight: 400 }));
            track('upload');
            onFontAdded?.(family);
        } catch (err) {
            setFontUploadError(err.message || 'Could not load that font.');
        } finally {
            setFontUploading(false);
        }
    };

    const filterCount = selectedCategories.length + selectedWeights.length + (requireItalic ? 1 : 0);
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

    // Whether the change just made turned a filter on, rather than off.
    const added = useRef(false);
    useEffect(() => {
        onFilters({
            fonts: filteredList,
            weights: WEIGHT_GROUPS.filter(w => selectedWeights.includes(w.label)).map(w => [w.min, w.max]),
            italic: requireItalic,
            added: added.current,
        });
        added.current = false;
    }, [filteredList]); // eslint-disable-line react-hooks/exhaustive-deps

    const toggle = (list, setList) => (value) => {
        const on = !list.includes(value);
        added.current = on;
        setList(on ? [...list, value] : list.filter(v => v !== value));
    };

    const handleGenerate = () => {
        generateRandomPair();
        if (spinRef.current && !prefersReducedMotion()) {
            gsap.fromTo(spinRef.current, { y: 6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: EASE.out });
        }
    };


    // Click outside the dock closes the panel. Radix Popover renders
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
            {/* The panel grows up out of the dock and is gone otherwise, so the
                type is all you see. */}
            <div
                className={cn(
                    "pointer-events-auto w-full max-w-[560px] grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                    isTuneOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                )}
            >
                <div className={cn("overflow-hidden rounded-[28px]", isTuneOpen && "bg-card border border-border shadow-[0_24px_60px_-20px_rgb(0_0_0/0.25)]")}>
                    <div
                        ref={tuneContentRef}
                        className="max-h-[min(66vh,600px)] overflow-y-auto scrollbar-hide p-4 sm:p-5"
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
                        <div className="flex items-center gap-2 mb-4">
                            <span className="text-[14px] font-semibold text-foreground">Filters</span>
                            <span className="text-[11px] font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded-full tabular-nums">{filteredList.length.toLocaleString()} fonts</span>
                            {filterCount > 0 && (
                                <button onClick={clearFilters} className="h-7 px-2 rounded-full text-[11.5px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors flex items-center gap-1">
                                    <XCircle size={12} /> Clear
                                </button>
                            )}
                            <button
                                onClick={() => setIsTuneOpen(false)}
                                aria-label="Close filters"
                                className="ml-auto w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="flex flex-col gap-4">
                            {/* On desktop the views have their own rail down the left edge. */}
                            <Group title="View" value={TABS.find(t => t.id === activeTab)?.label} className="lg:hidden">
                                <DialSegmented name="Preview mode" options={VIEW_OPTIONS} value={activeTab} onChange={setActiveTab} />
                            </Group>

                            <Group title="New Pair mood" value={<span className="sm:hidden">{MOODS.find(m => m.id === mood)?.label}</span>}>
                                <DialSegmented name="New Pair mood" withNames options={MOOD_OPTIONS} value={mood} onChange={setMood} />
                                <p className="text-[11.5px] leading-snug text-muted-foreground px-0.5 pt-0.5">{MOOD_BLURBS[mood]}</p>
                                {pairReason && <p className="text-[11.5px] leading-snug text-muted-foreground px-0.5"><span className="text-foreground">This pair:</span> {pairReason}</p>}
                            </Group>

                            <Group title="Category">
                                <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
                                    {CATEGORIES.map((cat, i) => {
                                        const on = selectedCategories.includes(cat);
                                        return (
                                            <DialSwitch
                                                key={cat} label={cat} on={on} count={categoryCounts[cat]}
                                                disabled={!on && categoryCounts[cat] === 0}
                                                onToggle={() => toggle(selectedCategories, setSelectedCategories)(cat)}
                                                // Three across, then two; on phones pairs, then one full row.
                                                className={cn(i < 3 ? 'sm:col-span-2' : 'sm:col-span-3', i === 4 && 'max-sm:col-span-2')}
                                            />
                                        );
                                    })}
                                </div>
                            </Group>

                            <Group title="Weight & style">
                                <div className="grid grid-cols-2 gap-1.5">
                                    {WEIGHT_GROUPS.map(w => {
                                        const on = selectedWeights.includes(w.label);
                                        return (
                                            <DialSwitch
                                                key={w.label} label={w.label} on={on} count={weightCounts[w.label]}
                                                disabled={!on && weightCounts[w.label] === 0}
                                                onToggle={() => toggle(selectedWeights, setSelectedWeights)(w.label)}
                                            />
                                        );
                                    })}
                                    <DialSwitch label="Italic" on={requireItalic} count={italicCount} disabled={!requireItalic && italicCount === 0} onToggle={() => { added.current = !requireItalic; setRequireItalic(!requireItalic); }} />
                                </div>
                                {filteredList.length === 0 && <p className="text-[11.5px] text-muted-foreground px-0.5 pt-0.5">No fonts match all of these. Turn one off, or clear them.</p>}
                            </Group>

                            <div>
                                <button
                                    type="button"
                                    onClick={() => fontFileRef.current?.click()}
                                    disabled={fontUploading}
                                    className={cn(ROW, FOCUS, "w-full px-3 flex items-center gap-2 transition-colors", fontDragOver ? "bg-foreground text-background" : "text-foreground/70 hover:text-foreground hover:bg-foreground/10")}
                                >
                                    <Upload size={13} className="shrink-0" />
                                    {fontUploading ? 'Loading font…' : fontDragOver ? 'Drop to load' : 'Upload your own font'}
                                    <span className={cn("ml-auto text-[11px] font-normal opacity-60 max-sm:hidden", fontDragOver && "hidden")}>or drop it here</span>
                                </button>
                                <input ref={fontFileRef} type="file" accept=".ttf,.otf,.woff,.woff2" className="hidden" onChange={(e) => handleFontFile(e.target.files?.[0])} />
                                {fontUploadError && <p role="alert" className="text-[11px] text-destructive px-1 pt-1.5">{fontUploadError}</p>}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* The dock itself. */}
            <div data-bar className="pointer-events-auto flex items-center gap-2">
                <button
                    onClick={() => setIsTuneOpen(v => !v)}
                    aria-expanded={isTuneOpen}
                    aria-label={filterCount ? `Filters — ${filterCount} on, ${filteredList.length.toLocaleString()} fonts` : 'Filters'}
                    className={cn(
                        "h-10 pl-1 pr-4 rounded-full flex items-center gap-2 border transition-all active:scale-95",
                        isTuneOpen ? "bg-foreground text-background border-foreground" : "bg-card text-foreground border-border hover:border-foreground/30"
                    )}
                >
                    <span className={cn("w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-semibold tabular-nums", isTuneOpen ? "bg-background text-foreground" : "bg-foreground text-background")}>
                        {filterCount || <Filter size={14} />}
                    </span>
                    <span className="text-[13.5px] font-semibold">Filters</span>
                </button>

                <button
                    onClick={handleGenerate}
                    aria-label="New pair"
                    title="New pair (Space)"
                    className="h-10 px-5 rounded-full bg-foreground text-background ring-1 ring-card text-[13.5px] font-medium flex items-center transition-all hover:opacity-90 active:scale-95"
                >
                    <span ref={spinRef} className="inline-block">New Pair</span>
                </button>

                <StudioLauncher onOpen={onOpenStudio} />
            </div>
        </div>
    );
}
