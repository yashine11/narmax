export default function ScrollArrows({ canScrollLeft, canScrollRight, onScroll, size = 'md' }) {
  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 3xl:h-10 3xl:w-10'
      : 'h-10 w-10 3xl:h-12 3xl:w-12';

  const btnClass = `flex ${sizeClass} items-center justify-center rounded-full border border-white/15 bg-black/80 text-white backdrop-blur-md transition-all duration-200 hover:border-cyan-400/60 hover:bg-zinc-900 hover:scale-105 active:scale-95 disabled:opacity-25 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:border-white/15 disabled:hover:bg-black/80`;

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Scroll left"
        disabled={!canScrollLeft}
        onClick={() => onScroll(-1)}
        className={btnClass}
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <button
        type="button"
        aria-label="Scroll right"
        disabled={!canScrollRight}
        onClick={() => onScroll(1)}
        className={btnClass}
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>
  );
}
