import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client.js';
import HeroCarousel from '../components/HeroCarousel.jsx';
import MovieGridCard from '../components/MovieGridCard.jsx';
import Row from '../components/Row.jsx';
import BrowseByProvider from '../components/BrowseByProvider.jsx';
import SkeletonHome from '../components/SkeletonHome.jsx';
import ScrollArrows from '../components/ScrollArrows.jsx';
import { useHorizontalScroll } from '../hooks/useHorizontalScroll.js';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { Helmet } from 'react-helmet-async';
import AdSlot from '../components/AdSlot.jsx';

function ContinueWatchingRow({ items }) {
  const { cardStyle } = usePreferences() || {};
  const isLandscape = cardStyle === 'backdrops';
  const { railRef, canScrollLeft, canScrollRight, scroll, handleFocusCapture } = useHorizontalScroll([items, isLandscape]);

  if (!items?.length) return null;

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
        style={{
          paddingTop: isLandscape ? '6.5rem' : '5rem',
          paddingBottom: isLandscape ? '7rem' : '5rem',
          marginTop: isLandscape ? '-6.5rem' : '-5rem',
          marginBottom: isLandscape ? '-7rem' : '-5rem',
          overflowY: 'visible',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        {items.map((item) => {
          const mediaType = item.media_type === 'tv' ? 'tv' : 'movie';
          const progressPercent = Math.max(0, Math.min(100, Math.round(Number(item.progress_percent || 0))));
          const remainingPercent = Math.max(0, 100 - progressPercent);
          return (
            <div
              key={`${mediaType}:${item.id}`}
              className={`relative z-[1] shrink-0 snap-start transition-all hover:z-[99] focus-within:z-[99] ${
                isLandscape
                  ? 'w-[250px] sm:w-[340px] md:w-[380px] lg:w-[420px] 3xl:w-[480px] tv:w-[540px]'
                  : 'w-[140px] sm:w-[176px] md:w-[192px] 3xl:w-[230px] tv:w-[260px]'
              }`}
            >
              <MovieGridCard
                movie={{ ...item, badges: ['Continue Watching'] }}
                kind={mediaType}
                progress={item.progress_percent}
                completed={item.completed}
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
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [retrying, setRetrying] = useState(false);
  const [continueWatching, setContinueWatching] = useState([]);

  const loadHome = useCallback((isRetry = false) => {
    if (isRetry) {
      setRetrying(true);
      setErr(null);
    }
    api
      .get('/api/tmdb/home')
      .then((r) => {
        setData(r.data);
        setErr(null);
      })
      .catch((e) => {
        setErr(e.response?.data?.message || 'Unable to connect to the catalog server.');
        toast.error('Could not load catalog');
      })
      .finally(() => {
        setRetrying(false);
      });
  }, []);

  useEffect(() => {
    loadHome(false);
  }, [loadHome]);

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

  return (
    <div>
      <Helmet>
        <title>NARMAX — Stream Movies &amp; TV Shows</title>
        <meta name="description" content="Stream popular movies, trending TV series, and anime with an immersive cinematic streaming experience on NARMAX." />
      </Helmet>
      <HeroCarousel />
      <div className="relative z-10 space-y-4 pt-12 pb-20 sm:pt-16">
        <div className="mx-auto max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] px-4 pb-6 sm:px-10 md:px-16 tv:px-24">
          <AdSlot
            format="homeHero"
            slotId="home-hero-ad"
            className="!border-solid !border-white/10 bg-gradient-to-r from-black/80 via-white/[0.05] to-black/80 shadow-[0_8px_40px_rgba(0,0,0,0.8)] backdrop-blur-md"
          />
        </div>

        {hasContinueWatching && <ContinueWatchingRow items={continueWatching} />}

        {/* Browse by Provider Row */}
        <BrowseByProvider />

        {/* Dedicated Anime & Manga Portals */}
        <div className="mx-auto grid max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] gap-4 px-4 pb-4 sm:grid-cols-2 sm:px-10 md:px-16 tv:px-24">
          <Link
            to="/anime"
            className="group relative overflow-hidden rounded-2xl border border-fuchsia-400/25 bg-gradient-to-r from-[#1a0b2e] via-[#120926] to-[#080514] p-6 transition hover:border-rose-400/70 hover:shadow-[0_12px_40px_rgba(244,63,94,0.25)]"
          >
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-rose-500/20 blur-2xl transition group-hover:bg-rose-500/35" />
            <div className="relative flex items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-rose-300">
                  アニメ · Dedicated UI
                </span>
                <h3 className="mt-2 text-xl sm:text-2xl font-black text-white">Enter NARMAX Anime</h3>
                <p className="mt-1 text-xs sm:text-sm text-zinc-300">
                  Stream 30,000+ anime in our custom HLS Player with Sub/Dub &amp; Quality selector.
                </p>
              </div>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-600 text-lg font-black text-white shadow-lg transition group-hover:translate-x-1">
                →
              </span>
            </div>
          </Link>

          <Link
            to="/manga"
            className="group relative overflow-hidden rounded-2xl border border-cyan-400/25 bg-gradient-to-r from-[#071828] via-[#091224] to-[#050812] p-6 transition hover:border-cyan-400/70 hover:shadow-[0_12px_40px_rgba(34,211,238,0.2)]"
          >
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-cyan-500/15 blur-2xl transition group-hover:bg-cyan-500/30" />
            <div className="relative flex items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-cyan-300">
                  Manga Reader
                </span>
                <h3 className="mt-2 text-xl sm:text-2xl font-black text-white">Read Manga &amp; Manhwa</h3>
                <p className="mt-1 text-xs sm:text-sm text-zinc-300">
                  Vertical scroll &amp; single-page reader across WeebCentral, MangaPill &amp; MangaDex.
                </p>
              </div>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 text-lg font-black text-black shadow-lg transition group-hover:translate-x-1">
                →
              </span>
            </div>
          </Link>
        </div>

        <Row title="Trending Now" movies={data.trending} large />
        <Row title="Editor's Radar" movies={data.popular} />

        <div className="mx-auto max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] px-4 py-6 sm:px-10 md:px-16 tv:px-24">
          <AdSlot format="infeed" slotId="home-infeed-1" />
        </div>

        <Row title="Top Rated" movies={data.topRated} />
        {data.categories?.map((cat, idx) => (
          <div key={cat.genre.id}>
            <Row title={cat.genre.name} movies={cat.results} />
            {idx === 2 && (
              <div className="mx-auto max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] px-4 py-6 sm:px-10 md:px-16 tv:px-24">
                <AdSlot format="infeed" slotId="home-infeed-2" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
