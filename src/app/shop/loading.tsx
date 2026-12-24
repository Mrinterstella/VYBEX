export default function ShopLoading() {
  return (
    <div className="min-h-screen vx-bg-gallery py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="space-y-2 border-b border-border-light pb-6">
          <div className="h-3 w-36 rounded bg-stone-200 animate-pulse" />
          <div className="h-10 w-72 rounded bg-stone-200 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white border border-border-light p-4 space-y-3 shadow-editorial"
            >
              <div className="aspect-[4/5] bg-stone-100 animate-pulse" />
              <div className="h-4 w-2/3 rounded bg-stone-200 animate-pulse" />
              <div className="h-3 w-1/2 rounded bg-stone-200 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
