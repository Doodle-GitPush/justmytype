import { useEffect, useMemo, useRef, useState } from 'react';
import { CaseLower, CaseSensitive, CaseUpper, Italic, Minus, RotateCcw, Strikethrough, Underline } from 'lucide-react';
import { FONT_METADATA } from '../data/fonts';
import { axesFor, axisName, weightRangeFor, OT_FEATURES, featureEnabled } from '../lib/typeStyles';
import { track } from '../lib/achievements';
import DialColor from './dial/DialColor';
import DialSegmented from './dial/DialSegmented';
import DialSlider from './dial/DialSlider';
import DialSwitch from './dial/DialSwitch';
import DialToggles from './dial/DialToggles';
import { cn } from "@/lib/utils";

// How the OpenType toggles are grouped in the panel.
const FEATURE_GROUPS = [
    { title: 'Ligatures & kerning', tags: ['kern', 'liga', 'calt', 'dlig'] },
    { title: 'Letterforms', tags: ['swsh', 'salt', 'smcp', 'c2sc', 'case'] },
    { title: 'Numbers', tags: ['onum', 'lnum', 'tnum', 'frac', 'zero'] },
];
const SETS = ['ss01', 'ss02', 'ss03', 'ss04', 'ss05'];
const FEATURE_BY_TAG = Object.fromEntries(OT_FEATURES.map(f => [f.tag, f]));

const HUNDREDS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

const CASE_OPTIONS = [
    { id: undefined, label: 'As typed', Icon: Minus },
    { id: 'uppercase', label: 'UPPERCASE', Icon: CaseUpper },
    { id: 'lowercase', label: 'lowercase', Icon: CaseLower },
    { id: 'capitalize', label: 'Capitalise Each Word', Icon: CaseSensitive },
];

/** Case, italic, underline, strikethrough, colour, opacity and outline. */
function StyleControls({ controls, set, hasItalic }) {
    const flip = (key) => () => set({ [key]: !controls[key] });
    return (
        <div className="flex flex-col gap-1.5">
            <DialSegmented label="Case" options={CASE_OPTIONS} value={controls.tt} onChange={(tt) => set({ tt })} />
            <DialToggles
                label="Style"
                options={[
                    { id: 'italic', label: 'Italic', title: hasItalic ? 'Italic' : 'Italic — this font has none, so it’s slanted', Icon: Italic, on: controls.italic, onToggle: flip('italic') },
                    { id: 'underline', label: 'Underline', Icon: Underline, on: controls.underline, onToggle: flip('underline') },
                    { id: 'strike', label: 'Strikethrough', Icon: Strikethrough, on: controls.strike, onToggle: flip('strike') },
                ]}
            />
            <DialColor label="Colour" value={controls.color} alpha={controls.op ?? 1} onChange={(color) => set({ color })} />
            <DialSlider label="Opacity" suffix="%" value={Math.round((controls.op ?? 1) * 100)} min={5} max={100} onChange={(v) => set({ op: v >= 100 ? undefined : v / 100 })} />
            <DialSlider label="Outline" suffix="px" value={controls.outline ?? 0} min={0} max={8} step={0.1} precision={1} onChange={(v) => set({ outline: v || undefined })} />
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
 * Size, weight, spacing and style for one font, as DialKit-style sliders —
 * drag anywhere on the row, or click the number and type — plus the family's variable axes and OpenType features underneath.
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
            {!stacked && <DialSegmented tabs name="Settings" options={tabs} value={current} onChange={setTab} />}

            {showing('basics') && (
            <>
            <div className="flex flex-col gap-1.5">
                {sizeBase ? (
                    <DialSlider
                        label="Size"
                        suffix="%"
                        value={Math.round((controls.size / sizeBase) * 100)}
                        min={40} max={400}
                        onChange={(v) => set({ size: Math.round((v / 100) * sizeBase * 100) / 100 })}
                    />
                ) : (
                    <DialSlider
                        label="Size"
                        suffix="px"
                        value={controls.size}
                        min={8} max={96} inputMax={200}
                        onChange={(v) => set({ size: v })}
                    />
                )}
                {/* Continuous for a variable font; otherwise it stops at each weight the family ships. */}
                <DialSlider
                    label="Weight"
                    value={controls.weight}
                    {...(wRange
                        ? { min: wRange[0], max: wRange[1], marks: HUNDREDS }
                        : { values: weights, disabled: weights.length === 1 })}
                    onChange={(v) => set({ weight: v })}
                />
                <DialSlider label="Line height" value={lhValue} min={0.6} max={3} step={0.05} precision={2} onChange={setLh} />
                <DialSlider label="Letter spacing" suffix="em" value={controls.ls} min={-0.15} max={0.5} inputMax={1} step={0.005} precision={3} onChange={(v) => set({ ls: v })} />
                <DialSlider label="Word spacing" suffix="em" value={controls.ws ?? 0} min={-0.5} max={2} step={0.01} precision={2} onChange={(v) => set({ ws: v || undefined })} />
            </div>
            {heading('Appearance')}
            <StyleControls controls={controls} set={set} hasItalic={meta?.hasItalic} />
            </>
            )}

            {showing('axes') && heading('Variable axes')}
            {showing('axes') && (
                <div className="flex flex-col gap-1.5">
                    {axes.map(a => {
                        const step = axisStep(a);
                        const value = controls.axes?.[a.tag] ?? a.def;
                        const precision = step < 1 ? (step < 0.1 ? 2 : 1) : 0;
                        return (
                            <DialSlider
                                key={a.tag}
                                label={axisName(a.tag)}
                                value={value}
                                min={a.min} max={a.max} step={step} precision={precision}
                                defaultValue={a.def}
                                onChange={(v) => setAxis(a.tag, v)}
                            />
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
                            <span className="dial-row text-[10px] font-medium text-muted-foreground">{g.title}</span>
                            <div className="grid grid-cols-2 gap-1.5">
                                {g.tags.map(tag => (
                                    <DialSwitch key={tag} label={FEATURE_BY_TAG[tag].label} title={`'${tag}'`} on={featureEnabled(controls.features, tag)} onToggle={() => toggleFeature(tag)} />
                                ))}
                            </div>
                        </div>
                    ))}
                    <DialToggles
                        label="Stylistic sets"
                        options={SETS.map((tag, i) => ({
                            id: tag, label: `Stylistic set ${i + 1}`, title: `'${tag}'`, text: i + 1,
                            on: featureEnabled(controls.features, tag), onToggle: () => toggleFeature(tag),
                        }))}
                    />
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
