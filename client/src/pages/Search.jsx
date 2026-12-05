import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import MovieGridCard from '../components/MovieGridCard.jsx';
import TvMediaCard from '../components/tv/TvMediaCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProgress } from '../context/ProgressContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useTvMode } from '../lib/tvMode.js';
import AdSlot from '../components/AdSlot.jsx';
import Pagination from '../components/Pagination.jsx';

const QUICK_SEARCH_CHIPS = ['Avengers', 'Spider-Man', 'Action', 'Comedy', 'Sci-Fi', 'Horror', 'Batman', 'Anime'];

function mediaKey(item) {
  const mediaType = item?.media_type === 'tv' ? 'tv' : 'movie';
  return `${mediaType}:${item?.id}`;
}

export default function Search() {
  const { user } = useAuth();
  const { getProgress } = useProgress();
  const { cardStyle } = usePreferences() || {};
  const tvMode = useTvMode();
  const isLandscape = cardStyle === 'backdrops';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = String(params.get('q') || '').trim();
  const provider = String(params.get('provider') || '').trim();
  const typeParam = String(params.get('type') || 'all').trim();

  const [queryInput, setQueryInput] = useState(q);
  const [results, setResults] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [favItems, setFavItems] = useState(new Set());

  useEffect(() => {
    setQueryInput(q);
  }, [q]);

  const submitQuery = useCallback(
    (nextText) => {
      const trimmed = String(nextText || '').trim();
      const nextParams = {};
      if (provider && !trimmed) nextParams.provider = provider;
      if (trimmed) nextParams.q = trimmed;
      if (typeParam !== 'all') nextParams.type = typeParam;
      setParams(nextParams);
    },
    [provider, setParams, typeParam]
  );

  useEffect(() => {
    const trimmed = String(queryInput || '').trim();
    if (trimmed === q) return undefined;
    const timer = window.setTimeout(() => {
      if (trimmed.length >= 2 || trimmed.length === 0) {
        submitQuery(trimmed);
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [q, queryInput, submitQuery]);

  useEffect(() => {
    if (!user) {
      setFavItems(new Set());
      return;
    }

    api
      .get('/api/user/favorites')
      .then((response) => {
        const next = new Set();
        (response.data.favorites || []).forEach((favorite) => {
          if (!favorite?.tmdb_id) return;
          const mediaType = favorite.media_type === 'tv' ? 'tv' : 'movie';
          next.add(`${mediaType}:${favorite.tmdb_id}`);
        });
        setFavItems(next);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (q === '@admin#riablo@Sphinx/portal') {
      navigate('/login?portal=riablo-sphinx', { replace: true });
      return;
    }
    if (!q && !provider) {
      setResults([]);
      setTotalPages(1);
      setLoading(false);
      return;
    }
    
    setLoading(true);
    setLoadingMore(false);
    setPage(1);
    api
      .get('/api/search', {
        params: {
          q: q || undefined,
          provider: provider || undefined,
          type: typeParam !== 'all' ? typeParam : undefined,
          page: 1,
        },
      })
      .then((response) => {
        setResults(response.data.results || []);
        setTotalPages(response.data.total_pages || 1);
      })
      .catch(() => toast.error('Search failed'))
      .finally(() => setLoading(false));
  }, [q, provider, typeParam]);

  const handlePageChange = useCallback(
    (newPage) => {
      if (newPage < 1 || newPage > totalPages || newPage === page || loading) return;
      setLoading(true);
      setPage(newPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      api
        .get('/api/search', {
          params: {
            q: q || undefined,
            provider: provider || undefined,
            type: typeParam !== 'all' ? typeParam : undefined,
            page: newPage,
          },
        })
        .then((response) => {
          setResults(response.data.results || []);
          setTotalPages(response.data.total_pages || 1);
        })
        .catch(() => toast.error('Failed to load page'))
        .finally(() => setLoading(false));
    },
    [loading, page, provider, q, totalPages, typeParam]
  );

  const handleTypeChange = (newType) => {
    const nextParams = {};
    if (provider) nextParams.provider = provider;
    if (q) nextParams.q = q;
    if (newType !== 'all') nextParams.type = newType;
    setParams(nextParams);
  };

  const toggleList = useCallback(
    async (item) => {
      if (!user) {
        toast.error('Sign in to use My List');
        return;
      }

      const mediaType = item?.media_type === 'tv' ? 'tv' : 'movie';
      const key = `${mediaType}:${item.id}`;

      try {
        if (favItems.has(key)) {
          const { data: status } = await api.get('/api/user/favorite-status', {
            params: { tmdbId: item.id, ...(mediaType === 'tv' ? { type: 'tv' } : {}) },
          });
          if (status.movieId) {
            await api.delete(`/api/user/favorites/${status.movieId}`);
          }
          setFavItems((prev) => {
            const next = new Set(prev);
            next.delete(key);
            return next;
          });
          toast.success('Removed from My List');
          return;
        }

        await api.post('/api/user/favorites', {
          tmdbId: item.id,
          title: item.title,
          overview: item.overview,
          poster_path: item.poster_path,
          vote_average: item.vote_average,
          ...(mediaType === 'tv' ? { media_type: 'tv' } : {}),
        });
        setFavItems((prev) => new Set(prev).add(key));
        toast.success('Added to My List');
      } catch {
        toast.error('Could not update list');
      }
    },
    [favItems, user]
  );

  const resultLabel = useMemo(() => {
    if (loading) return 'Searching...';
    if (results.length === 0) return 'No matches found';
    return `${results.length} results`;
  }, [loading, results.length]);

  const pageTitle = provider
    ? `${provider.toUpperCase()} ${typeParam !== 'all' ? `(${typeParam})` : ''} — NARMAX`
    : q
    ? `Search: "${q}" — NARMAX`
    : 'Search Catalog — NARMAX';

  return (
    <div className={`mx-auto max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] px-4 ${tvMode ? 'pt-6 pb-20 sm:px-7' : 'pt-20 pb-32 sm:px-10 tv:px-24 sm:pt-24'}`}>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content="Search thousands of movies, TV shows, anime, and entertainment on NARMAX." />
      </Helmet>
      <div
        className="glass-panel mb-6 rounded-2xl p-5 sm:p-6 shadow-xl"
        style={{ backgroundColor: 'rgba(12, 14, 22, 0.94)' }}
      >
        <h1 className="text-2xl sm:text-3xl 3xl:text-4xl font-black tracking-tight text-white" style={{ color: '#ffffff' }}>
          Search &amp; Browse
        </h1>

        {/* Dedicated On-Page Search Bar (Essential for Smart TV / Remote typing) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuery(queryInput);
          }}
          className="mt-4 flex flex-wrap items-center"
        >
          <input
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            autoFocus={tvMode && !q && !provider}
            placeholder="Search movies, TV shows, anime, actors..."
            className="min-w-0 flex-1 rounded-xl border border-white/25 bg-black/80 px-4 py-3 text-sm sm:text-base text-white placeholder-zinc-400 outline-none focus:border-narmax-cyan"
            style={{ backgroundColor: '#07090f', color: '#ffffff', minWidth: '220px', marginRight: '10px', marginBottom: '8px' }}
          />
          <button
            type="submit"
            className="rounded-xl bg-[#e50914] px-6 py-3 text-sm font-black text-white transition hover:bg-red-700"
            style={{ backgroundColor: '#e50914', color: '#ffffff', marginRight: '8px', marginBottom: '8px' }}
          >
            Search
          </button>
          {queryInput && (
            <button
              type="button"
              onClick={() => {
                setQueryInput('');
                submitQuery('');
              }}
              className="rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-bold text-white"
              style={{ color: '#ffffff', marginBottom: '8px' }}
            >
              Clear
            </button>
          )}
        </form>

        {/* Quick Search Chips */}
        {!q && !provider && (
          <div className="mt-3 flex flex-wrap items-center">
            {QUICK_SEARCH_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setQueryInput(chip);
                  submitQuery(chip);
                }}
                className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-bold text-zinc-200 hover:border-narmax-cyan hover:text-white"
                style={{ marginRight: '8px', marginBottom: '8px' }}
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        {provider ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-sm text-zinc-300">
              Provider Hub: <span className="font-extrabold text-narmax-cyan uppercase">{provider}</span>
            </span>
            {typeParam && typeParam !== 'all' && (
              <span className="rounded-md border border-narmax-cyan/30 bg-narmax-cyan/15 px-2 py-0.5 text-xs font-bold text-narmax-cyan capitalize">
                {typeParam === 'tv' ? 'TV Series' : typeParam}
              </span>
            )}
          </div>
        ) : q ? (
          <p className="mt-2 text-sm text-zinc-300">
            Showing results for <span className="font-semibold text-white">"{q}"</span>
          </p>
        ) : null}

        {/* Quick Category Filter Switcher Tabs */}
        <div className="mt-4 flex flex-wrap items-center">
          {[
            { id: 'all', label: 'All' },
            { id: 'movie', label: 'Movies' },
            { id: 'tv', label: 'TV Series' },
            { id: 'anime', label: 'Anime' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTypeChange(tab.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all duration-200 ${
                typeParam === tab.id
                  ? 'border border-narmax-cyan bg-narmax-cyan/20 text-narmax-cyan shadow-[0_0_12px_rgba(86,207,225,0.3)]'
                  : 'border border-white/15 bg-black/40 text-zinc-300 hover:border-white/25 hover:text-white'
              }`}
              style={{ marginRight: '8px', marginBottom: '6px' }}
            >
              {tab.label}
            </button>
          ))}
          <span className="ml-auto inline-flex rounded-full border border-white/15 bg-black/40 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-300">
            {resultLabel}
          </span>
        </div>
      </div>

      {loading ? (
        <div className={tvMode ? 'tv-browse-grid' : `grid gap-4 ${
          isLandscape
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7'
            : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 3xl:grid-cols-8 4xl:grid-cols-10'
        }`}>
          {Array.from({ length: 12 }).map((_, index) => (
            tvMode ? (
              <div key={index}>
                <div
                  className="w-full rounded-xl bg-white/10"
                  style={{ height: 0, paddingBottom: '56.25%' }}
                />
              </div>
            ) : (
              <div key={index} className={`${isLandscape ? 'aspect-video' : 'aspect-[2/3]'} skeleton rounded-xl`} />
            )
          ))}
        </div>
      ) : (
        <>
          {results.length > 0 ? (
            <>
              <div className={tvMode ? 'tv-browse-grid' : `grid gap-3 sm:gap-4 ${
                isLandscape
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7'
                  : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 3xl:grid-cols-8 4xl:grid-cols-10'
              }`}>
                {results.map((item) => {
                  const mediaType = item?.media_type === 'tv' ? 'tv' : 'movie';
                  const progress = getProgress(item.id, mediaType);
                  if (tvMode) {
                    return (
                      <div key={`${mediaType}-${item.id}`}>
                        <TvMediaCard
                          item={item}
                          kind={mediaType}
                          progress={progress?.progress_percent}
                          completed={progress?.completed}
                        />
                      </div>
                    );
                  }
                  return (
                    <MovieGridCard
                      key={`${mediaType}-${item.id}`}
                      movie={item}
                      kind={mediaType}
                      progress={progress?.progress_percent}
                      completed={progress?.completed}
                      showListBtn={!!user}
                      inList={favItems.has(mediaKey(item))}
                      onToggleList={toggleList}
                    />
                  );
                })}
              </div>

              <div className="mt-8">
                <AdSlot format="infeed" slotId="search-infeed-bottom" />
              </div>
            </>
          ) : (
            <div className="rounded-[1.2rem] border border-white/10 bg-white/[0.03] px-6 py-16 text-center text-zinc-400">
              <p className="text-lg font-medium text-zinc-300">No results found</p>
              <p className="mt-1 text-sm">Try searching for something else or use different filters.</p>
            </div>
          )}

          <Pagination
            currentPage={page}
            totalPages={totalPages}
            onPageChange={handlePageChange}
            loading={loading}
          />
        </>
      )}
    </div>
  );
}
