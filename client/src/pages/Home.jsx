import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client.js';
import HeroCarousel from '../components/HeroCarousel.jsx';
import NewYear2027Banner from '../components/NewYear2027Banner.jsx';
import MovieGridCard from '../components/MovieGridCard.jsx';
import Row from '../components/Row.jsx';
import BrowseByProvider from '../components/BrowseByProvider.jsx';
import SkeletonHome from '../components/SkeletonHome.jsx';
import ScrollArrows from '../components/ScrollArrows.jsx';
import { useHorizontalScroll } from '../hooks/useHorizontalScroll.js';
import { readFastCache, writeFastCache } from '../lib/fastCache.js';
import { useTvMode } from '../lib/tvMode.js';
import TvHomeView from '../components/tv/TvHomeView.jsx';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { Helmet } from 'react-helmet-async';

function ContinueWatchingRow({ items, tvMode = false }) {
  const { cardStyle } = usePreferences() || {};
  const isLandscape = cardStyle === 'backdrops';
  const visibleItems = tvMode ? (items || []).slice(0, 10) : items;
  const { railRef, canScrollLeft, canScrollRight, scroll, handleFocusCapture } = useHorizontalScroll([visibleItems, isLandscape]);

  if (!visibleItems?.length) return null;

  return (
    <section className="mb-10 sm:mb-14">
      <div className="mx-auto mb-4 flex max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] items-end justify-between gap-4 px-4 sm:px-10 md:px-16 tv:px-24">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-200">For you</p>
          <h2 className="mt-2 text-2xl font-black text-white sm:text-3xl 3xl:text-4xl">Continue Watching</h2>
        </div>
        <ScrollArrows
          canScrollLeft={canScrollLeft}
          canScrollRight={canScrollRight}
          onScroll={(dir) => scroll(dir, isLandscape ? 900 : 700)}
        />
      </div>

      <div
        ref={railRef}
        onFocusCapture={handleFocusCapture}
        className="premium-row-scroll no-scrollbar mx-auto flex max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] gap-3 sm:gap-4 overflow-x-auto px-4 sm:px-10 md:px-16 tv:px-24"
        style={
          tvMode
            ? {
                paddingTop: '0.5rem',
                paddingBottom: '0.75rem',
                overflowY: 'visible',
                scrollbarWidth: 'none',
                msOverflowStyle: 'none',
              }
            : {
                paddingTop: isLandscape ? '6.5rem' : '5rem',
                paddingBottom: isLandscape ? '7rem' : '5rem',
                marginTop: isLandscape ? '-6.5rem' : '-5rem',
                marginBottom: isLandscape ? '-7rem' : '-5rem',
                overflowY: 'visible',
                scrollbarWidth: 'none',
                msOverflowStyle: 'none',
              }
        }
      >
        {visibleItems.map((item) => {
          const mediaType = item.media_type === 'tv' ? 'tv' : 'movie';
          const progressPercent = Math.max(0, Math.min(100, Math.round(Number(item.progress_percent || 0))));
          const remainingPercent = Math.max(0, 100 - progressPercent);
          return (
            <div
              key={`${mediaType}:${item.id}`}
              className={`relative z-[1] shrink-0 snap-start ${
                tvMode ? '' : 'transition-all hover:z-[99] focus-within:z-[99]'
              } ${
                isLandscape
                  ? tvMode
                    ? 'w-[250px] sm:w-[290px]'
                    : 'w-[250px] sm:w-[340px] md:w-[380px] lg:w-[420px] 3xl:w-[480px] tv:w-[540px]'
                  : tvMode
                    ? 'w-[155px] sm:w-[178px] md:w-[195px]'
                    : 'w-[140px] sm:w-[176px] md:w-[192px] 3xl:w-[230px] tv:w-[260px]'
              }`}
            >
              <MovieGridCard
                movie={{ ...item, badges: ['Continue Watching'] }}
                kind={mediaType}
                progress={item.progress_percent}
                completed={item.completed}
                enablePreview={!tvMode}
              />
              <div className="mt-2 flex items-center justify-between px-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
                <span>{mediaType === 'tv' ? 'Series' : 'Movie'}</span>
                <span>{remainingPercent}% left</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function Home() {
  const { user } = useAuth();
  const tvMode = useTvMode();
  const [data, setData] = useState(() => readFastCache('narmax:cache:home'));
  const [err, setErr] = useState(null);
  const [retrying, setRetrying] = useState(false);
  const [continueWatching, setContinueWatching] = useState([]);
  const [publicParties, setPublicParties] = useState([]);

  const loadHome = useCallback((isRetry = false) => {
    if (isRetry) {
      setRetrying(true);
      setErr(null);
    }
    api
      .get('/api/tmdb/home')
      .then((r) => {
        setData(r.data);
        writeFastCache('narmax:cache:home', r.data);
        setErr(null);
      })
      .catch((e) => {
        if (!readFastCache('narmax:cache:home')) {
          setErr(e.response?.data?.message || 'Unable to connect to the catalog server.');
          toast.error('Could not load catalog');
        }
      })
      .finally(() => {
        setRetrying(false);
      });
  }, []);

  useEffect(() => {
    loadHome(false);
    const onTasteUpdated = () => loadHome(false);
    window.addEventListener('narmax:taste-updated', onTasteUpdated);
    return () => window.removeEventListener('narmax:taste-updated', onTasteUpdated);
  }, [loadHome, user?.id, user?.onboarding_completed]);

  useEffect(() => {
    const loadPublicParties = () => {
      api
        .get('/api/watch-party/public', { params: { _t: Date.now() } })
        .then((res) => setPublicParties(res.data?.rooms || []))
        .catch(() => {});
    };
    loadPublicParties();
    const timer = window.setInterval(() => {
      if (!document.hidden) loadPublicParties();
    }, 8000);
    window.addEventListener('narmax:watch-party-updated', loadPublicParties);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('narmax:watch-party-updated', loadPublicParties);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setContinueWatching([]);
      return;
    }
    api
      .get('/api/user/history')
      .then((response) => {
        const unique = new Set();
        const rows = (response.data.history || [])
          .filter((item) => item?.tmdb_id && Number(item.progress_percent || 0) > 0 && !item.completed)
          .sort((a, b) => String(b.watched_at || '').localeCompare(String(a.watched_at || '')))
          .filter((item) => {
            const mediaType = item.media_type === 'tv' ? 'tv' : 'movie';
            const key = `${mediaType}:${item.tmdb_id}`;
            if (unique.has(key)) return false;
            unique.add(key);
            return true;
          })
          .slice(0, 18)
          .map((item) => ({
            id: item.tmdb_id,
            title: item.title || 'Untitled',
            poster_path: item.image || null,
            backdrop_path: null,
            vote_average: item.rating ?? null,
            media_type: item.media_type === 'tv' ? 'tv' : 'movie',
            progress_percent: Number(item.progress_percent || 0),
            completed: !!item.completed,
          }));
        setContinueWatching(rows);
      })
      .catch(() => setContinueWatching([]));
  }, [user]);

  const hasContinueWatching = continueWatching.length > 0;

  if (err && !data) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4 py-16">
        <div className="glass-panel max-w-md rounded-3xl p-8 text-center shadow-2xl">
          <p className="text-xs font-black uppercase tracking-[0.25em] text-narmax-red">Connection Issue</p>
          <h1 className="mt-3 text-2xl font-black text-white">Catalog Unavailable</h1>
          <p className="mt-2 text-sm text-zinc-400">{err}</p>
          <button
            type="button"
            onClick={() => loadHome(true)}
            disabled={retrying}
            className="mt-6 rounded-full bg-narmax-red px-6 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {retrying ? 'Retrying...' : 'Retry Loading'}
          </button>
        </div>
      </div>
    );
  }

  if (!data) return <SkeletonHome />;

  if (tvMode) {
    return (
      <>
        <Helmet>
          <title>NARMAX TV — Stream Movies &amp; TV Shows</title>
        </Helmet>
        <TvHomeView
          data={data}
          continueWatching={continueWatching}
          publicParties={publicParties}
        />
      </>
    );
  }

  return (
    <div>
      <Helmet>
        <title>NARMAX — Stream Movies &amp; TV Shows</title>
        <meta name="description" content="Stream popular movies, trending TV series, and anime with an immersive cinematic streaming experience on NARMAX." />
      </Helmet>
      <HeroCarousel />
      <div className={`relative z-10 space-y-4 ${tvMode ? 'pt-4 pb-14' : 'pt-8 pb-20 sm:pt-12'}`}>
        {!tvMode && <NewYear2027Banner movies={[...(data.trending || []), ...(data.popular || [])]} />}

        {hasContinueWatching && <ContinueWatchingRow items={continueWatching} tvMode={tvMode} />}

        {/* Browse by Provider Row */}
        <BrowseByProvider />

        {/* Live Public Watch Together ("Watch with me?") Red Cards */}
        {publicParties.length > 0 && (
          <section className="mb-10 sm:mb-14">
            <div className="mx-auto mb-4 flex max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] items-end justify-between gap-4 px-4 sm:px-10 md:px-16 tv:px-24">
              <div>
                <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.24em] text-[#ff4d57]">
                  <span className="h-2 w-2 rounded-full bg-[#e50914] animate-pulse" />
                  Live Public Watch Together
                </p>
                <h2 className="mt-1.5 text-2xl font-black text-white sm:text-3xl 3xl:text-4xl">
                  Watch with me?
                </h2>
              </div>
              <Link
                to="/watch-together"
                className="rounded-full border border-red-500/40 bg-red-600/15 px-4 py-1.5 text-xs font-bold text-red-200 transition hover:bg-red-600/30 hover:text-white"
              >
                All Rooms →
              </Link>
            </div>

            <div className="premium-row-scroll no-scrollbar mx-auto flex max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] gap-3.5 sm:gap-4 overflow-x-auto px-4 sm:px-10 md:px-16 tv:px-24">
              {publicParties.map((room) => (
                <Link
                  key={room.code}
                  to={`/watch-party/${room.code}`}
                  className="group relative w-[165px] sm:w-[195px] md:w-[210px] shrink-0 overflow-hidden rounded-2xl border-2 border-[#e50914] bg-gradient-to-b from-[#45090d] via-[#1c0407] to-black shadow-[0_12px_34px_rgba(229,9,20,0.4)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_42px_rgba(229,9,20,0.65)]"
                >
                  <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#220609]">
                    {room.poster ? (
                      <img
                        src={room.poster}
                        alt={room.title}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs font-bold text-red-100">
                        {room.title}
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2a0407] via-red-950/20 to-red-950/35" />

                    {/* Red "Watch with me?" Badge */}
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#e50914] px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white shadow-lg">
                      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                      Watch with me?
                    </span>

                    {/* Member count pill */}
                    <span className="absolute top-2.5 right-2.5 rounded-full bg-black/80 px-2 py-0.5 text-[10px] font-bold text-red-200 ring-1 ring-red-500/40">
                      {room.member_count}/4
                    </span>

                    {/* Bottom card info */}
                    <div className="absolute bottom-0 left-0 right-0 p-3">
                      <p className="line-clamp-1 text-sm font-black text-white drop-shadow">
                        {room.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] font-semibold text-red-200">
                        Host: {room.host_username || 'Member'}
                      </p>
                      <span className="mt-2 inline-flex w-full items-center justify-center rounded-lg bg-[#e50914] py-1.5 text-[11px] font-black text-white transition group-hover:bg-red-500">
                        Watch with me? →
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {data.recommended?.length > 0 && (
          <Row title="Recommended For You" movies={data.recommended} />
        )}

        <Row title="Trending Now" movies={data.trending} large />
        <Row title="Editor's Radar" movies={data.popular} />
        <Row title="Top Rated" movies={data.topRated} />
        {(tvMode ? (data.categories || []).slice(0, 4) : (data.categories || [])).map((cat) => (
          <div key={cat.genre.id}>
            <Row title={cat.genre.name} movies={cat.results} />
          </div>
        ))}
      </div>
    </div>
  );
}
