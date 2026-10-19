import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Helmet } from 'react-helmet-async';
import api from '../api/client.js';
import MovieGridCard from '../components/MovieGridCard.jsx';
import CatalogFilters from '../components/CatalogFilters.jsx';
import Pagination from '../components/Pagination.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProgress } from '../context/ProgressContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { FILTER_ALL, buildLanguageOptions, buildYearOptions, createFilters } from '../lib/catalogFilters.js';

const ANIMATION_GENRE_ID = 16;
const PAGE_SIZE = 20;
const LOAD_STEP = 10;

export default function AnimeBrowsePage() {
  const { user } = useAuth();
  const { getProgress } = useProgress();
  const { cardStyle } = usePreferences() || {};
  const isLandscape = cardStyle === 'backdrops';
  const [genres, setGenres] = useState([]);
  const [results, setResults] = useState([]);
  const [filters, setFilters] = useState(() => createFilters());
  const [languageOptions, setLanguageOptions] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [favTmdb, setFavTmdb] = useState(new Set());
  const requestRef = useRef(0);

  useEffect(() => {
    api.get('/api/search/genres').then((response) => setGenres(response.data.genres || [])).catch(() => {});
  }, []);

  useEffect(() => {
    api
      .get('/api/tmdb/languages')
      .then((response) => setLanguageOptions(response.data.languages || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) {
      setFavTmdb(new Set());
      return;
    }

    api
      .get('/api/user/favorites')
      .then((response) => {
        const next = new Set();
        (response.data.favorites || []).forEach((favorite) => {
          if (favorite.tmdb_id && favorite.media_type !== 'tv') {
            next.add(favorite.tmdb_id);
          }
        });
        setFavTmdb(next);
      })
      .catch(() => {});
  }, [user]);

  const buildParams = useCallback(
    (targetPage) => {
      const params = { page: targetPage };
      if (filters.genre !== FILTER_ALL) params.genre = filters.genre;
      if (filters.year !== FILTER_ALL) params.year = filters.year;
      if (filters.rating !== FILTER_ALL) params.rating = filters.rating;
      if (filters.language !== FILTER_ALL) params.language = filters.language;
      if (filters.special !== FILTER_ALL) params.special = filters.special;
      return params;
    },
    [filters]
  );

  const requestAnimePage = useCallback(async (params) => {
    try {
      return await api.get('/api/tmdb/anime', { params });
    } catch {
      return api.get('/api/search', {
        params: {
          ...params,
          genre: ANIMATION_GENRE_ID,
        },
      });
    }
  }, []);

  useEffect(() => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setLoadingMore(false);
    setFetchFailed(false);
    requestAnimePage(buildParams(1))
      .then((response) => {
        if (requestRef.current !== requestId) return;
        const nextResults = response.data.results || [];
        setResults(nextResults);
        setTotalPages(response.data.total_pages || 1);
        setTotalResults(response.data.total_results || nextResults.length);
        setPage(1);
        setVisibleCount(Math.min(PAGE_SIZE, nextResults.length));
      })
      .catch(() => {
        if (requestRef.current !== requestId) return;
        setFetchFailed(true);
      })
      .finally(() => {
        if (requestRef.current === requestId) {
          setLoading(false);
        }
      });
  }, [buildParams, reloadTick, requestAnimePage]);

  const handlePageChange = useCallback(
    (newPage) => {
      if (newPage < 1 || newPage > totalPages || newPage === page || loading) return;
      setLoading(true);
      setPage(newPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      requestAnimePage(buildParams(newPage))
        .then((response) => {
          const nextResults = response.data.results || [];
          setResults(nextResults);
          setVisibleCount(nextResults.length);
          setTotalPages(response.data.total_pages || totalPages);
          setTotalResults(response.data.total_results || totalResults);
        })
        .catch(() => toast.error('Failed to load page'))
        .finally(() => setLoading(false));
    },
    [buildParams, loading, page, requestAnimePage, totalPages, totalResults]
  );

  const toggleList = useCallback(
    async (movie) => {
      if (!user) {
        toast.error('Sign in to use My List');
        return;
      }

      try {
        if (favTmdb.has(movie.id)) {
          const { data: status } = await api.get('/api/user/favorite-status', { params: { tmdbId: movie.id } });
          if (status.movieId) {
            await api.delete(`/api/user/favorites/${status.movieId}`);
          }
          setFavTmdb((prev) => {
            const next = new Set(prev);
            next.delete(movie.id);
            return next;
          });
          toast.success('Removed from My List');
          return;
        }

        await api.post('/api/user/favorites', {
          tmdbId: movie.id,
          title: movie.title,
          overview: movie.overview,
          poster_path: movie.poster_path,
          vote_average: movie.vote_average,
        });
        setFavTmdb((prev) => new Set(prev).add(movie.id));
        toast.success('Added to My List');
      } catch {
        toast.error('Could not update list');
      }
    },
    [favTmdb, user]
  );

  const visibleResults = useMemo(() => results.slice(0, visibleCount), [results, visibleCount]);
  const yearOptions = useMemo(() => buildYearOptions(results), [results]);
  const resolvedLanguageOptions = useMemo(() => {
    if (languageOptions.length > 0) {
      return [{ value: FILTER_ALL, label: 'Any language' }, ...languageOptions];
    }
    return buildLanguageOptions(results);
  }, [languageOptions, results]);
  const handleFilterChange = useCallback((key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
  }, []);

  return (
    <div className="min-h-screen bg-black pt-20 pb-32 sm:pt-24">
      <Helmet>
        <title>Anime — NARMAX</title>
        <meta name="description" content="Explore the best trending and top-rated anime series and movies on NARMAX." />
      </Helmet>
      <div className="mx-auto max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] px-4 sm:px-10 tv:px-24">
        <div className="mb-8 sm:mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-200">Anime</p>
          <h1 className="mt-2 text-3xl sm:text-5xl 3xl:text-6xl font-black text-white tracking-tight">Anime</h1>
        </div>

        <CatalogFilters
          title="Anime filters"
          genres={genres}
          filters={filters}
          onChange={handleFilterChange}
          yearOptions={yearOptions}
          languageOptions={resolvedLanguageOptions}
          count={totalResults || visibleResults.length}
        />

        <div className="mt-8">
          {loading || (fetchFailed && results.length === 0) ? (
            <>
              <div className={`grid gap-3 sm:gap-4 ${
                isLandscape
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7'
                  : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 2xl:grid-cols-7 3xl:grid-cols-8 4xl:grid-cols-10'
              }`}>
                {Array.from({ length: 10 }).map((_, index) => (
                  <div key={index} className={`${isLandscape ? 'aspect-video' : 'aspect-[2/3]'} skeleton rounded-[1rem]`} />
                ))}
              </div>
              {fetchFailed && !loading && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setReloadTick((current) => current + 1)}
                    className="rounded-full border border-cyan-300/25 bg-[#03045e]/50 px-6 py-3 text-sm font-semibold text-cyan-100 transition hover:bg-[#1e40af]/45"
                  >
                    Retry anime
                  </button>
                </div>
              )}
            </>
          ) : visibleResults.length > 0 ? (
            <>
              <div className={`grid gap-3 sm:gap-4 ${
                isLandscape
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7'
                  : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 2xl:grid-cols-7 3xl:grid-cols-8 4xl:grid-cols-10'
              }`}>
                {visibleResults.map((movie) => {
                  const progress = getProgress(movie.id, 'movie');
                  return (
                    <MovieGridCard
                      key={movie.id}
                      movie={movie}
                      progress={progress?.progress_percent}
                      completed={progress?.completed}
                      showListBtn={!!user}
                      inList={favTmdb.has(movie.id)}
                      onToggleList={toggleList}
                    />
                  );
                })}
              </div>

              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                loading={loading}
              />
            </>
          ) : (
            <div className="rounded-[1.4rem] border border-white/10 bg-white/[0.03] px-6 py-10 text-center text-zinc-400">
              No anime titles match the current filters.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
