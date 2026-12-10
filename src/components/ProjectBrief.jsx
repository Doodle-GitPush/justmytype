import { useState } from 'react';
import { ArrowUpRight, Check, Copy, Sparkles } from 'lucide-react';
import { FONT_METADATA } from '../data/fonts';
import { loadFont } from '../lib/fontLoader';
import { MOODS } from '../lib/pairing';
import { PROJECTS, LANGUAGES, recommendPairs, agentHandoff } from '../lib/recommendations.mjs';

export default function ProjectBrief({ open, setOpen, mood, setMood, pool, primaryFont, secondaryFont, primaryLocked, secondaryLocked, onApply, onMotion }) {
  const [brief, setBrief] = useState('');
  const [project, setProject] = useState('website');
  const [language, setLanguage] = useState('latin');
  const [results, setResults] = useState(null);
  const [copied, setCopied] = useState(null);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const invalidate = () => { setResults(null); setCopied(null); setError(''); };
  const findMatches = e => {
    e.preventDefault();
    const pairs = recommendPairs(FONT_METADATA.filter(f => f.family !== 'Wanted Sans'), {
      brief, project, language, mood, pool,
      lockedHeading: primaryLocked ? primaryFont : undefined,
      lockedBody: secondaryLocked ? secondaryFont : undefined,
    });
    pairs.forEach(p => { loadFont(p.heading); loadFont(p.body); });
    setResults(pairs); setSearched(true); setError(''); setCopied(null);
  };
  // Recompute only on submit; never show stale matches after filters or locks change.
  const signature = JSON.stringify([pool, primaryLocked ? primaryFont : null, secondaryLocked ? secondaryFont : null, mood]);
  const [resultSignature, setResultSignature] = useState(null);
  const visible = resultSignature === signature ? results : null;
  const copy = async (pair, index) => {
    try { await navigator.clipboard.writeText(JSON.stringify(agentHandoff(pair), null, 2)); setCopied(index); setError(''); }
    catch { setError('Clipboard unavailable. Use the local agent CLI to get the same JSON.'); }
  };
  const field = 'w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-primary';
  return (
    <aside aria-label="Font matchmaker" className="project-brief shrink-0 border-b lg:border-b-0 lg:border-r border-border bg-background px-6 py-7 lg:fixed lg:inset-y-0 lg:left-0 lg:w-[340px] lg:overflow-y-auto z-40">
      <a href="/" className="text-xl font-bold tracking-tight">justmytype<span className="text-primary">.</span></a>
      <button className="lg:hidden float-right text-sm text-primary py-1" aria-expanded={open} aria-controls="project-brief-fields" onClick={() => setOpen(!open)}>{open ? 'Hide brief' : 'Edit brief'}</button>
      <div id="project-brief-fields" className={open ? '' : 'hidden lg:block'}>
      <div className="mt-8 mb-6">
        <p className="text-xs uppercase tracking-[0.18em] font-semibold text-primary mb-2">The font matchmaker</p>
        <h1 className="text-3xl font-medium tracking-tight leading-tight">Good type starts<br />with your idea.</h1>
        <p className="text-sm text-muted-foreground leading-relaxed mt-3">Tell us what you’re designing. Find two voices that work together.</p>
      </div>
      <form onSubmit={e => { findMatches(e); setResultSignature(signature); }} className="space-y-4">
        <label className="block text-sm font-medium">Your project brief
          <textarea maxLength={1000} rows={3} value={brief} onChange={e => { setBrief(e.target.value); invalidate(); }} placeholder="A warm, editorial website for an independent architecture studio…" className={`${field} mt-2 resize-y`} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-medium">Designing for
            <select className={`${field} mt-2 capitalize`} value={project} onChange={e => { setProject(e.target.value); invalidate(); }}>{PROJECTS.map(p => <option key={p} value={p}>{p}</option>)}</select>
          </label>
          <label className="text-sm font-medium">Language subset
            <select className={`${field} mt-2 capitalize`} value={language} onChange={e => { setLanguage(e.target.value); invalidate(); }}>{LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}</select>
          </label>
        </div>
        <fieldset>
          <legend className="text-sm font-medium mb-2">Creative direction</legend>
          <div className="flex flex-wrap gap-1.5">{MOODS.map(m => <button key={m.id} type="button" aria-pressed={mood === m.id} onClick={() => { setMood(m.id); invalidate(); }} className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${mood === m.id ? 'bg-foreground text-background border-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}>{m.id === 'any' ? 'From brief' : m.label}</button>)}</div>
        </fieldset>
        <button className="w-full rounded-xl bg-primary text-primary-foreground py-3 px-4 text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90"><Sparkles size={16} />Find my font pairs</button>
        <p className="text-xs leading-relaxed text-muted-foreground">Uses font metadata and brief keywords. Filters and locks are respected. Language subsets don’t guarantee every character.</p>
      </form>
      <section aria-label="Recommended font pairs" aria-live="polite" className="mt-7">
        {visible && <div className="flex justify-between text-xs text-muted-foreground border-b border-border pb-3"><span>YOUR SHORTLIST</span><span>{visible.length} matches</span></div>}
        {visible?.length === 0 && <p className="text-sm leading-relaxed py-4">No pairs meet these requirements. Try another language, unlock a font, or clear filters in Tune.</p>}
        {!visible && searched && <p className="text-sm text-muted-foreground">Requirements changed. Find pairs to refresh your shortlist.</p>}
        {visible?.map((p, i) => {
          const selected = p.heading === primaryFont && p.body === secondaryFont;
          return <article key={`${p.heading}|${p.body}`} className="py-5 border-b border-border">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-2"><span>0{i + 1} / {p.requirements.mood === 'any' ? project : p.requirements.mood}</span>{selected && <span className="text-primary flex items-center gap-1"><Check size={12} />In preview</span>}</div>
            <h2 style={{ fontFamily: `'${p.heading}', serif` }} className="text-2xl leading-tight">{p.heading}</h2>
            <p style={{ fontFamily: `'${p.body}', sans-serif` }} className="text-sm mt-1">Paired with {p.body}</p>
            <p className="text-xs leading-relaxed text-muted-foreground mt-3">{p.reasons.slice(0, 3).join(' ')}</p>
            <div className="flex items-center gap-4 mt-3">
              <button onClick={() => { onApply(p); if (window.innerWidth < 1024) { setOpen(false); setTimeout(() => document.getElementById('jmt-preview-area')?.scrollIntoView({ block: 'start' }), 50); } }} className="text-sm font-semibold text-primary flex items-center gap-1">Preview pair <ArrowUpRight size={14} /></button>
              <button onClick={() => copy(p, i)} className="text-xs text-muted-foreground flex items-center gap-1" aria-label={`Copy agent JSON for ${p.heading} and ${p.body}`}>{copied === i ? <Check size={13} /> : <Copy size={13} />}{copied === i ? 'Copied' : 'Agent JSON'}</button>
            </div>
          </article>;
        })}
        {error && <p role="alert" className="text-sm text-destructive mt-3">{error}</p>}
      </section>
      <div className="mt-7 pt-5 border-t border-border">
        <button onClick={onMotion} className="text-sm font-medium flex items-center justify-between w-full">Bring your pair to life <ArrowUpRight size={16} /></button>
        <p className="text-xs text-muted-foreground mt-1">Open the existing motion studio with your fonts.</p>
      </div>
      </div>
    </aside>
  );
}
