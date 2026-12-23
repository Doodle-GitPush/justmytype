import { useEffect, useRef, useState } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Pause, Play, Download, Loader2, X, RotateCcw } from 'lucide-react';
import { gsap, useGSAP, SplitText, prefersReducedMotion } from '@/lib/gsap';
import { KINETIC_EFFECTS, KINETIC_EFFECT_ORDER, KINETIC_GROUPS, defaultParams, playEffect } from '../lib/kineticEffects';
import { stack, fxStyle, textStyle, setCase } from '../lib/typeStyles';
import { recordVideo, recordGif, snapshotPng, download, videoFormat } from '../lib/motionExport';
import { track } from '../lib/achievements';
import DialSegmented from './dial/DialSegmented';
import DialSelect from './dial/DialSelect';
import DialSlider from './dial/DialSlider';
import FontSection from './FontSection';
import { StudioHeader, StudioPanel, Group, Swatches, Segmented, stageClass, FIELD, PILL } from './studio/StudioUI';
import useElementSize from '../hooks/useElementSize';
import { PALETTES, ASPECTS, ratioOf, fitBox } from '../lib/studio';
import { cn } from '@/lib/utils';

const ALIGNS = [
  { id: 'left', label: 'Align left', Icon: AlignLeft },
  { id: 'center', label: 'Align centre', Icon: AlignCenter },
  { id: 'right', label: 'Align right', Icon: AlignRight },
];

// Speed 1 and big: the stage's own starting point for whichever face.
const startingLook = (font, controls) => ({ font, controls: { ...controls, size: 110, lh: 1.15, color: undefined } });

/**
 * Animate — a full-screen kinetic-typography studio. Pick an effect, tune
 * its parameters and speed, set the type as you would in the editor, choose
 * the colours and canvas shape,
 * then export the motion as video, GIF or a still.
 */
export default function AnimateStudio({ primaryFont, pControls, secondaryFont, sControls, text: initialText, onExit }) {
  const frameRef = useRef(null);
  const wordRef = useRef(null);
  const stageRef = useRef(null);

  const [chosenKey, setStyleKey] = useState('wave');
  // Pointing at an effect in the menu tries it on the stage.
  const [tryKey, setTryKey] = useState(null);
  const styleKey = tryKey ?? chosenKey;
  const [paramsBy, setParamsBy] = useState(() =>
    Object.fromEntries(KINETIC_EFFECT_ORDER.map((k) => [k, defaultParams(k)]))
  );
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(true);
  const [text, setText] = useState(initialText);
  const [role, setRole] = useState('primary');
  // Each face has its own settings here, starting from the editor's, so
  // playing with them doesn't disturb your pair.
  const [looks, setLooks] = useState(() => ({
    primary: startingLook(primaryFont, pControls),
    secondary: startingLook(secondaryFont, sControls),
  }));
  const [align, setAlign] = useState('center');
  const [paletteId, setPaletteId] = useState('theme');
  const [aspect, setAspect] = useState('fit');

  const [format, setFormat] = useState(() => (videoFormat() ? 'video' : 'gif'));
  const [seconds, setSeconds] = useState('loop');
  const [job, setJob] = useState(null); // { progress, label } while exporting
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const { font, controls } = looks[role];
  const setLook = (patch) => setLooks((all) => ({ ...all, [role]: { ...all[role], ...patch } }));
  // Case goes into the letters themselves: they're split up, and CSS would
  // take each one for a word of its own.
  const words = setCase(text, controls.tt);
  const params = paramsBy[styleKey];
  const palette = PALETTES.find((p) => p.id === paletteId) ?? PALETTES[0];
  const reduced = prefersReducedMotion();

  // The frame takes the chosen aspect ratio, as large as the stage allows.
  const box = useElementSize(stageRef);
  const frameSize = (() => {
    if (aspect === 'fit' || !box.w) return { width: '100%', height: '100%' };
    const { w, h } = fitBox(box, ratioOf(aspect));
    return { width: `${w}px`, height: `${h}px` };
  })();

  // Holds whatever the currently-live effect created — not state, since
  // nothing here should re-render off it, just be torn down by it.
  const activeRef = useRef({ tween: null, split: null });
  const [cycle, setCycle] = useState(3); // seconds the effect takes to come round

  const teardown = () => {
    activeRef.current.tween?.kill();
    const word = wordRef.current;
    // Only the props effects set on the word element itself — NOT 'all'.
    // clearProps:'all' would also strip the element's own inline font
    // styles, and React wouldn't reapply them (its virtual DOM didn't
    // change), so the headline would silently fall back to the default font.
    if (word) gsap.set(word, { clearProps: 'transform' });
    activeRef.current.split?.revert();
    activeRef.current = { tween: null, split: null };
  };

  useGSAP(() => {
    if (reduced) return;
    gsap.fromTo(stageRef.current, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' });
  }, []);

  useEffect(() => { track('effect', { id: chosenKey }); }, [chosenKey]);

  useGSAP(
    () => {
      // Tear down explicitly on every entry, not just on exit, so there's
      // never a moment where two effects' tweens share an element.
      teardown();

      const word = wordRef.current;
      if (!word || !word.textContent.trim() || reduced) return;

      // autoSplit re-splits once the webfont swaps in (so the letters are
      // measured in the real face) — each re-split rebuilds the effect.
      const split = SplitText.create(word, {
        // Words too, so a line only ever breaks between them.
        type: 'words,chars',
        autoSplit: true,
        onSplit: (self) => {
          activeRef.current.tween?.kill();
          const tween = playEffect(styleKey, self.chars, word, params, frameRef.current);
          tween.timeScale(speed);
          if (!playing) tween.pause();
          setCycle(tween.cycle);
          activeRef.current.tween = tween;
        },
      });
      activeRef.current.split = split;

      return teardown;
    },
    { dependencies: [styleKey, words, font, align, JSON.stringify([{ ...controls, color: null, op: null }, params, frameSize])], revertOnUpdate: true }
  );

  useEffect(() => { activeRef.current.tween?.timeScale?.(speed); }, [speed]);
  useEffect(() => {
    const t = activeRef.current.tween;
    if (playing) t?.resume?.(); else t?.pause?.();
  }, [playing]);

  // Safety net for unmount (e.g. Back mid-animation).
  useEffect(() => () => { teardown(); abortRef.current?.abort(); }, []);

  const setParam = (key, value) =>
    setParamsBy((all) => ({ ...all, [styleKey]: { ...all[styleKey], [key]: value } }));

  const runExport = async () => {
    setError(null);
    const frame = frameRef.current;
    const player = activeRef.current.tween;
    if (!player) return;
    const getChars = () => [...(activeRef.current.split?.chars ?? []), ...(activeRef.current.tween?.extras ?? [])];
    // A loop is whole cycles, enough of them to be worth watching.
    const once = cycle / speed;
    const length = seconds === 'loop' ? once * Math.ceil((format === 'gif' ? 1 : 3) / once) : seconds;
    const slug = `${font}-${KINETIC_EFFECTS[styleKey].label}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const controller = new AbortController();
    abortRef.current = controller;
    if (format !== 'png') setPlaying(true);

    try {
      if (format === 'png') {
        const blob = await snapshotPng({ frame, getChars });
        download(blob, `${slug}.png`);
      } else if (format === 'gif') {
        setJob({ progress: 0, label: 'Recording GIF' });
        const blob = await recordGif({
          frame, getChars, player, speed, seconds: length, signal: controller.signal,
          onProgress: (p) => setJob({ progress: p, label: 'Recording GIF' }),
        });
        download(blob, `${slug}.gif`);
      } else {
        setJob({ progress: 0, label: 'Recording video' });
        const { blob, ext } = await recordVideo({
          frame, getChars, player, seconds: length, signal: controller.signal,
          onProgress: (p) => setJob({ progress: p, label: 'Recording video' }),
        });
        download(blob, `${slug}.${ext}`);
      }
      track('motion-export');
    } catch (e) {
      if (e?.name !== 'AbortError') setError(e?.message || 'Export failed.');
    } finally {
      setJob(null);
      abortRef.current = null;
      if (format !== 'png') activeRef.current.tween?.resume();
    }
  };

  const fx = fxStyle(font, controls);
  const fxNote = fx.fontVariationSettings || fx.fontFeatureSettings;
  const frameStyle = { background: palette.bg, color: palette.fg, ...frameSize };

  const videoExt = videoFormat()?.ext?.toUpperCase();

  return (
    <div className="fixed inset-0 z-[90] bg-paper text-foreground flex flex-col">
      <StudioHeader title="Animate" subtitle={font} subtitleStyle={{ fontFamily: stack(font) }} onExit={onExit}>
        <button
          onClick={() => setPlaying((v) => !v)}
          aria-label={playing ? 'Pause' : 'Play'}
          className={cn(PILL, 'w-9')}
        >
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
      </StudioHeader>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        <div ref={stageRef} className={`${stageClass} p-3 sm:p-6 flex items-center justify-center overflow-hidden`}>
          <div
            ref={frameRef}
            className="relative overflow-hidden flex items-center justify-center rounded-xl shadow-sm transition-[background-color,color] duration-300"
            style={frameStyle}
          >
            {reduced && (
              <div className="absolute top-3 inset-x-3 text-center text-[12px] opacity-70">
                Animation is off because your system prefers reduced motion.
              </div>
            )}
            <div
              key={`${words}|${font}`}
              ref={wordRef}
              className="relative max-w-[92%] [text-wrap:balance]"
              style={{
                fontFamily: stack(font),
                fontWeight: controls.weight,
                fontSize: `min(${controls.size}px, ${controls.size / 11}vw)`,
                lineHeight: controls.lh,
                textAlign: align,
                letterSpacing: `${controls.ls}em`,
                ...fxStyle(font, controls),
                ...textStyle({ ...controls, tt: undefined, underline: false, strike: false, color: controls.color ?? palette.fg }),
              }}
            >
              {words}
            </div>
          </div>
        </div>

        <StudioPanel
          footer={
            <>
              <div className="flex flex-col gap-1.5">
                <Segmented
                  name="Format"
                  value={format}
                  onChange={setFormat}
                  options={[
                    ...(videoExt ? [{ id: 'video', label: videoExt }] : []),
                    { id: 'gif', label: 'GIF' },
                    { id: 'png', label: 'PNG' },
                  ]}
                />
                {format !== 'png' && (
                  <Segmented
                    name="Length"
                    value={seconds}
                    onChange={setSeconds}
                    options={[{ id: 'loop', label: 'Loop' }, ...[3, 5, 8].map((n) => ({ id: n, label: `${n}s` }))]}
                  />
                )}
              </div>
              {job ? (
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-10 rounded-xl bg-muted overflow-hidden relative">
                    <div className="absolute inset-y-0 left-0 bg-primary/25 transition-[width] duration-150" style={{ width: `${Math.round(job.progress * 100)}%` }} />
                    <div className="relative h-full flex items-center justify-center gap-2 text-[13px] font-medium">
                      <Loader2 size={14} className="animate-spin" /> {job.label} · {Math.round(job.progress * 100)}%
                    </div>
                  </div>
                  <button onClick={() => abortRef.current?.abort()} aria-label="Cancel export" className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center hover:bg-foreground/10">
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={runExport}
                  disabled={reduced && format !== 'png'}
                  className="h-10 rounded-xl bg-primary text-primary-foreground text-[13px] font-semibold flex items-center justify-center gap-2 hover:bg-primary/95 disabled:opacity-50"
                >
                  <Download size={15} /> Export {format === 'video' ? videoExt : format === 'gif' ? 'GIF' : 'PNG'}
                </button>
              )}
              {error && <p className="text-[12px] text-destructive">{error}</p>}
            </>
          }
        >
          <Group title="Effect">
            <DialSelect label="Effect" groups={KINETIC_GROUPS} value={chosenKey} onChange={setStyleKey} onPreview={setTryKey} />
            <p className="px-0.5 pt-0.5 text-[11.5px] leading-snug text-muted-foreground">{KINETIC_EFFECTS[styleKey].hint}.</p>
          </Group>

          <Group
            title={`${KINETIC_EFFECTS[styleKey].label} settings`}
            aside={
              <button
                onClick={() => { setParamsBy((all) => ({ ...all, [styleKey]: defaultParams(styleKey) })); setSpeed(1); }}
                className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
              >
                <RotateCcw size={11} /> Reset
              </button>
            }
          >
            <div className="flex flex-col gap-1.5">
              <DialSlider label="Speed" suffix="×" value={speed} min={0.1} max={4} step={0.05} precision={2} onChange={setSpeed} />
              {KINETIC_EFFECTS[styleKey].params.map(([key, label, min, max, step, , suffix]) => (
                <DialSlider
                  key={`${styleKey}-${key}`}
                  label={label}
                  suffix={suffix}
                  value={params[key]}
                  min={min} max={max} step={step}
                  precision={step < 1 ? (step < 0.01 ? 3 : step < 0.1 ? 2 : 1) : 0}
                  onChange={(v) => setParam(key, v)}
                />
              ))}
              {(KINETIC_EFFECTS[styleKey].choices ?? []).map(([key, label, options]) => (
                <DialSegmented
                  key={`${styleKey}-${key}`}
                  label={label}
                  wide
                  options={options.map(([id, name]) => ({ id, label: name }))}
                  value={params[key]}
                  onChange={(v) => setParam(key, v)}
                />
              ))}
            </div>
          </Group>

          <Group title="Text">
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} aria-label="Animated text" className={cn(FIELD, 'resize-none py-2')} />
            <DialSegmented label="Align" options={ALIGNS} value={align} onChange={setAlign} />
          </Group>

          <Group title="Look">
            <Swatches palettes={PALETTES} value={paletteId} onChange={setPaletteId} />
            <Segmented value={aspect} onChange={setAspect} options={ASPECTS} />
          </Group>

          <Group
            title="Type"
            aside={
              <button
                onClick={() => setLook(role === 'primary' ? startingLook(primaryFont, pControls) : startingLook(secondaryFont, sControls))}
                className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
              >
                <RotateCcw size={11} /> Reset
              </button>
            }
          >
            <Segmented
              name="Face"
              value={role}
              onChange={setRole}
              options={['primary', 'secondary'].map((id) => ({ id, label: looks[id].font, style: { fontFamily: stack(looks[id].font) } }))}
            />
            <FontSection
              key={role}
              font={font}
              setFont={(next) => setLook({ font: next })}
              controls={controls}
              setControls={(next) => setLook({ controls: next })}
              lhValue={controls.lh}
              setLh={(lh) => setLook({ controls: { ...controls, lh } })}
              sizeMax={260}
              lines={false}
            />
            {fxNote && <p className="px-0.5 text-[11px] leading-snug text-muted-foreground">Exports can’t carry variable axes (other than weight) or OpenType features; they fall back to the font’s own shapes.</p>}
          </Group>
        </StudioPanel>
      </div>
    </div>
  );
}
