export default function AppLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="space-y-2 border-b border-line pb-5">
        <div className="h-6 w-48 animate-pulse rounded-sm bg-line" />
        <div className="h-3.5 w-80 animate-pulse rounded-sm bg-line/70" />
      </div>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="bg-surface px-4 py-3">
            <div className="h-2.5 w-20 animate-pulse rounded-sm bg-line" />
            <div className="mt-2 h-5 w-12 animate-pulse rounded-sm bg-line/80" />
          </div>
        ))}
      </div>
      <div className="rounded-md border border-line bg-surface">
        <div className="border-b border-line px-4 py-3">
          <div className="h-3.5 w-32 animate-pulse rounded-sm bg-line" />
        </div>
        <div className="space-y-3 px-4 py-4">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <div key={index} className="flex gap-3">
              <div className="h-3.5 flex-1 animate-pulse rounded-sm bg-line/70" />
              <div className="h-3.5 w-24 animate-pulse rounded-sm bg-line/70" />
              <div className="h-3.5 w-16 animate-pulse rounded-sm bg-line/70" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
