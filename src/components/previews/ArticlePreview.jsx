import { useRef, useState } from 'react';
import { Bookmark, Heart, MessageCircle } from 'lucide-react';
import inesFace from '../../assets/art/face-ines.webp';
import nellFace from '../../assets/art/face-nell.webp';
import tomFace from '../../assets/art/face-tom.webp';
import dog from '../../assets/art/sleeping-dog.webp';
import twilight from '../../assets/art/twilight.webp';
import { SAMPLE } from '../../data/content';
import { STORY } from '../../data/story';
import { useTypeReveal, useSoftReveal } from '../../hooks/useTypeReveal';
import { pageType } from '../../lib/pageType';
import { prefersReducedMotion } from '@/lib/gsap';
import { cn } from '@/lib/utils';
import { letGo } from '../dial/row';

const FACES = { tom: tomFace, ines: inesFace };
// [longer than, smallest px, vw, largest px]: a post's headline, not a poster's.
const HEADLINE = [[110, 25, 3, 34], [60, 28, 3.4, 40], [0, 32, 3.8, 46]];
const FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card';

const count = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : n);

const Face = ({ src, className }) => <img src={src} alt="" className={cn('shrink-0 rounded-full object-cover', className)} />;

/** Subscribe and follow: they remember, for as long as you're here. */
function Pill({ on, onClick, labels, quiet, style, className }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={(e) => { onClick(); letGo(e); }}
      className={cn('shrink-0 h-9 px-4 rounded-full text-[14px] transition-colors', FOCUS, on || quiet ? 'border border-foreground/25 text-foreground hover:border-foreground' : 'bg-foreground text-background hover:bg-foreground/85', className)}
      style={style}
    >
      {labels[on ? 1 : 0]}
    </button>
  );
}

function Actions({ liked, onLike, saved, onSave, onReplies, style, className }) {
  const item = cn('flex items-center gap-2 h-9 rounded-full transition-colors hover:text-foreground', FOCUS);
  return (
    <div className={cn('flex items-center gap-6 h-[52px] border-y border-border text-[14px] text-muted-foreground', className)} style={style}>
      <button type="button" aria-pressed={liked} aria-label="Like" onClick={(e) => { onLike(); letGo(e); }} className={cn(item, liked && 'text-[#e0245e] hover:text-[#e0245e]')}>
        <Heart size={19} strokeWidth={1.7} className={cn('transition-transform duration-200', liked && 'fill-current scale-110')} /> <span className="tabular-nums">{liked ? (STORY.likes + 1).toLocaleString('en-GB') : count(STORY.likes)}</span>
      </button>
      <button type="button" aria-label="Go to comments" onClick={(e) => { onReplies(); letGo(e); }} className={item}>
        <MessageCircle size={19} strokeWidth={1.7} /> <span className="tabular-nums">{STORY.replies}</span>
      </button>
      <button type="button" aria-pressed={saved} aria-label="Save for later" onClick={(e) => { onSave(); letGo(e); }} className={cn(item, 'ml-auto', saved && 'text-foreground')}>
        <Bookmark size={19} strokeWidth={1.7} className={cn(saved && 'fill-current')} />
      </button>
    </div>
  );
}

function Picture({ src, alt, ratio, children, style, className }) {
  return (
    <figure data-reveal className={className}>
      <img src={src} alt={alt} className={cn('w-full object-cover rounded-[4px] bg-muted', ratio)} />
      <figcaption className="mt-3 text-center text-[13.5px] leading-snug text-muted-foreground [text-wrap:balance]" style={style}>{children}</figcaption>
    </figure>
  );
}

/**
 * The pair as a post on somebody's blog: one narrow column, a cover, a byline
 * and comments, with a story worth reading. Nothing here is about type; the
 * type just has to do its job.
 */
export default function ArticlePreview({ pStyle, sStyle, pControls, sControls, bodyLineHeight, text, lead, revealKey }) {
  // Deliberately not keyed on `text`: re-splitting on every keystroke would
  // replay the reveal while the user is still typing. The heading's `key`
  // keeps the DOM correct; the animation only replays on a new pairing.
  const headingRef = useTypeReveal({ type: 'lines', animate: 'lines', stagger: 0.09, deps: [revealKey] });
  const pageRef = useSoftReveal({ deps: [revealKey], delay: 0.15 });
  const commentsRef = useRef(null);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [follows, setFollows] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const { display, copy, label, headline } = pageType({ pStyle, sStyle, pControls, sControls, bodyLineHeight });
  const { opening, notebook, ending } = STORY;
  const prose = copy(20, 1.6);
  // Quieter lines are grey until you choose a colour of your own.
  const quiet = (size, lh) => ({ ...copy(size, lh), color: sControls.color ? sStyle.color : undefined });
  const medium = { ...label, fontWeight: Math.max(500, Number(sStyle.fontWeight) || 500) };
  const heading = display('clamp(22px, 2.2vw, 27px)', 1.2);
  const subscribe = <Pill on={subscribed} onClick={() => setSubscribed((v) => !v)} labels={['Subscribe', 'Subscribed']} style={medium} />;
  const actions = {
    liked, saved, style: label, onLike: () => setLiked((v) => !v), onSave: () => setSaved((v) => !v),
    onReplies: () => commentsRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' }),
  };

  return (
    <article ref={pageRef} className="w-full max-w-[1120px] mx-auto my-2 lg:mb-24 rounded-[24px] lg:rounded-[28px] border border-border bg-card text-foreground overflow-hidden">
      {/* Whose blog it is */}
      <div className="flex items-center justify-between gap-4 h-[60px] px-5 lg:px-8 border-b border-border">
        <span className="flex items-center gap-2.5 min-w-0 text-[17px]" style={{ ...display(17, 1.2) }}>
          <span aria-hidden="true" className="shrink-0 w-7 h-7 rounded-[7px] bg-[#1f5c3a]" /><span className="truncate">{STORY.publication}</span>
        </span>
        {subscribe}
      </div>

      <div className="mx-auto max-w-[680px] px-5 lg:px-0 pt-9 lg:pt-14">
        <h1 key={text} ref={headingRef} className="[overflow-wrap:anywhere]" style={display(headline(text, HEADLINE), 1.14)}>{text}</h1>
        <p data-reveal className="mt-3 lg:mt-4 text-muted-foreground [text-wrap:pretty] max-lg:!text-[18px]" style={quiet(22, 1.4)}>{lead === SAMPLE.lead ? STORY.deck : lead}</p>

        <div data-reveal className="mt-7 flex items-center gap-3 text-[14.5px] leading-snug" style={label}>
          <Face src={nellFace} className="w-11 h-11" />
          <div className="min-w-0 flex-1">
            <div style={medium}>{STORY.author}</div>
            <div className="text-[13.5px] text-muted-foreground">{STORY.meta}</div>
          </div>
          <Pill quiet on={follows} onClick={() => setFollows((v) => !v)} labels={['Follow', 'Following']} style={medium} />
        </div>
        <Actions {...actions} className="mt-7" />
      </div>

      <Picture src={twilight} alt="A red and gold sunset over a dark lake and hills" ratio="aspect-[16/10] lg:aspect-[16/9]" style={label} className="mx-auto max-w-[880px] px-5 mt-8 lg:mt-10">
        The view from my kitchen, give or take. <em>Twilight in the Wilderness</em>, Frederic Edwin Church, 1860
      </Picture>

      <div className="mx-auto max-w-[680px] px-5 lg:px-0 pt-9 lg:pt-12 pb-12 lg:pb-16 [&_p]:[text-wrap:pretty]">
        <div className="flex flex-col gap-[1.35em] max-lg:!text-[18px]" style={prose}>
          <p>{opening.before}</p>
          <p>{opening.lead}<mark className="text-inherit bg-[#d9f2dd] dark:bg-[#1f4a30] [box-decoration-break:clone]">{opening.marked}</mark></p>
          <p>{opening.after}</p>

          <h2 className="mt-[0.7em] -mb-[0.6em]" style={heading}>{notebook.title}</h2>
          <p>{notebook.text}</p>
          <ul className="list-disc pl-[1.3em] flex flex-col gap-[0.55em] marker:text-foreground/50">
            {notebook.points.map((point) => <li key={point} className="pl-[0.3em]">{point}</li>)}
          </ul>
          <p>{notebook.after}</p>
        </div>

        <Picture src={dog} alt="A ginger dog asleep on a workshop floor" ratio="aspect-[3/2]" style={label} className="my-10 lg:my-12">
          Biscuit, on duty. From <em>A Builder of Boats</em>, John George Brown, about 1904
        </Picture>

        <blockquote data-reveal className="my-10 lg:my-12 pl-5 lg:pl-7 border-l-[3px] border-foreground">
          <p style={display('clamp(21px, 2.1vw, 27px)', 1.34)}>{STORY.quote}</p>
        </blockquote>

        <div className="flex flex-col gap-[1.35em] max-lg:!text-[18px]" style={prose}>
          <h2 className="-mb-[0.6em]" style={heading}>{ending.title}</h2>
          {ending.text.map((p) => <p key={p}>{p}</p>)}
        </div>

        <ul aria-label="Topics" className="mt-10 flex flex-wrap gap-2 text-[14px]" style={label}>
          {STORY.tags.map((t) => <li key={t} className="h-9 px-4 rounded-full bg-muted flex items-center text-foreground/80">{t}</li>)}
        </ul>
        <Actions {...actions} className="mt-7" />

        {/* Who wrote it, and more of the same */}
        <section className="mt-9 lg:mt-10 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
          <Face src={nellFace} className="w-16 h-16" />
          <div className="flex-1 min-w-0">
            <h2 className="text-[19px]" style={display(19, 1.25)}>{STORY.publication}</h2>
            <p className="mt-1 text-foreground/70" style={quiet(15.5, 1.5)}>{STORY.about}</p>
          </div>
          <div>{subscribe}</div>
        </section>

        <section ref={commentsRef} aria-label="Comments" className="mt-9 lg:mt-10 pt-8 border-t border-border scroll-mt-4">
          <h2 style={display(21, 1.25)}>{STORY.replies} comments</h2>
          <ul className="mt-6 flex flex-col gap-7">
            {STORY.comments.map((c) => (
              <li key={c.id} className="flex gap-3.5">
                <Face src={FACES[c.id]} className="w-9 h-9" />
                <div className="min-w-0">
                  <div className="text-[14px] leading-snug" style={label}><span style={medium}>{c.name}</span> <span className="text-muted-foreground">· {c.when}</span></div>
                  <p className="mt-1.5" style={copy(16, 1.5)}>{c.text}</p>
                  <div className="mt-2 flex items-center gap-1.5 text-[13px] text-muted-foreground tabular-nums" style={label}><Heart size={14} strokeWidth={1.8} /> {c.likes}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  );
}
