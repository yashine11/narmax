import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import api from '../api/client.js';
import Pagination from '../components/Pagination.jsx';
import ScrollArrows from '../components/ScrollArrows.jsx';
import { useHorizontalScroll } from '../hooks/useHorizontalScroll.js';

const BROWSE_TABS = [
  { id: 'trending', label: 'Trending' },
  { id: 'seasonal', label: 'This Season' },
  { id: 'popular', label: 'Popular' },
  { id: 'top', label: 'Top Rated' },
];

const FORMAT_OPTIONS = [
  { value: '', label: 'All Formats' },
  { value: 'TV', label: 'TV Series' },
  { value: 'MOVIE', label: 'Movies' },
  { value: 'OVA', label: 'OVA' },
  { value: 'ONA', label: 'ONA' },
  { value: 'SPECIAL', label: 'Special' },
];

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 35 }, (_, i) => String(CURRENT_YEAR - i));

function AnimeCard({ anime, rank }) {
  return (
    <div className="group relative flex flex-col">
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl border border-fuchsia-400/15 bg-[#110c24] shadow-lg transition-all duration-300 group-hover:-translate-y-1.5 group-hover:border-rose-400/70 group-hover:shadow-[0_14px_35px_rgba(244,63,94,0.28)]">
        <Link to={`/anime/${anime.id}`} className="block h-full w-full">
          {anime.poster_path ? (
            <img
              src={anime.poster_path}
              alt={anime.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs font-bold text-zinc-400">
              {anime.title}
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#080514] via-transparent to-black/25" />
        </Link>

        {/* Top badges */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5">
          <span className="rounded-md bg-[#080514]/80 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-fuchsia-200 ring-1 ring-fuchsia-400/30 backdrop-blur-md">
            {anime.format || 'TV'}
          </span>
          {anime.vote_average && (
            <span className="flex items-center gap-1 rounded-md bg-[#080514]/80 px-2 py-0.5 text-[10px] font-bold text-amber-300 ring-1 ring-white/15 backdrop-blur-md">
              ★ {anime.vote_average}
            </span>
          )}
        </div>

        {/* Rank badge for Top 10 */}
        {rank && (
          <span
            className="pointer-events-none absolute bottom-1.5 left-2.5 text-4xl font-black italic tracking-tighter text-transparent drop-shadow-[0_4px_12px_rgba(0,0,0,0.95)]"
            style={{
              WebkitTextStroke: '1.5px rgba(251, 113, 133, 0.9)',
              backgroundImage: 'linear-gradient(180deg, #ffffff 10%, #f43f5e 100%)',
              WebkitBackgroundClip: 'text',
            }}
          >
            {String(rank).padStart(2, '0')}
          </span>
        )}

        {/* Quick Watch EP 1 hover button */}
        <Link
          to={`/anime/watch/${anime.id}?ep=1`}
          aria-label={`Watch ${anime.title} Episode 1`}
          title="Watch Episode 1"
          className="absolute bottom-2.5 right-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white shadow-lg opacity-0 translate-y-2 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0 focus:opacity-100 hover:scale-110"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-4 w-4">
            <path d="M8 5v14l11-7z" />
          </svg>
        </Link>
      </div>

      <Link to={`/anime/${anime.id}`} className="mt-2.5 px-0.5">
        <p className="line-clamp-1 text-xs sm:text-sm font-bold text-zinc-100 transition group-hover:text-rose-300">
          {anime.title}
        </p>
        <p className="mt-0.5 text-[11px] text-zinc-400">
          {anime.year || 'Anime'} {anime.format ? `• ${anime.format}` : ''}
        </p>
      </Link>
    </div>
  );
}

function AnimeRail({ eyebrow, title, items, ranked = false }) {
  const { railRef, canScrollLeft, canScrollRight, scroll, handleFocusCapture } = useHorizontalScroll([items]);

  if (!items?.length) return null;

  return (
    <section className="mb-12">
      <div className="mx-auto mb-4 flex max-w-[1920px] items-end justify-between gap-4 px-4 sm:px-8 tv:px-16">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.26em] text-rose-400">{eyebrow}</p>
          <h2 className="mt-1 text-xl sm:text-2xl font-black tracking-tight text-white">{title}</h2>
        </div>
        <ScrollArrows
          size="sm"
          canScrollLeft={canScrollLeft}
          canScrollRight={canScrollRight}
          onScroll={(dir) => scroll(dir, 720)}
        />
      </div>

      <div
        ref={railRef}
        onFocusCapture={handleFocusCapture}
        className="premium-row-scroll no-scrollbar mx-auto flex max-w-[1920px] gap-3.5 sm:gap-4 overflow-x-auto px-4 sm:px-8 tv:px-16 pb-2"
      >
        {items.map((item, idx) => (
          <div key={item.id} className="w-[148px] sm:w-[178px] md:w-[194px] shrink-0 snap-start">
            <AnimeCard anime={item} rank={ranked ? idx + 1 : null} />
          </div>
        ))}
      </div>
    </section>
  );
}

export default function AnimeBrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = String(searchParams.get('q') || '').trim();

  const [hub, setHub] = useState(null);
  const [spotIdx, setSpotIdx] = useState(0);

  const [kind, setKind] = useState('trending');
  const [searchInput, setSearchInput] = useState(urlQuery);
  const [query, setQuery] = useState(urlQuery);
  const [format, setFormat] = useState('');
  const [year, setYear] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const requestRef = useRef(0);

  // Sync URL query from AnimeShell search bar
  useEffect(() => {
    setSearchInput(urlQuery);
    setQuery(urlQuery);
    setPage(1);
  }, [urlQuery]);

  // Load Anime Hub (spotlight + rails) once
  useEffect(() => {
    let cancelled = false;
    api
      .get('/api/anime/hub', { timeout: 25000 })
      .then((res) => {
        if (!cancelled) setHub(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-advance spotlight
  const spotlightList = hub?.spotlight || [];
  useEffect(() => {
    if (spotlightList.length < 2) return undefined;
    const timer = setInterval(() => {
      setSpotIdx((i) => (i + 1) % spotlightList.length);
    }, 9000);
    return () => clearInterval(timer);
  }, [spotlightList.length]);

  // Debounce local search input
  useEffect(() => {
    const timer = setTimeout(() => {
      const clean = searchInput.trim();
      setQuery(clean);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setFetchFailed(false);

    api
      .get('/api/anime/browse', {
        params: {
          kind,
          q: query || undefined,
          format: format || undefined,
          year: year || undefined,
          page,
          perPage: 24,
        },
        timeout: 25000,
      })
      .then((res) => {
        if (requestRef.current !== requestId) return;
        setResults(res.data.results || []);
        setTotalPages(res.data.total_pages || 1);
      })
      .catch(() => {
        if (requestRef.current !== requestId) return;
        setFetchFailed(true);
        setResults([]);
      })
      .finally(() => {
        if (requestRef.current === requestId) setLoading(false);
      });
  }, [kind, query, format, year, page, reloadTick]);

  const handlePageChange = useCallback(
    (newPage) => {
      if (newPage < 1 || newPage > totalPages || newPage === page || loading) return;
      setPage(newPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [loading, page, totalPages]
  );

  const handleKindChange = (nextKind) => {
    setKind(nextKind);
    setSearchInput('');
    setQuery('');
    if (urlQuery) setSearchParams({});
    setPage(1);
  };

  const activeSpot = spotlightList[spotIdx] || null;
  const showHubShowcase = !query && !format && !year && page === 1 && kind === 'trending';

  return (
    <div className="pb-20">
      <Helmet>
        <title>NARMAX ANIME — Stream Anime in HLS</title>
        <meta name="description" content="Explore trending, seasonal, and top-rated anime in the dedicated NARMAX Anime experience." />
      </Helmet>

      {/* Spotlight Hero (only on main Anime Hub view) */}
      {showHubShowcase && activeSpot && (
        <section className="relative -mt-16 sm:-mt-20 mb-12 min-h-[520px] sm:h-[78vh] sm:min-h-[560px] w-full overflow-hidden">
          <img
            src={activeSpot.backdrop_path || activeSpot.poster_path}
            alt={activeSpot.title}
            className="absolute inset-0 h-full w-full object-cover object-center transition-all duration-700"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(6,4,15,0.96) 0%, rgba(6,4,15,0.78) 45%, rgba(6,4,15,0.2) 100%), linear-gradient(180deg, rgba(6,4,15,0.4) 0%, rgba(6,4,15,0.25) 55%, #06040f 100%)',
            }}
          />

          <div className="relative z-10 mx-auto flex h-full max-w-[1920px] items-end justify-between gap-8 px-4 pt-28 pb-12 sm:px-8 sm:pb-16 tv:px-16">
            <div key={activeSpot.id} className="max-w-2xl animate-rise-fade">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-rose-400/35 bg-rose-500/15 px-3.5 py-1 text-[11px] font-black uppercase tracking-[0.22em] text-rose-300 backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulse" />
                #{spotIdx + 1} Trending Anime
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white drop-shadow-2xl">
                {activeSpot.title}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-2.5 text-xs sm:text-sm font-semibold text-zinc-200">
                {activeSpot.vote_average && (
                  <span className="flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-amber-300 ring-1 ring-amber-400/30">
                    ★ {activeSpot.vote_average}
                  </span>
                )}
                {activeSpot.format && (
                  <span className="rounded-full border border-fuchsia-400/30 bg-fuchsia-500/15 px-2.5 py-0.5 text-xs text-fuchsia-200">
                    {activeSpot.format}
                  </span>
                )}
                {activeSpot.year && <span>{activeSpot.year}</span>}
                {activeSpot.episodeCount && <span>• {activeSpot.episodeCount} Episodes</span>}
                {activeSpot.studios?.[0] && (
                  <span className="text-cyan-300">• {activeSpot.studios[0]}</span>
                )}
              </div>

              {activeSpot.genres?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {activeSpot.genres.slice(0, 4).map((g) => (
                    <span
                      key={g}
                      className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-zinc-200"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}

              {activeSpot.description && (
                <p className="mt-3.5 line-clamp-3 text-xs sm:text-sm lg:text-base leading-relaxed text-zinc-300">
                  {activeSpot.description}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to={`/anime/watch/${activeSpot.id}?ep=1`}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-600 to-indigo-600 px-7 py-3 text-sm sm:text-base font-black text-white shadow-[0_8px_30px_rgba(244,63,94,0.45)] transition hover:scale-105 hover:brightness-110"
                >
                  <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  Watch Episode 1
                </Link>

                <Link
                  to={`/anime/${activeSpot.id}`}
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur-md transition hover:border-cyan-300 hover:bg-white/20"
                >
                  Details &amp; Episodes
                </Link>
              </div>
            </div>

            {/* Right Spotlight Switcher Thumbnails (Desktop) */}
            {spotlightList.length > 1 && (
              <div className="hidden lg:flex flex-col gap-2.5">
                {spotlightList.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSpotIdx(idx)}
                    className={`flex items-center gap-3 rounded-xl border p-1.5 pr-4 text-left backdrop-blur-xl transition-all ${
                      idx === spotIdx
                        ? 'w-64 border-rose-400/70 bg-rose-500/20 shadow-[0_0_24px_rgba(244,63,94,0.25)]'
                        : 'w-56 border-white/10 bg-black/45 opacity-65 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={item.poster_path}
                      alt={item.title}
                      className="h-12 w-9 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">{item.title}</p>
                      <p className="text-[10px] text-rose-300">
                        #{idx + 1} • {item.format || 'TV'}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Spotlight Rails (when on default Hub view) */}
      {showHubShowcase && hub && (
        <div className="mb-10">
          <AnimeRail eyebrow="Top 10" title="Trending Right Now" items={hub.trending?.slice(0, 10)} ranked />
          <AnimeRail
            eyebrow={hub.seasonLabel || 'Current Season'}
            title="Airing This Season"
            items={hub.seasonal}
          />
          <AnimeRail eyebrow="Hall of Fame" title="All-Time Highest Rated" items={hub.top} />
        </div>
      )}

      {/* Interactive Catalog Explorer */}
      <section className="mx-auto max-w-[1920px] px-4 pt-4 sm:px-8 tv:px-16">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.26em] text-cyan-300">
              Explore 30,000+ Titles
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-black tracking-tight text-white">
              {query ? `Search Results for "${query}"` : 'Anime Catalog'}
            </h2>
          </div>

          {/* Mobile/Inline Search Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setQuery(searchInput.trim());
              setPage(1);
            }}
            className="relative w-full md:w-80"
          >
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Filter or search anime..."
              className="w-full rounded-full border border-fuchsia-400/25 bg-[#120d26]/90 py-2.5 pl-4 pr-11 text-sm text-white outline-none transition placeholder:text-zinc-400 focus:border-rose-400"
            />
            <button
              type="submit"
              aria-label="Search anime"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="h-3.5 w-3.5">
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
            </button>
          </form>
        </div>

        {/* Filter Bar */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-fuchsia-400/20 bg-[#110c24]/80 p-3 sm:p-4 backdrop-blur-xl">
          <div className="flex flex-wrap items-center gap-2">
            {BROWSE_TABS.map((tab) => {
              const active = !query && kind === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleKindChange(tab.id)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white shadow-lg'
                      : 'border border-white/10 bg-black/40 text-zinc-300 hover:border-fuchsia-400/40 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
            {query && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setQuery('');
                  if (urlQuery) setSearchParams({});
                }}
                className="rounded-full border border-rose-400/40 bg-rose-500/15 px-3.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
              >
                Clear "{query}" ×
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={format}
              onChange={(e) => {
                setFormat(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-fuchsia-400/20 bg-[#0a0717] px-3 py-1.5 text-xs font-semibold text-zinc-200 outline-none focus:border-rose-400"
            >
              {FORMAT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-fuchsia-400/20 bg-[#0a0717] px-3 py-1.5 text-xs font-semibold text-zinc-200 outline-none focus:border-rose-400"
            >
              <option value="">Any Year</option>
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-7 3xl:grid-cols-8">
            {Array.from({ length: 18 }).map((_, idx) => (
              <div key={idx} className="aspect-[2/3] skeleton rounded-2xl" />
            ))}
          </div>
        ) : fetchFailed ? (
          <div className="rounded-3xl border border-fuchsia-400/20 bg-[#110c24]/70 px-6 py-16 text-center">
            <p className="text-lg font-bold text-white">Could not load anime catalog</p>
            <p className="mt-1 text-sm text-zinc-400">Please check your connection and try again.</p>
            <button
              type="button"
              onClick={() => setReloadTick((c) => c + 1)}
              className="mt-6 rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-600 px-6 py-2.5 text-sm font-bold text-white"
            >
              Retry Anime
            </button>
          </div>
        ) : results.length > 0 ? (
          <>
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-7 3xl:grid-cols-8">
              {results.map((anime) => (
                <AnimeCard key={anime.id} anime={anime} />
              ))}
            </div>

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              loading={loading}
            />
          </>
        ) : (
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-16 text-center text-zinc-400">
            <p className="text-lg font-bold text-zinc-200">No anime titles found</p>
            <p className="mt-1 text-sm">Try another search query or clear your format/year filters.</p>
          </div>
        )}
      </section>
    </div>
  );
}
