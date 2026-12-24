export default function MyClosetLoading() {
  return (
    <div className="min-h-screen vx-bg-archive">
      <div className="bg-gradient-to-r from-[#111318] via-[#1A1D24] to-[#111318] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-3 w-36 rounded bg-white/15 animate-pulse" />
            <div className="h-9 w-56 rounded bg-white/20 animate-pulse" />
          </div>
          <div className="h-10 w-36 rounded-xl bg-white/20 animate-pulse" />
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="h-16 rounded-2xl bg-white border border-border-light animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white border border-border-light rounded-2xl overflow-hidden p-4 space-y-3"
            >
              <div className="h-56 rounded-xl bg-stone-100 animate-pulse" />
              <div className="h-5 w-44 rounded bg-stone-200 animate-pulse" />
              <div className="h-9 rounded-lg bg-stone-100 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
