import { useCallback, useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import api from '../api/client.js';
import MovieGridCard from '../components/MovieGridCard.jsx';
import Pagination from '../components/Pagination.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';

const BROWSE_TABS = [
  { id: 'trending', label: 'Trending' },
  { id: 'popular', label: 'Popular' },
  { id: 'top', label: 'Top Rated' },
  { id: 'seasonal', label: 'This Season' },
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

export default function AnimeBrowsePage() {
  const { cardStyle } = usePreferences() || {};
  const isLandscape = cardStyle === 'backdrops';

  const [kind, setKind] = useState('trending');
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [format, setFormat] = useState('');
  const [year, setYear] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const requestRef = useRef(0);

  // Debounce search input cleanly
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(searchInput.trim());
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
        if (requestRef.current === requestId) {
          setLoading(false);
        }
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
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-black pt-20 pb-32 sm:pt-24">
      <Helmet>
        <title>Anime — NARMAX</title>
        <meta name="description" content="Stream 30,000+ anime titles with our dedicated NARMAX Anime Player (HLS + Sub/Dub)." />
      </Helmet>

      <div className="mx-auto max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] px-4 sm:px-10 tv:px-24">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-narmax-cyan/30 bg-narmax-cyan/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-narmax-cyan">
              <span className="h-1.5 w-1.5 rounded-full bg-narmax-cyan" />
              Powered by Anime-SDK · Custom HLS Player
            </div>
            <h1 className="mt-2.5 text-3xl sm:text-5xl 3xl:text-6xl font-black tracking-tight text-white">
              Anime
            </h1>
          </div>

          {/* Search input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setQuery(searchInput.trim());
              setPage(1);
            }}
            className="relative w-full md:w-80 lg:w-96"
          >
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search anime (e.g. Frieren, One Piece)..."
              className="w-full rounded-full border border-white/15 bg-white/[0.06] py-2.5 pl-4 pr-11 text-sm text-white outline-none transition placeholder:text-zinc-400 focus:border-narmax-cyan focus:bg-white/[0.1]"
            />
            <button
              type="submit"
              aria-label="Search anime"
              className="absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-narmax-cyan/20 text-narmax-cyan transition hover:bg-narmax-cyan hover:text-black"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-3.5 w-3.5">
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
            </button>
          </form>
        </div>

        {/* Category Tabs + Filters Bar */}
        <div className="glass-panel mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 sm:p-4">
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
                      ? 'bg-white text-black shadow-lg'
                      : 'border border-white/10 bg-black/40 text-zinc-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
            {query && (
              <span className="inline-flex items-center gap-2 rounded-full border border-narmax-cyan/40 bg-narmax-cyan/15 px-3.5 py-1.5 text-xs font-bold text-narmax-cyan">
                Search: "{query}"
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setQuery('');
                  }}
                  aria-label="Clear search"
                  className="hover:text-white"
                >
                  ×
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={format}
              onChange={(e) => {
                setFormat(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-white/15 bg-zinc-900/90 px-3 py-1.5 text-xs font-semibold text-zinc-200 outline-none transition focus:border-narmax-cyan"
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
              className="rounded-xl border border-white/15 bg-zinc-900/90 px-3 py-1.5 text-xs font-semibold text-zinc-200 outline-none transition focus:border-narmax-cyan"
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

        {/* Results Grid */}
        {loading ? (
          <div
            className={`grid gap-3 sm:gap-4 ${
              isLandscape
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-7 3xl:grid-cols-8 4xl:grid-cols-10'
            }`}
          >
            {Array.from({ length: 18 }).map((_, index) => (
              <div key={index} className={`${isLandscape ? 'aspect-video' : 'aspect-[2/3]'} skeleton rounded-xl`} />
            ))}
          </div>
        ) : fetchFailed ? (
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-16 text-center">
            <p className="text-lg font-bold text-white">Could not load anime catalog</p>
            <p className="mt-1 text-sm text-zinc-400">Please check your connection and try again.</p>
            <button
              type="button"
              onClick={() => setReloadTick((c) => c + 1)}
              className="mt-6 rounded-full bg-narmax-red px-6 py-2.5 text-sm font-bold text-white transition hover:bg-red-700"
            >
              Retry Anime
            </button>
          </div>
        ) : results.length > 0 ? (
          <>
            <div
              className={`grid gap-3 sm:gap-4 ${
                isLandscape
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7'
                  : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-7 3xl:grid-cols-8 4xl:grid-cols-10'
              }`}
            >
              {results.map((anime) => (
                <MovieGridCard
                  key={anime.id}
                  movie={anime}
                  kind="anime"
                  showListBtn={false}
                  enablePreview={false}
                />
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
      </div>
    </div>
  );
}
