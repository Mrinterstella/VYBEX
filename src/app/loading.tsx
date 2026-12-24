export default function Loading() {
  return (
    <div
      className="min-h-[60vh] flex flex-col items-center justify-center gap-3 px-4"
      role="status"
      aria-label="Loading page"
    >
      <div className="h-9 w-9 rounded-full border-2 border-obsidian border-t-transparent animate-spin" />
      <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-steel">
        Loading VYBEX…
      </span>
    </div>
  );
}
