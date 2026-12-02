export default function SkeletonHome() {
  return (
    <div className="animate-pulse">
      {/* Hero Skeleton */}
      <div className="relative h-[50vh] min-h-[340px] w-full overflow-hidden bg-zinc-950 sm:h-[74vh] sm:min-h-[460px]">
        <div className="absolute inset-0 bg-gradient-to-r from-zinc-900 via-zinc-950 to-black" />
        <div className="relative z-10 mx-auto flex h-full max-w-[1920px] flex-col justify-end px-4 pb-10 sm:px-12 sm:pb-20">
          <div className="mb-3 h-5 w-28 rounded-full bg-zinc-800/80" />
          <div className="mb-4 h-10 w-2/3 max-w-xl rounded-lg bg-zinc-800 sm:h-14" />
          <div className="mb-6 hidden max-w-xl space-y-2 sm:block">
            <div className="h-3.5 w-full rounded bg-zinc-800/80" />
            <div className="h-3.5 w-4/5 rounded bg-zinc-800/80" />
          </div>
          <div className="flex gap-3">
            <div className="h-11 w-28 rounded-full bg-zinc-800" />
            <div className="h-11 w-11 rounded-full bg-zinc-800/70" />
            <div className="h-11 w-11 rounded-full bg-zinc-800/70" />
          </div>
        </div>
      </div>

      {/* Provider Strip Skeleton */}
      <div className="mx-auto max-w-[1920px] px-4 py-8 sm:px-10 md:px-16 tv:px-24">
        <div className="mb-4 h-6 w-48 rounded bg-zinc-800" />
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-2xl bg-zinc-900" />
          ))}
        </div>
      </div>

      {/* Rows Skeleton */}
      <div className="mx-auto max-w-[1920px] px-4 pb-16 space-y-10 sm:px-10 md:px-16 tv:px-24">
        {[1, 2, 3].map((row) => (
          <div key={row}>
            <div className="mb-4 h-6 w-44 rounded bg-zinc-800" />
            <div className="flex gap-3 sm:gap-4 overflow-hidden">
              {Array.from({ length: 8 }).map((_, j) => (
                <div
                  key={j}
                  className="w-[140px] sm:w-[176px] md:w-[192px] aspect-[2/3] shrink-0 rounded-xl bg-zinc-900"
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
