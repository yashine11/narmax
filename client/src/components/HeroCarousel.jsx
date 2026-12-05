import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { readFastCache, writeFastCache } from '../lib/fastCache.js';
import { useTvMode } from '../lib/tvMode.js';

const FALLBACK_BACKDROP = 'https://image.tmdb.org/t/p/w1280/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg';

const FALLBACK_SLIDES = [
  {
    id: 550,
    title: 'NARMAX',
    overview: 'A cinematic destination for movies and series.',
    backdrop_path: FALLBACK_BACKDROP,
    trailer_embed_bg: null,
    vote_average: 8.8,
    release_date: null,
  },
];

function slidesFromMovies(movies) {
  return (movies || []).slice(0, 8).map((movie) => ({
    id: movie.id,
    title: movie.title || movie.name,
    overview: movie.overview || '',
    backdrop_path: movie.backdrop_path || null,
    poster_path: movie.poster_path || null,
    trailer_embed_bg: null,
    vote_average: movie.vote_average,
    release_date: movie.release_date || movie.first_air_date || null,
    media_type: movie.media_type || 'movie',
  }));
}

export default function HeroCarousel() {
  const { user } = useAuth();
  const tvMode = useTvMode();
  const initialCachedSlides = readFastCache('narmax:cache:hero');
  const [slides, setSlides] = useState(() => initialCachedSlides || []);
  const [loading, setLoading] = useState(() => !initialCachedSlides?.length);
  const [active, setActive] = useState(0);
  const [transitioning, setTransitioning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [inListMap, setInListMap] = useState({});
  const [togglingList, setTogglingList] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const cachedSlides = readFastCache('narmax:cache:hero');
    if (!cachedSlides?.length) {
      setLoading(true);
    }

    const commit = (list, shouldCache = false) => {
      if (cancelled) return;
      const finalSlides = list?.length ? list : FALLBACK_SLIDES;
      setSlides(finalSlides);
      setLoading(false);
      if (shouldCache && list?.length) {
        writeFastCache('narmax:cache:hero', finalSlides);
      }
    };

    (async () => {
      try {
        const response = await api.get('/api/tmdb/hero');
        const nextSlides = response.data.slides || [];
        if (nextSlides.length > 0) {
          commit(nextSlides, true);
          return;
        }
      } catch {
        /* fallback below */
      }

      if (cachedSlides?.length) return;

      try {
        const fallbackResponse = await api.get('/api/tmdb/home');
        commit(slidesFromMovies(fallbackResponse.data.trending), true);
      } catch {
        commit(FALLBACK_SLIDES, false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const slide = slides[active];
  const isTv = slide?.media_type === 'tv';
  const slideKey = slide ? `${isTv ? 'tv' : 'movie'}:${slide.id}` : '';
  const isInList = Boolean(slideKey && inListMap[slideKey]);

  useEffect(() => {
    if (!user || !slide?.id) return undefined;
    if (Object.prototype.hasOwnProperty.call(inListMap, slideKey)) return undefined;
    let cancelled = false;
    api
      .get('/api/user/favorite-status', {
        params: { tmdbId: slide.id, ...(isTv ? { type: 'tv' } : {}) },
      })
      .then((res) => {
        if (!cancelled) {
          setInListMap((prev) => ({ ...prev, [slideKey]: Boolean(res.data?.movieId) }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, slide?.id, isTv, slideKey, inListMap]);

  const go = useCallback(
    (direction) => {
      if (slides.length < 2) return;
      setTransitioning(true);
      setActive((current) => (current + direction + slides.length) % slides.length);
    },
    [slides.length]
  );

  useEffect(() => {
    if (slides.length < 2 || paused) return undefined;
    const timer = setInterval(() => go(1), 20000);
    return () => clearInterval(timer);
  }, [go, slides.length, paused]);

  useEffect(() => {
    if (!transitioning) return undefined;
    const timer = setTimeout(() => setTransitioning(false), 500);
    return () => clearTimeout(timer);
  }, [transitioning]);

  const handleToggleMyList = async () => {
    if (!slide?.id || togglingList) return;
    if (!user) {
      toast.error('Sign in to save titles to My List');
      return;
    }

    setTogglingList(true);
    try {
      if (isInList) {
        const { data: status } = await api.get('/api/user/favorite-status', {
          params: { tmdbId: slide.id, ...(isTv ? { type: 'tv' } : {}) },
        });
        if (status?.movieId) {
          await api.delete(`/api/user/favorites/${status.movieId}`);
        }
        setInListMap((prev) => ({ ...prev, [slideKey]: false }));
        toast.success('Removed from My List');
      } else {
        await api.post('/api/user/favorites', {
          tmdbId: slide.id,
          title: slide.title,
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
    } finally {
      setTogglingList(false);
    }
  };

  if (loading) {
    return (
      <section className="relative h-[50vh] min-h-[340px] w-full overflow-hidden bg-zinc-950 sm:h-[74vh] sm:min-h-[460px]">
        <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-zinc-900 via-zinc-950 to-black" />
        <div className="absolute bottom-0 left-0 right-0 h-2/5 bg-gradient-to-t from-black to-transparent" />
        <div className="relative z-10 mx-auto flex h-full max-w-[1920px] flex-col justify-end px-4 pb-10 sm:px-12 sm:pb-20">
          <div className="mb-4 h-3 w-24 rounded bg-zinc-800" />
          <div className="mb-4 h-10 w-2/3 rounded bg-zinc-800 sm:h-14" />
          <div className="mb-8 hidden max-w-2xl space-y-2 sm:block">
            <div className="h-3 w-full rounded bg-zinc-800/90" />
            <div className="h-3 w-5/6 rounded bg-zinc-800/90" />
          </div>
          <div className="flex gap-3">
            <div className="h-11 w-28 rounded-md bg-zinc-800 sm:h-12 sm:w-32" />
            <div className="h-11 w-32 rounded-md bg-zinc-800/70 sm:h-12 sm:w-40" />
          </div>
        </div>
      </section>
    );
  }

  if (!slide) return null;

  const year = String(slide.release_date || '').slice(0, 4);
  const rating = slide.vote_average ? Number(slide.vote_average).toFixed(1) : null;
  const watchPath = isTv ? `/watch/${slide.id}?type=tv&season=1&episode=1` : `/watch/${slide.id}`;
  const detailPath = isTv ? `/tv/${slide.id}` : `/movie/${slide.id}`;

  return (
    <section
      className="tv-hero-section group/hero relative min-h-[500px] w-full overflow-hidden bg-[#09090b] sm:h-[82vh] sm:min-h-[580px] 3xl:h-[85vh] 4xl:h-[88vh]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget || e.target?.getAttribute?.('aria-label')?.startsWith('Go to slide')) {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            go(-1);
          }
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            go(1);
          }
        }
      }}
      aria-label="Featured titles"
    >
      {/* Background Backdrop (Pictures-only in TV Mode: never mount heavy hero trailer iframe on Smart TVs) */}
      <div className={`absolute inset-0 ${tvMode ? '' : 'transition-opacity duration-700'} ${!tvMode && transitioning ? 'opacity-50' : 'opacity-100'}`}>
        <img
          src={slide.backdrop_path || FALLBACK_BACKDROP}
          alt={slide.title || ''}
          fetchPriority="high"
          decoding="async"
          onError={(e) => {
            if (e.currentTarget.src !== FALLBACK_BACKDROP) {
              e.currentTarget.src = FALLBACK_BACKDROP;
            }
          }}
          className="absolute inset-0 h-full w-full object-cover object-top"
        />
        {!tvMode && slide.trailer_embed_bg && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <iframe
              title="hero-video"
              src={slide.trailer_embed_bg}
              className="absolute left-1/2 top-1/2 h-[56.25vw] min-h-full w-[177.78vh] min-w-full -translate-x-1/2 -translate-y-1/2"
              allow="autoplay; encrypted-media; fullscreen"
              style={{ border: 0, objectFit: 'cover' }}
            />
          </div>
        )}
      </div>

      {/* Cinejoy Cinematic Vignette Overlays */}
      <div className="cine-vignette-hero pointer-events-none absolute inset-0" />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32"
        style={{ background: 'linear-gradient(to top, #09090b 0%, rgba(9, 9, 11, 0.85) 55%, rgba(9, 9, 11, 0) 100%)' }}
      />

      {/* Prev / Next Carousel Arrows */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous featured title"
            className={`absolute left-3 top-1/2 z-20 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white/80 backdrop-blur-md transition duration-200 hover:border-narmax-cyan hover:bg-black/80 hover:text-white focus:opacity-100 sm:flex sm:h-10 sm:w-10 tv:h-14 tv:w-14 ${
              tvMode ? 'flex h-10 w-10 opacity-90' : 'hidden sm:opacity-0 sm:group-hover/hero:opacity-100'
            }`}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next featured title"
            className={`absolute right-3 top-1/2 z-20 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white/80 backdrop-blur-md transition duration-200 hover:border-narmax-cyan hover:bg-black/80 hover:text-white focus:opacity-100 sm:flex sm:h-10 sm:w-10 tv:h-14 tv:w-14 ${
              tvMode ? 'flex h-10 w-10 opacity-90' : 'hidden sm:opacity-0 sm:group-hover/hero:opacity-100'
            }`}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </>
      )}

      {/* Content Container */}
      <div className="relative z-10 mx-auto flex h-full max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] flex-col justify-end px-4 pb-10 sm:px-12 sm:pb-16 md:px-16 tv:px-24 tv:pb-24">
        <div key={slide.id} className="max-w-2xl 3xl:max-w-4xl animate-rise-fade">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/45 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-narmax-cyan backdrop-blur-md sm:text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-narmax-red" />
            Featured {isTv ? 'Series' : 'Film'}
          </div>

          {/* Main Title */}
          <h1
            className="text-2xl xs:text-3xl font-black uppercase tracking-tight text-white drop-shadow-[0_8px_30px_rgba(0,0,0,0.9)] sm:text-5xl lg:text-6xl 3xl:text-7xl 4xl:text-8xl"
            style={{ color: '#ffffff' }}
          >
            {slide.title}
          </h1>

          {/* Meta Details Row */}
          <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs font-semibold sm:text-sm 3xl:text-base">
            {rating && (
              <span className="flex items-center gap-1 text-white">
                <span className="text-amber-400">★</span> {rating}/10
              </span>
            )}
            {year && (
              <span className="text-zinc-400">
                • {year}
              </span>
            )}
            <span className="rounded bg-white/15 px-2 py-0.5 text-[11px] 3xl:text-xs font-bold uppercase tracking-wider text-zinc-200">
              HD
            </span>
          </div>

          {/* Overview Description */}
          {slide.overview && (
            <p className="mt-2.5 sm:mt-3 line-clamp-3 text-xs sm:text-sm lg:text-base 3xl:text-lg leading-relaxed text-zinc-300 drop-shadow sm:line-clamp-4">
              {slide.overview}
            </p>
          )}

          {/* Action Buttons: ▶ Play (Pill), + / ✓ (Circle), ⓘ (Circle) */}
          <div className="tv-hero-actions mt-5 sm:mt-6 flex items-center gap-3">
            <Link
              to={watchPath}
              className="cine-play-pill text-sm sm:text-base 3xl:text-lg 3xl:px-8 3xl:py-3.5"
            >
              <svg className="h-4 w-4 fill-current 3xl:h-5 3xl:w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
              Play
            </Link>

            <button
              type="button"
              onClick={handleToggleMyList}
              disabled={togglingList}
              className={`cine-icon-circle 3xl:h-12 3xl:w-12 ${
                isInList ? '!border-narmax-cyan !bg-narmax-cyan/20 !text-narmax-cyan' : ''
              }`}
              title={isInList ? 'Remove from My List' : 'Add to My List'}
              aria-label={isInList ? 'Remove from My List' : 'Add to My List'}
            >
              {isInList ? (
                <svg className="h-5 w-5 3xl:h-6 3xl:w-6" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="h-5 w-5 3xl:h-6 3xl:w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
              )}
            </button>

            <Link
              to={detailPath}
              className="cine-icon-circle 3xl:h-12 3xl:w-12"
              title="More Details"
              aria-label="More Details"
            >
              <svg className="h-5 w-5 3xl:h-6 3xl:w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 16v-4m0-4h.01" />
              </svg>
            </Link>
          </div>
        </div>

        {/* Bottom-Right Pagination Dots Indicator */}
        {slides.length > 1 && (
          <div className="absolute bottom-6 right-4 flex items-center gap-1.5 sm:bottom-12 sm:right-12 tv:bottom-20 tv:right-24">
            {slides.map((_, index) => (
              <button
                key={index}
                type="button"
                aria-label={`Go to slide ${index + 1}`}
                onClick={() => {
                  setTransitioning(true);
                  setActive(index);
                }}
                className={`h-2 rounded-full transition-all duration-300 ${
                  index === active
                    ? 'w-6 bg-white 3xl:w-8 3xl:h-2.5'
                    : 'w-2 bg-white/30 hover:bg-white/60 3xl:w-2.5 3xl:h-2.5'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

