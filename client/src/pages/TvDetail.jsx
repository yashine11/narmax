import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Helmet } from 'react-helmet-async';
import ThreadedComments from '../components/ThreadedComments.jsx';
import { useTvMode } from '../lib/tvMode.js';
import toast from 'react-hot-toast';

export default function TvDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const tvMode = useTvMode();
  const [show, setShow] = useState(null);
  const [comments, setComments] = useState([]);
  const [movieId, setMovieId] = useState(null);
  const [inList, setInList] = useState(false);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [seasonNum, setSeasonNum] = useState(1);
  const [episodes, setEpisodes] = useState([]);
  const [epLoading, setEpLoading] = useState(false);
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(50);
  const episodesRailRef = useRef(null);
  const trailerRef = useRef(null);

  // Control YouTube iframe mute/volume via postMessage
  useEffect(() => {
    const iframe = trailerRef.current;
    if (!iframe) return;
    const sendCmd = (cmd) => {
      try {
        iframe.contentWindow?.postMessage(JSON.stringify(cmd), 'https://www.youtube.com');
      } catch (_) {}
    };
    if (muted) {
      sendCmd({ event: 'command', func: 'mute', args: [] });
    } else {
      sendCmd({ event: 'command', func: 'unMute', args: [] });
      sendCmd({ event: 'command', func: 'setVolume', args: [volume] });
    }
  }, [muted, volume]);

  const scrollEpisodes = (direction) => {
    const el = episodesRailRef.current;
    if (!el) return;
    const scrollAmount = 640;
    try {
      el.scrollBy({ left: direction * scrollAmount, behavior: 'smooth' });
    } catch {
      el.scrollLeft += direction * scrollAmount;
    }
  };

  useEffect(() => {
    const el = episodesRailRef.current;
    if (!el) return;
    try {
      el.scrollTo({ left: 0, behavior: 'smooth' });
    } catch {
      el.scrollLeft = 0;
    }
  }, [seasonNum]);

  const loadComments = useCallback(() => {
    api
      .get(`/api/comments/tmdb/${id}`, { params: { type: 'tv' } })
      .then((r) => {
        setComments(r.data.comments || []);
        setMovieId(r.data.movieId);
      })
      .catch(() => {});
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get(`/api/tmdb/tv/${id}`)
      .then((r) => {
        if (!cancelled) {
          setShow(r.data);
          const list = r.data.seasons || [];
          const firstReal = list.find((s) => (s.episode_count ?? 0) > 0) || list[0];
          if (firstReal) setSeasonNum(firstReal.season_number);
        }
      })
      .catch(() => toast.error('Failed to load show'))
      .finally(() => !cancelled && setLoading(false));

    loadComments();

    if (user) {
      api
        .get('/api/user/favorite-status', { params: { tmdbId: id, type: 'tv' } })
        .then((r) => {
          if (!cancelled) setInList(!!r.data.inList);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [id, user, loadComments]);

  useEffect(() => {
    if (window.location.hash === '#comments') {
      const timer = setTimeout(() => {
        document.getElementById('comments')?.scrollIntoView({ behavior: 'smooth' });
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [id]);

  useEffect(() => {
    if (!show) return;
    setEpLoading(true);
    api
      .get(`/api/tmdb/tv/${id}/season/${seasonNum}`)
      .then((r) => setEpisodes(r.data.episodes || []))
      .catch(() => setEpisodes([]))
      .finally(() => setEpLoading(false));
  }, [id, seasonNum, show]);

  const toggleList = async () => {
    if (!user) {
      toast.error('Sign in to use My List');
      return;
    }
    try {
      if (inList && movieId) {
        await api.delete(`/api/user/favorites/${movieId}`);
        setInList(false);
        toast.success('Removed from My List');
      } else {
        await api.post('/api/user/favorites', {
          tmdbId: Number(id),
          title: show.title,
          overview: show.overview,
          poster_path: show.poster_path,
          vote_average: show.vote_average,
          media_type: 'tv',
        });
        setInList(true);
        const st = await api.get('/api/user/favorite-status', { params: { tmdbId: id, type: 'tv' } });
        setMovieId(st.data.movieId);
        toast.success('Added to My List');
      }
    } catch {
      toast.error('Could not update list');
    }
  };

  const postComment = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.error('Sign in to comment');
      return;
    }
    if (!text.trim()) return;
    try {
      await api.post('/api/comments', {
        tmdbId: Number(id),
        title: show.title,
        overview: show.overview,
        poster_path: show.poster_path,
        vote_average: show.vote_average,
        media_type: 'tv',
        content: text.trim(),
      });
      setText('');
      loadComments();
      toast.success('Comment posted');
    } catch {
      toast.error('Failed to post');
    }
  };

  if (loading || !show) {
    return <div className="min-h-screen skeleton bg-zinc-900 animate-pulse" />;
  }

  const movieMeta = {
    title: show.title,
    overview: show.overview,
    poster_path: show.poster_path,
    vote_average: show.vote_average,
    media_type: 'tv',
  };

  const seasons = show.seasons || [];

  return (
    <div className="min-h-screen bg-[#09090b] text-white">
      <Helmet>
        <title>{`${show.title} — NARMAX`}</title>
        <meta name="description" content={show.overview ? show.overview.slice(0, 160) : `Watch ${show.title} on NARMAX`} />
      </Helmet>

      {/* Hero Banner (Picture-only in TV Mode to avoid broken/laggy YouTube iframes on Smart TVs) */}
      <div className={`relative flex items-end overflow-hidden ${tvMode ? 'min-h-[340px] pt-8 pb-8' : 'min-h-[60vh] lg:min-h-[70vh] pb-12 pt-28'}`}>
        {!tvMode && show.trailer?.key ? (
          /* ── YouTube Trailer Background ── */
          <>
            <iframe
              ref={trailerRef}
              src={`https://www.youtube.com/embed/${show.trailer.key}?autoplay=1&mute=1&controls=0&playsinline=1&rel=0&modestbranding=1&loop=1&playlist=${show.trailer.key}&enablejsapi=1`}
              allow="autoplay; encrypted-media"
              allowFullScreen
              title="Trailer"
              className="absolute inset-0 w-full h-full pointer-events-none"
              style={{ border: 'none', transform: 'scale(1.15)', transformOrigin: 'center center' }}
            />
            {/* Sound Controls */}
            <div className="absolute bottom-4 right-4 z-30 flex items-center gap-2 bg-black/60 backdrop-blur-md border border-white/10 rounded-full px-3 py-1.5 shadow-xl">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                title={muted ? 'Unmute' : 'Mute'}
                className="text-white hover:text-yellow-300 transition-colors"
              >
                {muted ? (
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                    <path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 0 0 1.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.659 1.905h1.93l4.5 4.5c.945.945 2.561.276 2.561-1.06V4.06ZM17.78 9.22a.75.75 0 1 0-1.06 1.06L18.44 12l-1.72 1.72a.75.75 0 1 0 1.06 1.06l1.72-1.72 1.72 1.72a.75.75 0 1 0 1.06-1.06L20.56 12l1.72-1.72a.75.75 0 1 0-1.06-1.06l-1.72 1.72-1.72-1.72Z" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                    <path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 0 0 1.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.659 1.905h1.93l4.5 4.5c.945.945 2.561.276 2.561-1.06V4.06ZM18.584 5.106a.75.75 0 0 1 1.06 0c3.808 3.807 3.808 9.98 0 13.788a.75.75 0 0 1-1.06-1.06 8.25 8.25 0 0 0 0-11.668.75.75 0 0 1 0-1.06Z" />
                    <path d="M15.932 7.757a.75.75 0 0 1 1.061 0 6 6 0 0 1 0 8.486.75.75 0 0 1-1.06-1.061 4.5 4.5 0 0 0 0-6.364.75.75 0 0 1 0-1.061Z" />
                  </svg>
                )}
              </button>
              <span className="text-white/50 text-xs select-none">|</span>
              <button
                type="button"
                onClick={() => setVolume((v) => Math.max(0, v - 10))}
                title="Volume -"
                className="text-white hover:text-yellow-300 transition-colors text-sm font-bold leading-none"
              >−</button>
              <div
                className="w-16 relative h-1.5 bg-white/20 rounded-full overflow-hidden cursor-pointer"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = Math.round(((e.clientX - rect.left) / rect.width) * 100);
                  setVolume(Math.min(100, Math.max(0, pct)));
                  setMuted(false);
                }}
              >
                <div className="h-full bg-white rounded-full transition-all" style={{ width: `${muted ? 0 : volume}%` }} />
              </div>
              <button
                type="button"
                onClick={() => { setVolume((v) => Math.min(100, v + 10)); setMuted(false); }}
                title="Volume +"
                className="text-white hover:text-yellow-300 transition-colors text-sm font-bold leading-none">+</button>
            </div>
          </>
        ) : show.backdrop_path ? (
          <div
            className="absolute top-0 right-0 bottom-0 left-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${show.backdrop_path})` }}
          />
        ) : null}
        <div className="cine-vignette-hero absolute top-0 right-0 bottom-0 left-0" />
        <div
          className="absolute top-0 right-0 bottom-0 left-0"
          style={{ background: 'linear-gradient(to top, #09090b 0%, rgba(9, 9, 11, 0.72) 55%, rgba(9, 9, 11, 0.12) 100%)' }}
        />

        <div className={`relative z-10 max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] mx-auto w-full ${tvMode ? 'px-4 sm:px-7' : 'px-4 sm:px-8 tv:px-24'}`}>
          <div className={tvMode ? 'flex flex-wrap items-end justify-between' : 'grid grid-cols-1 lg:grid-cols-3 gap-8 items-end'}>
            {/* Left: Title, Metadata, Action Buttons */}
            <div className={tvMode ? 'w-full lg:w-[64%] space-y-4 mb-6 lg:mb-0' : 'lg:col-span-2 space-y-4'}>
              {/* Badges */}
              <div className="flex flex-wrap items-center text-xs font-bold">
                <span
                  className="bg-[#f5c518] text-black px-2.5 py-0.5 rounded font-black tracking-wider"
                  style={{ backgroundColor: '#f5c518', color: '#000000', marginRight: '8px', marginBottom: '6px' }}
                >
                  IMDb {show.vote_average?.toFixed(1) || 'N/A'}
                </span>
                <span
                  className="text-zinc-200 bg-white/15 px-2.5 py-0.5 rounded"
                  style={{ color: '#e4e4e7', marginRight: '8px', marginBottom: '6px' }}
                >
                  {show.release_date?.slice(0, 4) || show.first_air_date?.slice(0, 4) || 'TV'}
                </span>
                {show.number_of_seasons != null && (
                  <span
                    className="text-zinc-200 bg-white/15 px-2.5 py-0.5 rounded"
                    style={{ color: '#e4e4e7', marginRight: '8px', marginBottom: '6px' }}
                  >
                    {show.number_of_seasons} Season{show.number_of_seasons > 1 ? 's' : ''}
                  </span>
                )}
                <span
                  className="border border-white/25 text-zinc-200 px-2 py-0.5 rounded text-[11px]"
                  style={{ color: '#e4e4e7', marginBottom: '6px' }}
                >
                  HD
                </span>
              </div>

              {/* Title */}
              <h1
                className="text-3xl sm:text-5xl lg:text-6xl 3xl:text-7xl font-black text-white tracking-tight drop-shadow-md"
                style={{ color: '#ffffff' }}
              >
                {show.title}
              </h1>

              {/* Genres */}
              {show.genres?.length > 0 && (
                <p className="text-xs text-zinc-300 font-medium" style={{ color: '#d4d4d8' }}>
                  {show.genres.map((g) => g.name).join(' • ')}
                </p>
              )}

              {/* Overview */}
              <p className="text-sm sm:text-base text-zinc-200 max-w-3xl line-clamp-3 leading-relaxed drop-shadow" style={{ color: '#e4e4e7' }}>
                {show.overview}
              </p>

              {/* Actions */}
              <div className="flex flex-wrap items-center pt-2">
                <Link
                  to={`/watch/${id}?type=tv&season=${seasonNum}&episode=1`}
                  className="cine-play-pill text-sm sm:text-base"
                  style={{ backgroundColor: '#ffffff', color: '#000000', marginRight: '12px' }}
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5" style={{ marginRight: '6px' }}>
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  Play S{seasonNum} E1
                </Link>

                <button
                  type="button"
                  onClick={toggleList}
                  className={`cine-icon-circle ${inList ? 'border-narmax-red text-narmax-red' : ''}`}
                  title={inList ? 'Remove from My List' : 'Add to My List'}
                  style={{ marginRight: '10px' }}
                >
                  {inList ? (
                    <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
                      <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clipRule="evenodd" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
                      <path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" />
                    </svg>
                  )}
                </button>

                <a
                  href="#episodes"
                  className="cine-icon-circle"
                  title="Browse Episodes"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                  </svg>
                </a>
              </div>
            </div>

            {/* Right: Cinejoy Series Information Card */}
            <div
              className={`border border-white/15 rounded-2xl p-5 space-y-3 text-xs ${tvMode ? 'w-full lg:w-[33%]' : 'bg-zinc-900/80 backdrop-blur-md'}`}
              style={{ backgroundColor: 'rgba(15, 18, 26, 0.92)' }}
            >
              <h3 className="text-sm font-extrabold text-white tracking-wide uppercase border-b border-white/10 pb-2">
                Series Information
              </h3>
              <div className="grid grid-cols-2 gap-y-2 text-zinc-400">
                <span className="font-semibold text-zinc-500">Status</span>
                <span className="text-white font-medium">{show.status || 'Ongoing'}</span>

                <span className="font-semibold text-zinc-500">Original Language</span>
                <span className="text-white font-medium uppercase">{show.original_language || 'EN'}</span>

                <span className="font-semibold text-zinc-500">First Aired</span>
                <span className="text-white font-medium">{show.first_air_date || show.release_date || 'N/A'}</span>

                <span className="font-semibold text-zinc-500">Total Seasons</span>
                <span className="text-white font-medium">{show.number_of_seasons || seasons.length || 1}</span>

                <span className="font-semibold text-zinc-500">Total Episodes</span>
                <span className="text-white font-medium">{show.number_of_episodes || 'Multiple'}</span>

                {show.networks?.length > 0 && (
                  <>
                    <span className="font-semibold text-zinc-500">Network</span>
                    <span className="text-white font-medium">{show.networks.map((n) => n.name).join(', ')}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cast Section */}
      {show.cast?.length > 0 && (
        <section className="max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] mx-auto px-4 sm:px-8 tv:px-24 py-8 border-t border-white/5">
          <h2 className="text-lg font-black text-white mb-4 tracking-tight">Top Cast</h2>
          <div className="tv-cast-rail flex gap-4 overflow-x-auto row-scroll pb-2">
            {show.cast.map((c) => (
              <Link key={`${c.id}-${c.character}`} to={`/person/${c.id}`} className="shrink-0 w-24 sm:w-28 text-center group">
                <div
                  className="aspect-[2/3] rounded-xl overflow-hidden bg-zinc-800 mb-2 ring-1 ring-white/10 group-hover:ring-narmax-red transition"
                  style={tvMode ? { width: '104px', height: '156px' } : undefined}
                >
                  {c.profile_path ? (
                    <img src={c.profile_path} alt="" className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-600 text-xs">?</div>
                  )}
                </div>
                <p className="text-xs font-semibold text-zinc-200 line-clamp-1 group-hover:text-narmax-red transition">{c.name}</p>
                <p className="text-[10px] text-zinc-500 line-clamp-1">{c.character}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Episodes Section */}
      <section id="episodes" className="max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] mx-auto px-4 sm:px-8 tv:px-24 py-8 border-t border-white/5 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">Episodes</h2>
            <p className="text-xs text-zinc-400 mt-0.5">Select a season and tap an episode to start streaming</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Season Pills */}
            {seasons.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {seasons.map((s) => (
                  <button
                    key={s.season_number}
                    type="button"
                    onClick={() => setSeasonNum(s.season_number)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                      seasonNum === s.season_number
                        ? 'bg-narmax-red border-narmax-red text-white shadow-md shadow-red-900/40'
                        : 'bg-zinc-900 border-white/10 text-zinc-300 hover:border-white/20 hover:text-white'
                    }`}
                    style={{ marginRight: '8px', marginBottom: '8px' }}
                  >
                    {s.name || `Season ${s.season_number}`}
                    {s.episode_count != null ? ` (${s.episode_count})` : ''}
                  </button>
                ))}
              </div>
            )}

            {/* Slide Left & Right Header Buttons */}
            {episodes.length > 0 && (
              <div className="hidden sm:flex items-center gap-1.5 ml-auto sm:ml-2">
                <button
                  type="button"
                  aria-label="Slide Left"
                  onClick={() => scrollEpisodes(-1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-zinc-900/90 text-zinc-300 transition hover:bg-white/15 hover:text-white hover:border-white/30 active:scale-95"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label="Slide Right"
                  onClick={() => scrollEpisodes(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-zinc-900/90 text-zinc-300 transition hover:bg-white/15 hover:text-white hover:border-white/30 active:scale-95"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>

        {seasons.length === 0 ? (
          <p className="text-zinc-500 text-sm">Season information is not available for this title.</p>
        ) : epLoading ? (
          <div className="flex gap-3.5 overflow-hidden">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="w-[210px] sm:w-[240px] md:w-[260px] 3xl:w-[300px] shrink-0 aspect-[16/11] skeleton rounded-xl" />
            ))}
          </div>
        ) : (
          /* Sleek Horizontal Sliding Episode Carousel */
          <div className="relative group/slider">
            {/* Left fade/arrow hover overlay (desktop) */}
            <button
              type="button"
              onClick={() => scrollEpisodes(-1)}
              className="absolute left-0 top-0 bottom-3 z-20 hidden md:flex items-center justify-center w-12 bg-gradient-to-r from-black/90 via-black/50 to-transparent opacity-0 group-hover/slider:opacity-100 transition-opacity duration-300 text-white rounded-l-xl"
              aria-label="Slide Left"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/80 backdrop-blur-md shadow-xl transition-transform hover:scale-110">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                </svg>
              </div>
            </button>

            {/* Horizontal Scroll Rail */}
            <div
              ref={episodesRailRef}
              className="flex gap-3 sm:gap-4 overflow-x-auto row-scroll scroll-smooth pb-3 pt-1 snap-x snap-mandatory"
            >
              {episodes.map((ep) => (
                <Link
                  key={ep.id}
                  to={`/watch/${id}?type=tv&season=${seasonNum}&episode=${ep.episode_number}`}
                  className="group shrink-0 snap-start w-[210px] sm:w-[240px] md:w-[260px] 3xl:w-[300px] flex flex-col rounded-xl overflow-hidden bg-zinc-900/80 border border-white/10 hover:border-narmax-red/60 transition-all duration-300 shadow hover:shadow-xl hover:shadow-black/60 hover:-translate-y-1"
                  style={tvMode ? { marginRight: '12px' } : undefined}
                >
                  {/* 16:9 Thumbnail */}
                  <div
                    className="relative aspect-video w-full overflow-hidden bg-zinc-800"
                    style={tvMode ? { height: '126px' } : undefined}
                  >
                    {ep.still_path ? (
                      <img
                        src={ep.still_path}
                        alt={ep.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-600 text-xs font-bold">
                        Episode {ep.episode_number}
                      </div>
                    )}

                    {/* Top-left Episode Badge */}
                    <div className="absolute top-2 left-2 bg-black/80 backdrop-blur-sm text-white font-black text-[10px] px-1.5 py-0.5 rounded shadow">
                      EP {String(ep.episode_number).padStart(2, '0')}
                    </div>

                    {/* Bottom-right Runtime */}
                    {ep.runtime && (
                      <div className="absolute bottom-2 right-2 bg-black/80 backdrop-blur-sm text-zinc-300 font-semibold text-[10px] px-1.5 py-0.5 rounded shadow">
                        {ep.runtime}m
                      </div>
                    )}

                    {/* Play Overlay on Hover */}
                    <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-200">
                      <div className="w-9 h-9 rounded-full bg-narmax-red text-white flex items-center justify-center shadow-xl transform group-hover:scale-110 transition duration-200">
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 ml-0.5">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* Compact Episode Details */}
                  <div className="p-2.5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-xs font-bold text-white group-hover:text-narmax-red transition line-clamp-1">
                        {ep.episode_number}. {ep.name}
                      </h3>
                      <p className="text-[11px] text-zinc-400 line-clamp-2 mt-1 leading-relaxed">
                        {ep.overview || 'No synopsis available.'}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Right fade/arrow hover overlay (desktop) */}
            <button
              type="button"
              onClick={() => scrollEpisodes(1)}
              className="absolute right-0 top-0 bottom-3 z-20 hidden md:flex items-center justify-center w-12 bg-gradient-to-l from-black/90 via-black/50 to-transparent opacity-0 group-hover/slider:opacity-100 transition-opacity duration-300 text-white rounded-r-xl"
              aria-label="Slide Right"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/80 backdrop-blur-md shadow-xl transition-transform hover:scale-110">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </button>
          </div>
        )}
      </section>

      <section id="comments" className="max-w-4xl 3xl:max-w-5xl mx-auto px-4 py-12 border-t border-zinc-900 scroll-mt-24">
        <h2 className="text-xl font-bold mb-4">Discussion</h2>
        {user && (
          <form onSubmit={postComment} className="mb-8">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-3 text-sm focus:border-narmax-red outline-none"
              placeholder="Share your thoughts..."
            />
            <button type="submit" className="mt-2 bg-narmax-red px-6 py-2 rounded-lg font-semibold hover:bg-red-700 transition">
              Post
            </button>
          </form>
        )}
        <ThreadedComments
          flatComments={comments}
          user={user}
          tmdbId={id}
          mediaType="tv"
          movieMeta={movieMeta}
          onRefresh={loadComments}
        />
      </section>
    </div>
  );
}

