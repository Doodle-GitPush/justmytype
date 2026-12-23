import { useEffect, useMemo, useRef, useState } from 'react';
import { CaseLower, CaseSensitive, CaseUpper, Italic, Minus, RotateCcw, Strikethrough, Underline } from 'lucide-react';
import { FONT_METADATA } from '../data/fonts';
import { axesFor, axisName, weightRangeFor, OT_FEATURES, featureEnabled } from '../lib/typeStyles';
import { track } from '../lib/achievements';
import ScrubField from './ScrubField';
import { cn } from "@/lib/utils";

// How the OpenType toggles are grouped in the panel.
const FEATURE_GROUPS = [
    { title: 'Ligatures & kerning', tags: ['kern', 'liga', 'calt', 'dlig'] },
    { title: 'Letterforms', tags: ['swsh', 'salt', 'smcp', 'c2sc', 'case'] },
    { title: 'Numbers', tags: ['onum', 'lnum', 'tnum', 'frac', 'zero'] },
];
const SETS = ['ss01', 'ss02', 'ss03', 'ss04', 'ss05'];
const FEATURE_BY_TAG = Object.fromEntries(OT_FEATURES.map(f => [f.tag, f]));

function Tabs({ tabs, value, onChange }) {
    return (
        <div role="tablist" className="flex p-0.5 bg-muted rounded-lg gap-0.5">
            {tabs.map(t => (
                <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={value === t.id}
                    onClick={() => onChange(t.id)}
                    className={cn(
                        "flex-1 flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-all",
                        value === t.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    )}
                >
                    {t.label}
                    {t.badge ? <span className="min-w-[14px] h-[14px] px-1 rounded-full bg-primary text-primary-foreground text-[9px] leading-[14px] tabular-nums">{t.badge}</span> : null}
                </button>
            ))}
        </div>
    );
}

function Toggle({ on, onClick, children, title, className }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={on}
            title={title}
            className={cn(
                "text-[11px] px-2.5 py-1 rounded-md border font-medium transition-colors",
                on
                    ? "bg-foreground text-background border-foreground"
                    : "text-muted-foreground border-border hover:text-foreground hover:border-foreground/30",
                className
            )}
        >
            {children}
        </button>
    );
}

const CASE_OPTIONS = [
    { id: undefined, label: 'As typed', Icon: Minus },
    { id: 'uppercase', label: 'UPPERCASE', Icon: CaseUpper },
    { id: 'lowercase', label: 'lowercase', Icon: CaseLower },
    { id: 'capitalize', label: 'Capitalise Each Word', Icon: CaseSensitive },
];

function IconToggle({ on, onClick, label, children, ...rest }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            title={label}
            className={cn(
                "flex-1 h-7 rounded-md flex items-center justify-center transition-colors",
                on ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
            {...rest}
        >
            {children}
        </button>
    );
}

/** Case, italic, underline, strikethrough, colour, opacity and outline. */
function StyleControls({ controls, set, hasItalic }) {
    const row = "flex gap-0.5 p-0.5 rounded-lg border border-border bg-card";
    return (
        <div className="flex flex-col gap-2">
            <div className="flex gap-2">
                <div role="radiogroup" aria-label="Case" className={cn(row, "flex-[4]")}>
                    {CASE_OPTIONS.map(({ id, label, Icon }) => (
                        <IconToggle key={label} role="radio" aria-checked={controls.tt === id} on={controls.tt === id} label={label} onClick={() => set({ tt: id })}>
                            <Icon size={15} />
                        </IconToggle>
                    ))}
                </div>
                <div role="group" aria-label="Style" className={cn(row, "flex-[3]")}>
                    <IconToggle aria-pressed={!!controls.italic} on={controls.italic} label={hasItalic ? 'Italic' : 'Italic — this font has none, so it’s slanted'} onClick={() => set({ italic: !controls.italic })}><Italic size={13} /></IconToggle>
                    <IconToggle aria-pressed={!!controls.underline} on={controls.underline} label="Underline" onClick={() => set({ underline: !controls.underline })}><Underline size={13} /></IconToggle>
                    <IconToggle aria-pressed={!!controls.strike} on={controls.strike} label="Strikethrough" onClick={() => set({ strike: !controls.strike })}><Strikethrough size={13} /></IconToggle>
                </div>
            </div>
            <div className="flex items-center gap-2 h-8 rounded-lg border border-border bg-card pl-1.5 pr-1">
                <label className="flex-1 flex items-center gap-2 cursor-pointer">
                    <span className={cn("relative w-5 h-5 rounded-full border border-border overflow-hidden", !controls.color && "bg-foreground")} style={{ backgroundColor: controls.color }}>
                        <input
                            type="color"
                            value={controls.color ?? '#0a0a0a'}
                            onChange={(e) => set({ color: e.target.value })}
                            aria-label="Colour"
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                    </span>
                    <span className="text-[12px] text-foreground tabular-nums">{controls.color ? controls.color.toUpperCase() : 'Automatic colour'}</span>
                </label>
                {controls.color && (
                    <button type="button" onClick={() => set({ color: undefined })} aria-label="Back to automatic colour" title="Back to automatic" className="w-6 h-6 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted">
                        <RotateCcw size={11} />
                    </button>
                )}
            </div>
            <div className="grid grid-cols-2 gap-2">
                <ScrubField label="Opacity" suffix="%" value={Math.round((controls.op ?? 1) * 100)} min={5} max={100} step={1} sensitivity={2} onChange={(v) => set({ op: v >= 100 ? undefined : v / 100 })} />
                <ScrubField label="Outline" suffix="px" value={controls.outline ?? 0} min={0} max={8} step={0.1} precision={1} sensitivity={4} onChange={(v) => set({ outline: v || undefined })} />
            </div>
        </div>
    );
}

// A readable step for an axis range: whole numbers for wide axes, finer
// for 0–1 style ones (CASL, MONO, WONK…).
const axisStep = (a) => {
    const span = a.max - a.min;
    if (span <= 1) return 0.01;
    if (span <= 20) return 0.1;
    return 1;
};

/**
 * Size / Weight / Line height / Letter spacing for one font, as Figma-style
 * scrub fields — drag the label to change, or click the number and type —
 * plus the family's variable axes and OpenType features underneath.
 *
 * `lhValue`/`setLh` are separate from `controls`/`setControls` rather than
 * reading `controls.lh` directly: the secondary font's rendered line-height
 * is actually driven by the app-wide bodyLineHeight, not its own controls.lh
 * (which exists in state but is silently overridden everywhere it paints),
 * so the caller has to say explicitly which value/setter is the real one.
 *
 * `stacked` lays every section out at once instead of in tabs, for the
 * editor beside the type, which has the height for it. `sizeBase` shows
 * Size as a percentage of that value: the headline scales with the screen,
 * so a pixel figure there would name a size nobody is looking at.
 */
export default function FontControls({ font, controls, setControls, lhValue, setLh, stacked = false, sizeBase }) {
    const set = (patch) => setControls({ ...controls, ...patch });
    const meta = useMemo(() => FONT_METADATA.find(m => m.family === font), [font]);

    // Only offer weights the family actually ships — or, for a family that's
    // variable in weight, the whole continuous range.
    const weights = meta?.weights?.length ? meta.weights : [400];
    const wRange = weightRangeFor(font);
    const axes = axesFor(font).filter(a => a.tag !== 'wght');

    // Keep the selected weight valid when the font changes.
    useEffect(() => {
        if (wRange) {
            const clamped = Math.min(wRange[1], Math.max(wRange[0], controls.weight));
            if (clamped !== controls.weight) setControls({ ...controls, weight: clamped });
            return;
        }
        if (!weights.includes(controls.weight)) {
            const nearest = weights.reduce((best, w) =>
                Math.abs(w - controls.weight) < Math.abs(best - controls.weight) ? w : best
            );
            setControls({ ...controls, weight: nearest });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [font]);

    // Scrubbing fires dozens of changes a second — one event per session is plenty.
    const trackedAxis = useRef(false);
    const setAxis = (tag, value) => {
        setControls({ ...controls, axes: { ...controls.axes, [tag]: value } });
        if (!trackedAxis.current) { trackedAxis.current = true; track('axis'); }
    };

    const toggleFeature = (tag) => {
        const next = !featureEnabled(controls.features, tag);
        setControls({ ...controls, features: { ...controls.features, [tag]: next } });
        track('feature', { tag });
    };

    const changedFeatures = OT_FEATURES.filter(f => featureEnabled(controls.features, f.tag) !== !!f.on).length;

    const [tab, setTab] = useState('basics');
    const changedAxes = axes.filter(a => controls.axes?.[a.tag] !== undefined && controls.axes[a.tag] !== a.def).length;
    const tabs = [
        { id: 'basics', label: 'Basics' },
        ...(axes.length ? [{ id: 'axes', label: 'Axes', badge: changedAxes }] : []),
        { id: 'features', label: 'OpenType', badge: changedFeatures },
    ];
    // A font without axes can't stay on the Axes tab.
    const current = tabs.some(t => t.id === tab) ? tab : 'basics';

    const showing = (id) => (stacked ? tabs.some(t => t.id === id) : current === id);
    const heading = (text) => stacked && <h3 className="text-[12px] font-medium text-foreground pt-1">{text}</h3>;

    return (
        <div className={cn("flex flex-col", stacked ? "gap-2.5" : "gap-3")}>
            {!stacked && <Tabs tabs={tabs} value={current} onChange={setTab} />}

            {showing('basics') && (
            <>
            <div className="grid grid-cols-2 gap-2">
                {sizeBase ? (
                    <ScrubField
                        label="Size"
                        suffix="%"
                        value={Math.round((controls.size / sizeBase) * 100)}
                        min={40} max={400} step={1}
                        sensitivity={2}
                        onChange={(v) => set({ size: Math.round((v / 100) * sizeBase * 100) / 100 })}
                    />
                ) : (
                    <ScrubField
                        label="Size"
                        suffix="px"
                        value={controls.size}
                        min={8} max={200} step={1}
                        sensitivity={3}
                        onChange={(v) => set({ size: v })}
                    />
                )}

                <ScrubField
                    label="Line height"
                    value={lhValue}
                    min={0.6} max={3} step={0.05}
                    precision={2}
                    sensitivity={8}
                    onChange={setLh}
                />

                <div className="col-span-2 flex items-center gap-3">
                    <div className="w-[112px] shrink-0">
                        {wRange ? (
                            <ScrubField
                                label="Weight"
                                value={controls.weight}
                                min={wRange[0]} max={wRange[1]} step={1}
                                sensitivity={0.6}
                                onChange={(v) => setControls({ ...controls, weight: v })}
                            />
                        ) : (
                            <ScrubField
                                label="Weight"
                                values={weights}
                                value={controls.weight}
                                sensitivity={10}
                                disabled={weights.length === 1}
                                onChange={(v) => setControls({ ...controls, weight: v })}
                            />
                        )}
                    </div>
                    {/* Continuous for a variable font; otherwise it stops at each weight the family ships. */}
                    <input
                        type="range"
                        aria-label="Weight slider"
                        aria-valuetext={String(controls.weight)}
                        min={wRange ? wRange[0] : 0}
                        max={wRange ? wRange[1] : Math.max(1, weights.length - 1)}
                        step={1}
                        value={wRange ? controls.weight : Math.max(0, weights.indexOf(controls.weight))}
                        disabled={!wRange && weights.length === 1}
                        title={!wRange && weights.length === 1 ? 'This font comes in one weight' : undefined}
                        onChange={(e) => {
                            const v = Number(e.target.value);
                            set({ weight: wRange ? v : weights[v] });
                        }}
                        // Let go of focus after a drag, so Space is New Pair again.
                        onPointerUp={(e) => e.currentTarget.blur()}
                        className="flex-1 min-w-0 mr-1 h-1.5 accent-[hsl(var(--primary))] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    />
                </div>


                <div className="col-span-2">
                    <ScrubField
                        label="Letter spacing"
                        suffix="em"
                        value={controls.ls}
                        min={-0.15} max={1} step={0.005}
                        precision={3}
                        sensitivity={4}
                        onChange={(v) => set({ ls: v })}
                    />
                </div>
                <div className="col-span-2">
                    <ScrubField
                        label="Word spacing"
                        suffix="em"
                        value={controls.ws ?? 0}
                        min={-0.5} max={2} step={0.01}
                        precision={2}
                        sensitivity={4}
                        onChange={(v) => set({ ws: v || undefined })}
                    />
                </div>
            </div>
            {heading('Style')}
            <StyleControls controls={controls} set={set} hasItalic={meta?.hasItalic} />
            </>
            )}

            {showing('axes') && heading('Variable axes')}
            {showing('axes') && (
                <div className="flex flex-col gap-3">
                    {axes.map(a => {
                        const step = axisStep(a);
                        const value = controls.axes?.[a.tag] ?? a.def;
                        const precision = step < 1 ? (step < 0.1 ? 2 : 1) : 0;
                        return (
                            <label key={a.tag} className="flex flex-col gap-1">
                                <span className="flex items-baseline justify-between gap-2 text-[11px]">
                                    <span className="font-medium text-foreground truncate">
                                        {axisName(a.tag)} <span className="font-mono text-[10px] text-muted-foreground">{a.tag}</span>
                                    </span>
                                    <span className="font-mono tabular-nums text-foreground">{Number(value).toFixed(precision)}</span>
                                </span>
                                <input
                                    type="range"
                                    min={a.min} max={a.max} step={step}
                                    value={value}
                                    onChange={(e) => setAxis(a.tag, Number(e.target.value))}
                                    onDoubleClick={() => setAxis(a.tag, a.def)}
                                    aria-label={axisName(a.tag)}
                                    className="w-full h-1.5 accent-[hsl(var(--primary))] cursor-pointer"
                                />
                            </label>
                        );
                    })}
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                        <span>Double-click a slider to reset it.</span>
                        {changedAxes > 0 && (
                            <button type="button" onClick={() => setControls({ ...controls, axes: {} })} className="flex items-center gap-1 hover:text-foreground">
                                <RotateCcw size={10} /> Reset all
                            </button>
                        )}
                    </div>
                </div>
            )}

            {showing('features') && heading('Kerning & OpenType')}
            {showing('features') && (
                <div className="flex flex-col gap-3">
                    {FEATURE_GROUPS.map(g => (
                        <div key={g.title} className="flex flex-col gap-1.5">
                            <span className="text-[10px] font-medium text-muted-foreground">{g.title}</span>
                            <div className="flex flex-wrap gap-1">
                                {g.tags.map(tag => (
                                    <Toggle key={tag} on={featureEnabled(controls.features, tag)} onClick={() => toggleFeature(tag)} title={`'${tag}'`}>
                                        {FEATURE_BY_TAG[tag].label}
                                    </Toggle>
                                ))}
                            </div>
                        </div>
                    ))}
                    <div className="flex flex-col gap-1.5">
                        <span className="text-[10px] font-medium text-muted-foreground">Stylistic sets</span>
                        <div className="grid grid-cols-5 gap-1">
                            {SETS.map((tag, i) => (
                                <Toggle key={tag} on={featureEnabled(controls.features, tag)} onClick={() => toggleFeature(tag)} title={`'${tag}'`} className="px-0 text-center tabular-nums">
                                    {i + 1}
                                </Toggle>
                            ))}
                        </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground leading-snug">
                        <span>Only features this font includes change anything.</span>
                        {changedFeatures > 0 && (
                            <button type="button" onClick={() => setControls({ ...controls, features: {} })} className="shrink-0 flex items-center gap-1 hover:text-foreground">
                                <RotateCcw size={10} /> Reset
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
