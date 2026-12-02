import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import MovieGridCard from '../components/MovieGridCard.jsx';

export default function AnimeDetail() {
  const { id } = useParams();
  const [anime, setAnime] = useState(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState('sub');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get(`/api/anime/info/${id}`, { timeout: 25000 })
      .then((res) => {
        if (!cancelled) setAnime(res.data);
      })
      .catch(() => {
        if (!cancelled) toast.error('Could not load anime details');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-black pt-20 pb-24">
        <div className="h-[52vh] w-full animate-pulse bg-zinc-900" />
        <div className="mx-auto max-w-7xl px-4 py-10 space-y-4">
          <div className="h-8 w-1/3 rounded bg-zinc-800 animate-pulse" />
          <div className="h-4 w-2/3 rounded bg-zinc-800 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!anime) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center bg-black px-4 text-center">
        <h1 className="text-2xl font-black text-white">Anime Not Found</h1>
        <Link to="/anime" className="mt-5 rounded-full bg-narmax-cyan px-6 py-2.5 text-sm font-bold text-black">
          Back to Anime
        </Link>
      </div>
    );
  }

  const episodes = anime.episodes || [];
  const firstEp = episodes[0]?.number || 1;

  return (
    <div className="min-h-screen bg-black pb-28">
      <Helmet>
        <title>{anime.title} — NARMAX Anime</title>
        <meta name="description" content={anime.description?.slice(0, 155) || `Watch ${anime.title} on NARMAX`} />
      </Helmet>

      {/* Hero Banner */}
      <div className="relative min-h-[460px] sm:min-h-[540px] w-full overflow-hidden bg-zinc-950">
        {anime.backdrop_path && (
          <img
            src={anime.backdrop_path}
            alt={anime.title}
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
        )}
        <div className="cine-vignette-hero absolute inset-0" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black via-black/80 to-transparent" />

        <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-28 pb-12 sm:flex-row sm:items-end sm:px-8 lg:px-12">
          {anime.poster_path && (
            <img
              src={anime.poster_path}
              alt={anime.title}
              className="hidden sm:block h-64 w-44 shrink-0 rounded-2xl object-cover shadow-2xl ring-1 ring-white/20 md:h-72 md:w-52"
            />
          )}

          <div className="flex-1">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-narmax-cyan/40 bg-narmax-cyan/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-narmax-cyan">
                {anime.format || 'ANIME'}
              </span>
              {anime.status && (
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  {anime.status.replace(/_/g, ' ')}
                </span>
              )}
              {anime.vote_average && (
                <span className="flex items-center gap-1 text-sm font-bold text-white">
                  <span className="text-amber-400">★</span> {anime.vote_average}/10
                </span>
              )}
              {anime.year && <span className="text-sm text-zinc-400">• {anime.year}</span>}
              {anime.episodeCount && (
                <span className="text-sm text-zinc-400">• {anime.episodeCount} Episodes</span>
              )}
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white drop-shadow-lg">
              {anime.title}
            </h1>
            {anime.romaji_title && anime.romaji_title !== anime.title && (
              <p className="mt-1 text-sm font-medium text-zinc-400">{anime.romaji_title}</p>
            )}

            {anime.genres?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {anime.genres.map((g) => (
                  <span key={g} className="rounded-lg border border-white/10 bg-black/50 px-2.5 py-1 text-xs text-zinc-300">
                    {g}
                  </span>
                ))}
              </div>
            )}

            {anime.description && (
              <p className="mt-4 max-w-3xl text-sm leading-relaxed text-zinc-300 line-clamp-4 sm:line-clamp-5">
                {anime.description}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to={`/anime/watch/${anime.id}?ep=${firstEp}&lang=${language}`}
                className="cine-play-pill text-sm sm:text-base"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
                Watch Episode {firstEp}
              </Link>

              <div className="inline-flex rounded-full border border-white/15 bg-black/60 p-1 backdrop-blur-md">
                {['sub', 'dub'].map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                      language === lang ? 'bg-narmax-cyan text-black' : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Episodes Grid */}
      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-8 lg:px-12">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-narmax-cyan">Stream in NARMAX Anime Player</p>
            <h2 className="mt-1 text-2xl font-black text-white">Episodes ({episodes.length})</h2>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {episodes.map((ep) => (
            <Link
              key={ep.number}
              to={`/anime/watch/${anime.id}?ep=${ep.number}&lang=${language}`}
              className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-2.5 transition hover:border-narmax-cyan/60 hover:bg-white/[0.07]"
            >
              <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-xl bg-zinc-900">
                {ep.thumbnailUrl ? (
                  <img
                    src={ep.thumbnailUrl}
                    alt={ep.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-500">
                    EP {ep.number}
                  </div>
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-7 w-7 text-white">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-narmax-cyan">
                  Episode {ep.number}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-zinc-200 group-hover:text-white">
                  {ep.title}
                </p>
              </div>
            </Link>
          ))}
        </div>

        {/* Recommendations */}
        {anime.recommendations?.length > 0 && (
          <section className="mt-14">
            <h2 className="mb-5 text-2xl font-black text-white">You Might Also Like</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {anime.recommendations.map((rec) => (
                <MovieGridCard
                  key={rec.id}
                  movie={rec}
                  kind="anime"
                  showListBtn={false}
                  enablePreview={false}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
