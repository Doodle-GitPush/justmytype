/** The shape every dial control shares with DialSlider. `dial-row` is a hook for entrances, not a style. */
export const ROW = 'dial-row h-9 rounded-xl bg-muted text-[12px] font-medium';
export const FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground/60';

/** After a mouse press let go of focus, so Space is New Pair again. */
export const letGo = (e) => { if (e.detail > 0) e.currentTarget.blur(); };
