export default function ReviewOrderLoading() {
  return (
    <div className="vx-bg-gallery min-h-screen py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="space-y-2 border-b border-border-light pb-6">
          <div className="h-3 w-36 rounded bg-stone-200 animate-pulse" />
          <div className="h-10 w-80 max-w-full rounded bg-stone-200 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-[440px] bg-white border border-border-light animate-pulse" />
          <div className="lg:col-span-5 space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 rounded-xl bg-white border border-border-light animate-pulse"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
