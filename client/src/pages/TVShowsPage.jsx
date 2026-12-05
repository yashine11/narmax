import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Helmet } from 'react-helmet-async';
import api from '../api/client.js';
import MovieGridCard from '../components/MovieGridCard.jsx';
import PersonalizedRow from '../components/PersonalizedRow.jsx';
import TvMediaCard from '../components/tv/TvMediaCard.jsx';
import CatalogFilters from '../components/CatalogFilters.jsx';
import Pagination from '../components/Pagination.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProgress } from '../context/ProgressContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useTvMode } from '../lib/tvMode.js';
import { FILTER_ALL, buildLanguageOptions, buildYearOptions, createFilters } from '../lib/catalogFilters.js';

const PAGE_SIZE = 20;
const LOAD_STEP = 10;

export default function TVShowsPage() {
  const { user } = useAuth();
  const { getProgress } = useProgress();
  const { cardStyle } = usePreferences() || {};
  const tvMode = useTvMode();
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
  const [favTmdb, setFavTmdb] = useState(new Set());
  const requestRef = useRef(0);

  useEffect(() => {
    api.get('/api/tmdb/tv/genres').then((response) => setGenres(response.data.genres || [])).catch(() => {});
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
          if (favorite.tmdb_id && favorite.media_type === 'tv') {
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

  useEffect(() => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setLoadingMore(false);

    api
      .get('/api/tmdb/tv/browse', { params: buildParams(1) })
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
        toast.error('Failed to load TV shows');
      })
      .finally(() => {
        if (requestRef.current === requestId) {
          setLoading(false);
        }
      });
  }, [buildParams]);

  const handlePageChange = useCallback(
    (newPage) => {
      if (newPage < 1 || newPage > totalPages || newPage === page || loading) return;
      setLoading(true);
      setPage(newPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      api
        .get('/api/tmdb/tv/browse', { params: buildParams(newPage) })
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
    [buildParams, loading, page, totalPages, totalResults]
  );

  const toggleList = useCallback(
    async (show) => {
      if (!user) {
        toast.error('Sign in to use My List');
        return;
      }

      try {
        if (favTmdb.has(show.id)) {
          const { data: status } = await api.get('/api/user/favorite-status', {
            params: { tmdbId: show.id, type: 'tv' },
          });
          if (status.movieId) {
            await api.delete(`/api/user/favorites/${status.movieId}`);
          }
          setFavTmdb((prev) => {
            const next = new Set(prev);
            next.delete(show.id);
            return next;
          });
          toast.success('Removed from My List');
          return;
        }

        await api.post('/api/user/favorites', {
          tmdbId: show.id,
          title: show.title,
          overview: show.overview,
          poster_path: show.poster_path,
          vote_average: show.vote_average,
          media_type: 'tv',
        });
        setFavTmdb((prev) => new Set(prev).add(show.id));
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
    <div className={`min-h-screen bg-black ${tvMode ? 'pt-6 pb-20' : 'pt-20 pb-32 sm:pt-24'}`}>
      <Helmet>
        <title>TV Shows — NARMAX</title>
        <meta name="description" content="Watch trending, popular, and top rated TV series on NARMAX." />
      </Helmet>
      {!tvMode && page === 1 && filters.genre === FILTER_ALL && filters.year === FILTER_ALL && filters.rating === FILTER_ALL && (
        <PersonalizedRow kind="tv" title="Picked For You" />
      )}
      <div className={`mx-auto max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] ${tvMode ? 'px-4 sm:px-7' : 'px-4 sm:px-10 tv:px-24'}`}>
        <div className="mb-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl 3xl:text-4xl font-black text-white tracking-tight" style={{ color: '#ffffff' }}>TV Shows</h1>
          <CatalogFilters
            title="TV filters"
            genres={genres}
            filters={filters}
            onChange={handleFilterChange}
            yearOptions={yearOptions}
            languageOptions={resolvedLanguageOptions}
            count={totalResults || visibleResults.length}
          />
        </div>

        <div className="mt-6">
          {loading ? (
            <div className={tvMode ? 'tv-browse-grid' : `grid gap-3 sm:gap-4 ${
              isLandscape
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7'
                : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 2xl:grid-cols-7 3xl:grid-cols-8 4xl:grid-cols-10'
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
                  <div key={index} className={`${isLandscape ? 'aspect-video' : 'aspect-[2/3]'} skeleton rounded-[1rem]`} />
                )
              ))}
            </div>
          ) : visibleResults.length > 0 ? (
            <>
              <div className={tvMode ? 'tv-browse-grid' : `grid gap-3 sm:gap-4 ${
                isLandscape
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7'
                  : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 2xl:grid-cols-7 3xl:grid-cols-8 4xl:grid-cols-10'
              }`}>
                {visibleResults.map((show) => {
                  const progress = getProgress(show.id, 'tv');
                  if (tvMode) {
                    return (
                      <div key={show.id}>
                        <TvMediaCard
                          item={show}
                          kind="tv"
                          progress={progress?.progress_percent}
                          completed={progress?.completed}
                        />
                      </div>
                    );
                  }
                  return (
                    <MovieGridCard
                      key={show.id}
                      movie={show}
                      kind="tv"
                      progress={progress?.progress_percent}
                      completed={progress?.completed}
                      showListBtn={!!user}
                      inList={favTmdb.has(show.id)}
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
            <div className="rounded-[1.4rem] border border-cyan-300/15 bg-[#05060d]/90 px-6 py-10 text-center text-zinc-300">
              No TV shows match the current filters.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
