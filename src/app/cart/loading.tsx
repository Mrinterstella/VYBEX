export default function CartLoading() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="h-10 w-48 rounded bg-stone-200 animate-pulse" />
      <div className="h-[380px] rounded-2xl bg-white border border-border-light animate-pulse" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="h-32 bg-white border border-border-light animate-pulse" />
          <div className="h-32 bg-white border border-border-light animate-pulse" />
        </div>
        <div className="h-64 bg-white border border-border-light animate-pulse" />
      </div>
    </div>
  );
}
