import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import api from '../api/client.js';

function parseTrailerEmbed(trailer) {
  if (!trailer) return null;
  const raw = String(trailer).trim();
  if (!raw) return null;
  const ytMatch = raw.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1`;
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return `https://www.youtube.com/embed/${raw}?autoplay=1`;
  return null;
}

export default function AnimeDetail() {
  const { id } = useParams();
  const [anime, setAnime] = useState(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState('sub');
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [epRangeIdx, setEpRangeIdx] = useState(0);
  const [epSearch, setEpSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setEpRangeIdx(0);
    setEpSearch('');
    setTrailerOpen(false);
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

  const episodes = anime?.episodes || [];
  const CHUNK = 50;
  const ranges = useMemo(() => {
    if (episodes.length <= CHUNK) return [];
    const out = [];
    for (let i = 0; i < episodes.length; i += CHUNK) {
      out.push({
        start: i + 1,
        end: Math.min(i + CHUNK, episodes.length),
        slice: episodes.slice(i, i + CHUNK),
      });
    }
    return out;
  }, [episodes]);

  const visibleEpisodes = useMemo(() => {
    const q = epSearch.trim().toLowerCase();
    if (q) {
      return episodes.filter(
        (ep) =>
          String(ep.number).includes(q) ||
          String(ep.title || '').toLowerCase().includes(q)
      );
    }
    if (ranges.length > 0) {
      return ranges[epRangeIdx]?.slice || episodes.slice(0, CHUNK);
    }
    return episodes;
  }, [epRangeIdx, epSearch, episodes, ranges]);

  const trailerEmbed = useMemo(() => parseTrailerEmbed(anime?.trailer), [anime?.trailer]);

  if (loading) {
    return (
      <div className="min-h-screen pb-24">
        <div className="h-[52vh] w-full animate-pulse bg-[#110c24]" />
        <div className="mx-auto max-w-7xl px-4 py-10 space-y-4">
          <div className="h-8 w-1/3 rounded bg-fuchsia-950/60 animate-pulse" />
          <div className="h-4 w-2/3 rounded bg-fuchsia-950/40 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!anime) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
        <h1 className="text-2xl font-black text-white">Anime Not Found</h1>
        <Link
          to="/anime"
          className="mt-5 rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-600 px-6 py-2.5 text-sm font-bold text-white"
        >
          Back to Anime Hub
        </Link>
      </div>
    );
  }

  const firstEp = episodes[0]?.number || 1;

  return (
    <div className="pb-20">
      <Helmet>
        <title>{anime.title} — NARMAX ANIME</title>
        <meta name="description" content={anime.description?.slice(0, 155) || `Watch ${anime.title} on NARMAX Anime`} />
      </Helmet>

      {/* Hero Banner */}
      <div className="relative -mt-16 sm:-mt-20 min-h-[500px] sm:min-h-[580px] w-full overflow-hidden">
        {anime.backdrop_path && (
          <img
            src={anime.backdrop_path}
            alt={anime.title}
            className="absolute inset-0 h-full w-full object-cover opacity-40"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(6,4,15,0.97) 0%, rgba(6,4,15,0.82) 50%, rgba(6,4,15,0.35) 100%), linear-gradient(180deg, rgba(6,4,15,0.4) 0%, rgba(6,4,15,0.4) 60%, #06040f 100%)',
          }}
        />

        <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-7 px-4 pt-28 pb-12 sm:flex-row sm:items-end sm:px-8 lg:px-12">
          {anime.poster_path && (
            <img
              src={anime.poster_path}
              alt={anime.title}
              className="hidden sm:block h-72 w-48 shrink-0 rounded-2xl object-cover shadow-[0_20px_60px_rgba(244,63,94,0.28)] ring-2 ring-fuchsia-400/35 md:h-80 md:w-56"
            />
          )}

          <div className="flex-1">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-rose-400/40 bg-rose-500/20 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-rose-200">
                {anime.format || 'ANIME'}
              </span>
              {anime.status && (
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-200">
                  {anime.status.replace(/_/g, ' ')}
                </span>
              )}
              {anime.vote_average && (
                <span className="flex items-center gap-1 rounded-full bg-amber-400/15 px-3 py-0.5 text-xs font-bold text-amber-300 ring-1 ring-amber-400/30">
                  ★ {anime.vote_average}/10
                </span>
              )}
              {anime.year && <span className="text-sm text-zinc-300">• {anime.year}</span>}
              {anime.episodeCount && (
                <span className="text-sm text-zinc-300">• {anime.episodeCount} Episodes</span>
              )}
              {anime.durationMinutes && (
                <span className="text-sm text-zinc-300">• {anime.durationMinutes}m</span>
              )}
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white drop-shadow-xl">
              {anime.title}
            </h1>
            {(anime.romaji_title || anime.native_title) && (
              <p className="mt-1.5 text-xs sm:text-sm font-medium text-fuchsia-200/80">
                {[anime.romaji_title !== anime.title ? anime.romaji_title : null, anime.native_title]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}

            {anime.studios?.length > 0 && (
              <p className="mt-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
                Studio: {anime.studios.join(', ')}
              </p>
            )}

            {anime.genres?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {anime.genres.map((g) => (
                  <span
                    key={g}
                    className="rounded-lg border border-fuchsia-400/20 bg-[#120d26]/80 px-2.5 py-1 text-xs font-medium text-zinc-200"
                  >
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
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-600 to-indigo-600 px-7 py-3 text-sm sm:text-base font-black text-white shadow-[0_8px_30px_rgba(244,63,94,0.45)] transition hover:scale-105 hover:brightness-110"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
                Watch Episode {firstEp}
              </Link>

              <div className="inline-flex rounded-full border border-fuchsia-400/30 bg-[#120d26]/85 p-1 backdrop-blur-md">
                {['sub', 'dub'].map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                      language === lang
                        ? 'bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>

              {trailerEmbed && (
                <button
                  type="button"
                  onClick={() => setTrailerOpen(true)}
                  className="rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-xs sm:text-sm font-bold text-white transition hover:border-cyan-300 hover:bg-white/20"
                >
                  Watch Trailer
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-8 lg:px-12">
        {/* Characters Strip */}
        {anime.characters?.length > 0 && (
          <section className="mb-12">
            <p className="text-[11px] font-black uppercase tracking-[0.26em] text-rose-400">Cast</p>
            <h2 className="mt-1 mb-4 text-2xl font-black text-white">Characters</h2>
            <div className="no-scrollbar flex gap-3.5 overflow-x-auto pb-2">
              {anime.characters.map((ch) => {
                const charImg = ch.image?.large || ch.image?.medium;
                const va = ch.voiceActors?.[0];
                return (
                  <div
                    key={ch.id || ch.name}
                    className="w-36 shrink-0 rounded-2xl border border-fuchsia-400/15 bg-[#110c24]/85 p-2.5"
                  >
                    <div className="aspect-[3/4] w-full overflow-hidden rounded-xl bg-zinc-900">
                      {charImg ? (
                        <img
                          src={charImg}
                          alt={ch.name}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-zinc-500">
                          {ch.name}
                        </div>
                      )}
                    </div>
                    <p className="mt-2 truncate text-xs font-bold text-white">{ch.name}</p>
                    <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-rose-300/80">
                      {ch.role || 'Character'}
                    </p>
                    {va?.name && (
                      <p className="mt-0.5 truncate text-[10px] text-zinc-400">VA: {va.name}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Episodes Grid */}
        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.26em] text-cyan-300">
                NARMAX Anime Player
              </p>
              <h2 className="mt-1 text-2xl font-black text-white">Episodes ({episodes.length})</h2>
            </div>

            <input
              type="search"
              value={epSearch}
              onChange={(e) => setEpSearch(e.target.value)}
              placeholder="Jump to episode..."
              className="w-44 rounded-full border border-fuchsia-400/25 bg-[#120d26] px-4 py-2 text-xs text-white outline-none placeholder:text-zinc-400 focus:border-rose-400"
            />
          </div>

          {ranges.length > 0 && !epSearch.trim() && (
            <div className="mb-4 flex flex-wrap gap-2">
              {ranges.map((r, idx) => (
                <button
                  key={`${r.start}-${r.end}`}
                  type="button"
                  onClick={() => setEpRangeIdx(idx)}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                    epRangeIdx === idx
                      ? 'bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white'
                      : 'border border-white/10 bg-[#120d26] text-zinc-300 hover:text-white'
                  }`}
                >
                  {r.start}–{r.end}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {visibleEpisodes.map((ep) => (
              <Link
                key={ep.number}
                to={`/anime/watch/${anime.id}?ep=${ep.number}&lang=${language}`}
                className="group flex items-center gap-3 rounded-2xl border border-fuchsia-400/15 bg-[#110c24]/80 p-2.5 transition hover:border-rose-400/60 hover:bg-[#1a1236]"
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
                  <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition group-hover:opacity-100">
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-7 w-7 text-rose-400">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-rose-400">
                    Episode {ep.number}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-zinc-200 group-hover:text-white">
                    {ep.title}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Recommendations */}
        {anime.recommendations?.length > 0 && (
          <section className="mt-14">
            <p className="text-[11px] font-black uppercase tracking-[0.26em] text-rose-400">More Like This</p>
            <h2 className="mt-1 mb-5 text-2xl font-black text-white">You Might Also Like</h2>
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {anime.recommendations.map((rec) => (
                <Link key={rec.id} to={`/anime/${rec.id}`} className="group">
                  <div className="relative aspect-[2/3] overflow-hidden rounded-2xl border border-fuchsia-400/15 bg-[#110c24] transition group-hover:-translate-y-1 group-hover:border-rose-400/70">
                    {rec.poster_path && (
                      <img
                        src={rec.poster_path}
                        alt={rec.title}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080514] via-transparent to-transparent" />
                  </div>
                  <p className="mt-2 truncate text-xs font-bold text-zinc-100 group-hover:text-rose-300">
                    {rec.title}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Trailer Modal */}
      {trailerOpen && trailerEmbed && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          onClick={() => setTrailerOpen(false)}
        >
          <div
            className="relative aspect-video w-full max-w-4xl overflow-hidden rounded-2xl border border-fuchsia-400/30 bg-black shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setTrailerOpen(false)}
              aria-label="Close trailer"
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-white ring-1 ring-white/25 hover:bg-rose-500"
            >
              ×
            </button>
            <iframe
              title={`${anime.title} Trailer`}
              src={trailerEmbed}
              className="h-full w-full border-0"
              allow="autoplay; fullscreen; encrypted-media"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  );
}
