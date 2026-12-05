import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { readFastCache, writeFastCache } from '../../lib/fastCache.js';
import { useHorizontalScroll } from '../../hooks/useHorizontalScroll.js';

const FALLBACK_BACKDROP = 'https://image.tmdb.org/t/p/w1280/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg';

function TvLandscapeRow({ title, eyebrow = null, items, defaultKind = 'movie', isRedParty = false, viewAllTo = null }) {
  const visible = (items || []).slice(0, 12);
  const { railRef, canScrollLeft, canScrollRight, scroll, handleFocusCapture } = useHorizontalScroll([visible.length]);

  if (!visible.length) return null;

  return (
    <section className="mb-7">
      <div className="mb-2.5 flex items-center justify-between px-4 sm:px-7">
        <div>
          {eyebrow && (
            <p
              className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#56cfe1]"
              style={{ color: isRedParty ? '#ff4d57' : '#56cfe1' }}
            >
              {eyebrow}
            </p>
          )}
          <div className="flex items-center">
            {isRedParty && (
              <span
                className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#e50914]"
                style={{ backgroundColor: '#e50914', marginRight: '8px' }}
              />
            )}
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white" style={{ color: '#ffffff' }}>
              {title}
            </h2>
          </div>
        </div>

        <div className="flex items-center">
          {viewAllTo && (
            <Link
              to={viewAllTo}
              className="rounded-full border border-red-500/40 bg-red-600/20 px-3 py-1 text-xs font-bold text-white"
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
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/85 text-sm font-bold text-white"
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
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/85 text-sm font-bold text-white"
            >
              ›
            </button>
          )}
        </div>
      </div>

      <div
        ref={railRef}
        onFocusCapture={handleFocusCapture}
        className="premium-row-scroll row-scroll flex overflow-x-auto px-4 sm:px-7 pb-2"
      >
        {visible.map((item) => {
          if (isRedParty) {
            return (
              <Link
                key={item.code}
                to={`/watch-party/${item.code}`}
                className="tv-landscape-card relative shrink-0 snap-start overflow-hidden rounded-xl border-2 border-[#e50914] bg-zinc-950"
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
                  style={{ background: 'linear-gradient(to top, rgba(40,4,7,0.96) 0%, rgba(0,0,0,0.22) 60%)' }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="rounded-full bg-[#e50914] px-2 py-0.5 text-[10px] font-black text-white"
                      style={{ backgroundColor: '#e50914', color: '#ffffff' }}
                    >
                      Watch with me?
                    </span>
                    <span className="rounded-full bg-black/80 px-2 py-0.5 text-[10px] font-bold text-white">
                      {item.member_count}/4
                    </span>
                  </div>
                  <div>
                    <p className="line-clamp-1 text-xs font-extrabold text-white" style={{ color: '#ffffff' }}>
                      {item.title}
                    </p>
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
          const year = String(item.release_date || item.first_air_date || '').slice(0, 4);

          return (
            <Link
              key={`${mediaType}:${item.id}:${title}`}
              to={detailPath}
              className="tv-landscape-card relative shrink-0 snap-start overflow-hidden rounded-xl border border-white/15 bg-zinc-900"
            >
              <img
                src={imgSrc}
                alt={item.title || item.name || ''}
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
              <div
                className="pointer-events-none absolute top-0 right-0 bottom-0 left-0 flex flex-col justify-between p-2.5"
                style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.35) 52%, transparent 100%)' }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-zinc-200"
                    style={{ backgroundColor: 'rgba(0,0,0,0.75)', color: '#e4e4e7' }}
                  >
                    {mediaType === 'tv' ? 'SERIES' : 'FILM'}
                  </span>
                  {item.vote_average ? (
                    <span
                      className="rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-[#56cfe1]"
                      style={{ backgroundColor: 'rgba(0,0,0,0.75)', color: '#56cfe1' }}
                    >
                      ★ {Number(item.vote_average).toFixed(1)}
                    </span>
                  ) : null}
                </div>

                <div>
                  <p className="line-clamp-1 text-xs sm:text-[13px] font-extrabold text-white" style={{ color: '#ffffff' }}>
                    {item.title || item.name || 'Untitled'}
                  </p>
                  {year && (
                    <p className="text-[10px] font-semibold text-zinc-400" style={{ color: '#a1a1aa' }}>
                      {year}
                    </p>
                  )}
                  {pct > 0 && (
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/25">
                      <div className="h-full bg-[#e50914]" style={{ width: `${pct}%`, backgroundColor: '#e50914' }} />
                    </div>
                  )}
                </div>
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
  const spotlightChoices = effectiveSlides.slice(0, 4);

  return (
    <div className="min-h-screen bg-black text-white pb-12" style={{ backgroundColor: '#000000', color: '#ffffff' }}>
      {/* Netflix-style Pictures-Only Hero Spotlight + Right Featured Selector */}
      {slide && (
        <section
          aria-label="Featured title"
          className="relative overflow-hidden bg-black"
          style={{ height: '52vh', minHeight: '310px', maxHeight: '470px' }}
        >
          <img
            src={slide.backdrop_path || slide.poster_path || FALLBACK_BACKDROP}
            alt={slide.title || slide.name || ''}
            decoding="async"
            className="absolute top-0 right-0 bottom-0 left-0 h-full w-full object-cover object-top"
          />

          {/* Cinematic Left + Bottom Dark Scrims */}
          <div
            className="pointer-events-none absolute top-0 right-0 bottom-0 left-0"
            style={{
              background:
                'linear-gradient(to right, #000000 0%, rgba(0,0,0,0.94) 36%, rgba(0,0,0,0.52) 64%, rgba(0,0,0,0.22) 100%)',
            }}
          />
          <div
            className="pointer-events-none absolute top-0 right-0 bottom-0 left-0"
            style={{
              background:
                'linear-gradient(to top, #000000 0%, rgba(0,0,0,0.78) 26%, transparent 72%)',
            }}
          />

          <div className="relative z-10 flex h-full items-end justify-between px-4 pb-6 sm:px-7 sm:pb-8">
            {/* Left Content Block */}
            <div style={{ maxWidth: '580px' }}>
              <div className="mb-1.5 flex items-center text-[11px] font-black uppercase tracking-[0.26em] text-zinc-200">
                <span className="font-black text-[#e50914]" style={{ color: '#e50914', marginRight: '6px' }}>
                  N
                </span>
                <span>{isTv ? 'SERIES' : 'FILM'}</span>
              </div>

              <h1
                className="line-clamp-2 text-2xl sm:text-3xl lg:text-4xl font-black uppercase tracking-tight text-white"
                style={{ color: '#ffffff' }}
              >
                {slide.title || slide.name}
              </h1>

              <div className="mt-2 flex flex-wrap items-center text-xs font-bold text-zinc-300">
                {year && (
                  <span style={{ marginRight: '10px' }}>
                    {year}
                  </span>
                )}
                {rating && (
                  <span className="text-amber-300" style={{ color: '#fcd34d', marginRight: '10px' }}>
                    ★ {rating}/10
                  </span>
                )}
                <span
                  className="rounded border border-white/30 bg-white/10 px-2 py-0.5 text-[10px] font-extrabold text-white"
                  style={{ marginRight: '8px' }}
                >
                  HD 1080p
                </span>
              </div>

              {/* Action Buttons */}
              <div className="mt-4 flex flex-wrap items-center">
                <Link
                  to={watchPath}
                  className="inline-flex items-center overflow-hidden rounded-md bg-white px-5 py-2 text-sm font-black text-black"
                  style={{ backgroundColor: '#ffffff', color: '#000000', marginRight: '10px', marginBottom: '6px' }}
                >
                  <span className="text-[#e50914]" style={{ color: '#e50914', marginRight: '7px' }}>▶</span>
                  <span>Play</span>
                </Link>

                <button
                  type="button"
                  onClick={handleToggleMyList}
                  className="inline-flex items-center rounded-md border border-white/25 bg-white/15 px-4 py-2 text-sm font-bold text-white"
                  style={{ backgroundColor: 'rgba(255,255,255,0.16)', color: '#ffffff', marginRight: '10px', marginBottom: '6px' }}
                >
                  {isInList ? '✓ My List' : '+ My List'}
                </button>

                <Link
                  to={detailPath}
                  className="inline-flex items-center rounded-md border border-white/25 bg-black/55 px-4 py-2 text-sm font-bold text-white"
                  style={{ backgroundColor: 'rgba(0,0,0,0.55)', color: '#ffffff', marginBottom: '6px' }}
                >
                  More Info
                </Link>
              </div>

              {slide.overview && (
                <p className="mt-2.5 line-clamp-2 text-xs sm:text-sm leading-relaxed text-zinc-300" style={{ color: '#d4d4d8' }}>
                  {slide.overview}
                </p>
              )}
            </div>

            {/* Right Vertical Featured Selector Rail (Netflix TV style) */}
            {spotlightChoices.length > 1 && (
              <div className="hidden md:flex flex-col items-end" style={{ width: '215px' }}>
                <div className="mb-1.5 flex items-center">
                  <button
                    type="button"
                    onClick={() => go(-1)}
                    aria-label="Previous featured"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black/75 text-xs font-bold text-white"
                    style={{ marginRight: '6px' }}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() => go(1)}
                    aria-label="Next featured"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black/75 text-xs font-bold text-white"
                  >
                    ›
                  </button>
                </div>

                {spotlightChoices.map((choice, idx) => {
                  const selected = idx === active;
                  return (
                    <button
                      key={choice.id || idx}
                      type="button"
                      onClick={() => setActive(idx)}
                      className={`flex w-full items-center overflow-hidden rounded-lg border p-1.5 text-left ${
                        selected ? 'border-[#e50914] bg-black/85' : 'border-white/15 bg-black/55 hover:border-white/40'
                      }`}
                      style={{
                        backgroundColor: selected ? 'rgba(15, 15, 20, 0.92)' : 'rgba(10, 12, 18, 0.72)',
                        marginBottom: '6px',
                      }}
                    >
                      <img
                        src={choice.backdrop_path || choice.poster_path || FALLBACK_BACKDROP}
                        alt={choice.title || choice.name || ''}
                        className="shrink-0 rounded object-cover"
                        style={{ width: '56px', height: '34px', marginRight: '8px' }}
                      />
                      <span
                        className="line-clamp-1 text-[11px] font-bold text-white"
                        style={{ color: selected ? '#ffffff' : '#d4d4d8' }}
                      >
                        {choice.title || choice.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Landscape Card Rows Immediately Visible Below Hero */}
      <div className="pt-2">
        {continueWatching.length > 0 && (
          <TvLandscapeRow eyebrow="Pick up where you left off" title="Continue Watching" items={continueWatching} />
        )}
        {publicParties.length > 0 && (
          <TvLandscapeRow
            eyebrow="Live public rooms"
            title="Watch with me?"
            items={publicParties}
            isRedParty
            viewAllTo="/watch-together"
          />
        )}
        {data.recommended?.length > 0 && (
          <TvLandscapeRow eyebrow="Based on your picks" title="Recommended For You" items={data.recommended} />
        )}
        <TvLandscapeRow eyebrow="Now playing" title="Trending Now" items={data.trending} />
        <TvLandscapeRow eyebrow="Most watched" title="Popular on NARMAX" items={data.popular} />
        <TvLandscapeRow eyebrow="Critics & audience" title="Top Rated" items={data.topRated} />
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
