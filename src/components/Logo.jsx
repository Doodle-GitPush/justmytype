/**
 * The logo is just the name, set as the loading screen types it.
 * Pressing it goes home, to Focus.
 */
export default function Logo({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="JustMyType — home"
      className="flex items-center h-8 font-sans text-[15px] tracking-tight text-foreground transition-opacity hover:opacity-70"
    >
      <span aria-hidden="true"><span className="font-medium">JustMy</span><span className="font-bold">Type</span></span>
    </button>
  );
}
