import { useEffect, useState } from 'react';
import { STUDIO_ITEMS } from '../lib/studioCatalog';
import { prefersReducedMotion } from '@/lib/gsap';

const CYCLE_MS = 3200;

/**
 * The Studio pill in the dock. It opens the Studio home directly; its
 * icon rolls through what's inside (Animate, Poster, Lab, the games), and
 * the tooltip names the current one. Under reduced motion it stays put.
 */
export default function StudioLauncher({ onOpen }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || prefersReducedMotion()) return;
    const t = setInterval(() => setI((n) => (n + 1) % STUDIO_ITEMS.length), CYCLE_MS);
    return () => clearInterval(t);
  }, [paused]);

  const item = STUDIO_ITEMS[i];
  const Icon = item.icon;

  return (
    <button
      onClick={() => onOpen('create')}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Open the studio — animate, make posters and play with this pair"
      title={item.teaser}
      /* Same shape as Typeface beside it: a white pill with its icon in a
         black disc. The icon rolls through what's inside. */
      className="group shrink-0 flex items-center gap-2.5 h-[46px] pl-1.5 pr-1.5 sm:pr-5 rounded-full bg-card text-foreground border border-border transition-all hover:border-foreground/30 active:scale-95"
    >
      <span className="w-[34px] h-[34px] shrink-0 rounded-full bg-foreground text-background flex items-center justify-center overflow-hidden">
        <Icon key={item.id} size={16} className="motion-safe:animate-[jmt-roll-in_280ms_ease-out]" />
      </span>
      <span className="hidden sm:inline text-[15px] font-semibold">Studio</span>
    </button>
  );
}
