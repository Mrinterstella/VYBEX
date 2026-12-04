import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] bg-off-white flex items-center justify-center px-4">
      <div className="max-w-md w-full border border-obsidian bg-white p-8 text-center space-y-5">
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-ash">
          Error 404
        </div>
        <h1 className="font-display text-4xl font-bold text-obsidian">
          Page Not Found
        </h1>
        <p className="text-sm text-ash">
          The page or garment route you requested does not exist or may have moved.
        </p>
        <div className="flex flex-wrap gap-3 justify-center pt-2">
          <Link
            href="/"
            className="px-5 py-3 border border-obsidian font-mono text-xs uppercase tracking-wider text-obsidian hover:bg-off-white"
          >
            Home
          </Link>
          <Link
            href="/shop"
            className="px-5 py-3 bg-obsidian text-acid-lime font-mono text-xs uppercase tracking-wider hover:bg-charcoal"
          >
            Browse Shop
          </Link>
        </div>
      </div>
    </div>
  );
}
