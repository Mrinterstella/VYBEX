import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] vx-bg-gallery flex items-center justify-center px-4 text-vx-ink">
      <div className="max-w-md w-full border border-vx-border-strong bg-vx-surface rounded-[var(--vx-radius)] p-8 text-center space-y-5 shadow-editorial">
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-muted">
          Error 404
        </div>
        <h1 className="font-display text-4xl font-bold text-vx-heading">
          Page Not Found
        </h1>
        <p className="text-sm text-vx-muted">
          The page or garment route you requested does not exist or may have moved.
        </p>
        <div className="flex flex-wrap gap-3 justify-center pt-2">
          <Link
            href="/"
            className="px-5 py-3 border border-vx-border-strong font-mono text-xs uppercase tracking-wider text-vx-ink rounded-[var(--vx-radius)] hover:bg-vx-surface-2 transition-colors"
          >
            Home
          </Link>
          <Link
            href="/shop"
            className="px-5 py-3 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-wider rounded-[var(--vx-radius)] hover:opacity-90 transition-opacity"
          >
            Browse Shop
          </Link>
        </div>
      </div>
    </div>
  );
}
