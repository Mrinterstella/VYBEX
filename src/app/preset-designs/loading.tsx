export default function PresetDesignsLoading() {
  return (
    <div className="min-h-screen vx-bg-lookbook py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border-light pb-6">
          <div className="space-y-2">
            <div className="h-3 w-44 rounded bg-stone-200 animate-pulse" />
            <div className="h-10 w-64 rounded bg-stone-200 animate-pulse" />
            <div className="h-4 w-96 max-w-full rounded bg-stone-200 animate-pulse" />
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-24 rounded-lg bg-stone-200 animate-pulse" />
            <div className="h-9 w-28 rounded-lg bg-stone-200 animate-pulse" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-border-light p-4 bg-white space-y-3"
            >
              <div className="aspect-[4/4.2] rounded-xl bg-stone-100 animate-pulse" />
              <div className="h-3 w-28 rounded bg-stone-200 animate-pulse" />
              <div className="h-5 w-40 rounded bg-stone-200 animate-pulse" />
              <div className="h-10 rounded-xl bg-stone-100 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
