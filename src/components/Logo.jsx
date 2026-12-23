/**
 * The mark and wordmark: the favicon's J in a disc, drawn in the text
 * colour like the rest of the chrome, beside the name as the loading
 * screen types it. Pressing it goes home, to Focus.
 */
export default function Logo({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="JustMyType — home"
      className="flex items-center gap-2 h-8 rounded-full font-sans text-[15px] tracking-tight text-foreground transition-opacity hover:opacity-70"
    >
      <span aria-hidden="true" className="w-7 h-7 shrink-0 rounded-full bg-foreground text-background flex items-center justify-center text-[16px] font-medium leading-none">J</span>
      <span aria-hidden="true"><span className="font-medium">JustMy</span><span className="font-bold">Type</span></span>
    </button>
  );
}
