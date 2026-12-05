import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { readFastCache, writeFastCache } from '../../lib/fastCache.js';
import { useHorizontalScroll } from '../../hooks/useHorizontalScroll.js';

const FALLBACK_BACKDROP = 'https://image.tmdb.org/t/p/w1280/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg';

function TvLandscapeRow({ title, items, defaultKind = 'movie', isRedParty = false, viewAllTo = null }) {
  const visible = (items || []).slice(0, 12);
  const { railRef, canScrollLeft, canScrollRight, scroll, handleFocusCapture } = useHorizontalScroll([visible.length]);

  if (!visible.length) return null;

  return (
    <section className="mb-6">
      <div className="mb-2.5 flex items-center justify-between px-4 sm:px-6">
        <div className="flex items-center">
          {isRedParty && (
            <span
              className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#e50914]"
              style={{ backgroundColor: '#e50914' }}
            />
          )}
          <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white" style={{ color: '#ffffff' }}>
            {title}
          </h2>
        </div>

        <div className="flex items-center">
          {viewAllTo && (
            <Link
              to={viewAllTo}
              className="mr-3 rounded-full border border-red-500/40 bg-red-600/20 px-3 py-1 text-xs font-bold text-white"
              style={{ marginRight: '10px' }}
            >
              All Rooms
            </Link>
          )}
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scroll(-1, 560)}
              aria-label={`Scroll ${title} left`}
              className="mr-1.5 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/80 text-white"
              style={{ marginRight: '6px' }}
            >
              ‹
            </button>
          )}
          {canScrollRight && (
            <button
              type="button"
              onClick={() => scroll(1, 560)}
              aria-label={`Scroll ${title} right`}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/80 text-white"
            >
              ›
            </button>
          )}
        </div>
      </div>

      <div
        ref={railRef}
        onFocusCapture={handleFocusCapture}
        className="premium-row-scroll row-scroll flex overflow-x-auto px-4 sm:px-6 pb-2"
      >
        {visible.map((item) => {
          if (isRedParty) {
            return (
              <Link
                key={item.code}
                to={`/watch-party/${item.code}`}
                className="relative shrink-0 snap-start overflow-hidden rounded-xl border-2 border-[#e50914] bg-zinc-950"
                style={{ width: '230px', height: '130px', marginRight: '12px' }}
              >
                <img
                  src={item.poster || FALLBACK_BACKDROP}
                  alt={item.title}
                  className="h-full w-full object-cover opacity-80"
                  loading="lazy"
                  decoding="async"
                />
                <div
                  className="absolute top-0 right-0 bottom-0 left-0 flex flex-col justify-between p-2.5"
                  style={{ background: 'linear-gradient(to top, rgba(40,4,7,0.96) 0%, rgba(0,0,0,0.25) 60%)' }}
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[#e50914] px-2 py-0.5 text-[10px] font-black text-white">
                      Watch with me?
                    </span>
                    <span className="rounded-full bg-black/80 px-2 py-0.5 text-[10px] font-bold text-white">
                      {item.member_count}/4
                    </span>
                  </div>
                  <div>
                    <p className="line-clamp-1 text-xs font-extrabold text-white">{item.title}</p>
                    <p className="truncate text-[10px] text-red-200">Host: {item.host_username || 'Member'}</p>
                  </div>
                </div>
              </Link>
            );
          }

          const mediaType =
            item?.media_type === 'tv'
              ? 'tv'
              : item?.media_type === 'movie'
                ? 'movie'
                : defaultKind === 'tv'
                  ? 'tv'
                  : 'movie';
          const detailPath = mediaType === 'tv' ? `/tv/${item.id}` : `/movie/${item.id}`;
          const imgSrc = item.backdrop_path || item.poster_path || FALLBACK_BACKDROP;
          const pct = Math.max(0, Math.min(100, Math.round(Number(item.progress_percent || 0))));

          return (
            <Link
              key={`${mediaType}:${item.id}:${title}`}
              to={detailPath}
              className="relative shrink-0 snap-start overflow-hidden rounded-xl border border-white/15 bg-zinc-900"
              style={{ width: '226px', height: '128px', marginRight: '12px' }}
            >
              <img
                src={imgSrc}
                alt={item.title || item.name || ''}
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
              <div
                className="pointer-events-none absolute top-0 right-0 bottom-0 left-0 flex flex-col justify-end p-2.5"
                style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)' }}
              >
                <p className="line-clamp-1 text-xs font-extrabold text-white" style={{ color: '#ffffff' }}>
                  {item.title || item.name || 'Untitled'}
                </p>
                <div className="mt-0.5 flex items-center justify-between text-[10px] text-zinc-300">
                  <span>{mediaType === 'tv' ? 'Series' : 'Movie'}</span>
                  {item.vote_average ? (
                    <span className="font-bold text-[#56cfe1]" style={{ color: '#56cfe1' }}>
                      {Number(item.vote_average).toFixed(1)} ★
                    </span>
                  ) : null}
                </div>
                {pct > 0 && (
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/25">
                    <div className="h-full bg-[#e50914]" style={{ width: `${pct}%`, backgroundColor: '#e50914' }} />
                  </div>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default function TvHomeView({ data, continueWatching = [], publicParties = [] }) {
  const { user } = useAuth();
  const [slides, setSlides] = useState(() => readFastCache('narmax:cache:hero') || []);
  const [active, setActive] = useState(0);
  const [inListMap, setInListMap] = useState({});

  useEffect(() => {
    let cancelled = false;
    api
      .get('/api/tmdb/hero')
      .then((res) => {
        if (cancelled) return;
        const list = res.data?.slides || [];
        if (list.length > 0) {
          setSlides(list);
          writeFastCache('narmax:cache:hero', list);
        }
      })
      .catch(() => {
        if (!cancelled && data?.trending?.length) {
          setSlides(data.trending.slice(0, 8));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [data?.trending]);

  const effectiveSlides = slides.length > 0 ? slides : (data?.trending || []).slice(0, 8);
  const slide = effectiveSlides[active] || effectiveSlides[0];
  const isTv = slide?.media_type === 'tv';
  const slideKey = slide ? `${isTv ? 'tv' : 'movie'}:${slide.id}` : '';
  const isInList = Boolean(slideKey && inListMap[slideKey]);

  const go = useCallback(
    (dir) => {
      if (effectiveSlides.length < 2) return;
      setActive((cur) => (cur + dir + effectiveSlides.length) % effectiveSlides.length);
    },
    [effectiveSlides.length]
  );

  const handleToggleMyList = async () => {
    if (!slide?.id) return;
    if (!user) {
      toast.error('Sign in to save titles to My List');
      return;
    }
    try {
      if (isInList) {
        const { data: st } = await api.get('/api/user/favorite-status', {
          params: { tmdbId: slide.id, ...(isTv ? { type: 'tv' } : {}) },
        });
        if (st?.movieId) await api.delete(`/api/user/favorites/${st.movieId}`);
        setInListMap((prev) => ({ ...prev, [slideKey]: false }));
        toast.success('Removed from My List');
      } else {
        await api.post('/api/user/favorites', {
          tmdbId: slide.id,
          title: slide.title || slide.name,
          overview: slide.overview,
          poster_path: slide.poster_path || slide.backdrop_path,
          vote_average: slide.vote_average,
          ...(isTv ? { media_type: 'tv' } : {}),
        });
        setInListMap((prev) => ({ ...prev, [slideKey]: true }));
        toast.success('Added to My List');
      }
    } catch {
      toast.error('Could not update My List');
    }
  };

  const year = String(slide?.release_date || slide?.first_air_date || '').slice(0, 4);
  const rating = slide?.vote_average ? Number(slide.vote_average).toFixed(1) : null;
  const watchPath = slide ? (isTv ? `/watch/${slide.id}?type=tv&season=1&episode=1` : `/watch/${slide.id}`) : '/';
  const detailPath = slide ? (isTv ? `/tv/${slide.id}` : `/movie/${slide.id}`) : '/';

  return (
    <div className="min-h-screen bg-black text-white pb-12" style={{ backgroundColor: '#000000', color: '#ffffff' }}>
      {/* Netflix-style Pictures-Only Hero Spotlight (Fits cleanly above row 1 on TV screen) */}
      {slide && (
        <section
          aria-label="Featured title"
          className="relative overflow-hidden bg-black"
          style={{ height: '50vh', minHeight: '295px', maxHeight: '450px' }}
        >
          <img
            src={slide.backdrop_path || slide.poster_path || FALLBACK_BACKDROP}
            alt={slide.title || slide.name || ''}
            decoding="async"
            className="absolute top-0 right-0 bottom-0 h-full w-full object-cover object-top"
          />

          {/* Smooth Left & Bottom Black Scrims */}
          <div
            className="pointer-events-none absolute top-0 right-0 bottom-0 left-0"
            style={{
              background:
                'linear-gradient(to right, #000000 0%, rgba(0,0,0,0.92) 34%, rgba(0,0,0,0.45) 62%, rgba(0,0,0,0.12) 100%)',
            }}
          />
          <div
            className="pointer-events-none absolute top-0 right-0 bottom-0 left-0"
            style={{
              background:
                'linear-gradient(to top, #000000 0%, rgba(0,0,0,0.72) 28%, transparent 72%)',
            }}
          />

          <div className="relative z-10 flex h-full flex-col justify-end px-4 pb-6 sm:px-6 sm:pb-8">
            <div style={{ maxWidth: '580px' }}>
              <div className="mb-1.5 flex items-center text-[11px] font-black uppercase tracking-[0.24em] text-zinc-200">
                <span className="mr-1.5 font-black text-[#e50914]" style={{ color: '#e50914', marginRight: '6px' }}>
                  N
                </span>
                <span>{isTv ? 'SERIES' : 'FILM'}</span>
              </div>

              <h1
                className="line-clamp-1 text-2xl sm:text-3xl lg:text-4xl font-black uppercase tracking-tight text-white"
                style={{ color: '#ffffff' }}
              >
                {slide.title || slide.name}
              </h1>

              <div className="mt-2 flex flex-wrap items-center text-xs font-bold text-zinc-300">
                {year && (
                  <span className="mr-2.5" style={{ marginRight: '10px' }}>
                    {year}
                  </span>
                )}
                {rating && (
                  <span className="mr-2.5 text-amber-300" style={{ marginRight: '10px' }}>
                    ★ {rating}
                  </span>
                )}
                <span className="rounded border border-white/25 bg-white/10 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                  HD
                </span>
              </div>

              {/* Netflix TV Hero Action Buttons */}
              <div className="mt-4 flex flex-wrap items-center">
                <Link
                  to={watchPath}
                  className="inline-flex items-center overflow-hidden rounded-md bg-white px-5 py-2 text-sm font-black text-black"
                  style={{ backgroundColor: '#ffffff', color: '#000000', marginRight: '10px' }}
                >
                  <span className="mr-1.5">▶</span>
                  <span>Play</span>
                </Link>

                <button
                  type="button"
                  onClick={handleToggleMyList}
                  className="inline-flex items-center rounded-md border border-white/20 bg-white/15 px-4 py-2 text-sm font-bold text-white"
                  style={{ backgroundColor: 'rgba(255,255,255,0.14)', color: '#ffffff', marginRight: '10px' }}
                >
                  {isInList ? '✓ My List' : '+ My List'}
                </button>

                <Link
                  to={detailPath}
                  className="inline-flex items-center rounded-md border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold text-white"
                  style={{ backgroundColor: 'rgba(255,255,255,0.1)', color: '#ffffff' }}
                >
                  More Info
                </Link>
              </div>

              {slide.overview && (
                <p className="mt-3 line-clamp-2 text-xs sm:text-sm leading-relaxed text-zinc-300">
                  {slide.overview}
                </p>
              )}
            </div>

            {/* Bottom-right featured slide switcher */}
            {effectiveSlides.length > 1 && (
              <div className="mt-3 flex items-center justify-between sm:justify-end">
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label="Previous featured title"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/75 text-white"
                  style={{ marginRight: '8px' }}
                >
                  ‹
                </button>
                <span className="text-[11px] font-bold text-zinc-400" style={{ marginRight: '8px' }}>
                  {active + 1} / {effectiveSlides.length}
                </span>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label="Next featured title"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/75 text-white"
                >
                  ›
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Immediately Visible Netflix TV Landscape Rows */}
      <div className="pt-2">
        {continueWatching.length > 0 && (
          <TvLandscapeRow title="Continue Watching" items={continueWatching} />
        )}
        {publicParties.length > 0 && (
          <TvLandscapeRow
            title="Watch with me?"
            items={publicParties}
            isRedParty
            viewAllTo="/watch-together"
          />
        )}
        {data.recommended?.length > 0 && (
          <TvLandscapeRow title="Recommended For You" items={data.recommended} />
        )}
        <TvLandscapeRow title="Trending Now" items={data.trending} />
        <TvLandscapeRow title="Popular on NARMAX" items={data.popular} />
        <TvLandscapeRow title="Top Rated" items={data.topRated} />
        {(data.categories || []).slice(0, 4).map((cat) => (
          <TvLandscapeRow
            key={cat.genre.id}
            title={cat.genre.name}
            items={cat.results}
          />
        ))}
      </div>
    </div>
  );
}
