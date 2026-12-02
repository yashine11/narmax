import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import MovieGridCard from '../components/MovieGridCard.jsx';

export default function MangaDetail() {
  const { id } = useParams();
  const [manga, setManga] = useState(null);
  const [loading, setLoading] = useState(true);

  const [chapters, setChapters] = useState([]);
  const [loadingChapters, setLoadingChapters] = useState(true);
  const [provider, setProvider] = useState('auto');
  const [activeProvider, setActiveProvider] = useState('auto');
  const [chapterQuery, setChapterQuery] = useState('');
  const [sortDesc, setSortDesc] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get(`/api/manga/info/${id}`, { timeout: 25000 })
      .then((res) => {
        if (!cancelled) setManga(res.data);
      })
      .catch(() => {
        if (!cancelled) toast.error('Could not load manga details');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    setLoadingChapters(true);
    api
      .get(`/api/manga/chapters/${id}`, { params: { provider }, timeout: 30000 })
      .then((res) => {
        if (cancelled) return;
        setChapters(res.data.chapters || []);
        setActiveProvider(res.data.provider || provider);
      })
      .catch(() => {
        if (!cancelled) setChapters([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingChapters(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, provider]);

  const filteredChapters = useMemo(() => {
    const q = chapterQuery.trim().toLowerCase();
    let list = chapters;
    if (q) {
      list = chapters.filter(
        (c) =>
          String(c.number).includes(q) ||
          String(c.title || '').toLowerCase().includes(q)
      );
    }
    return sortDesc ? [...list].reverse() : list;
  }, [chapters, chapterQuery, sortDesc]);

  if (loading) {
    return (
      <div className="min-h-screen bg-black pt-20 pb-24">
        <div className="h-[50vh] w-full animate-pulse bg-zinc-900" />
        <div className="mx-auto max-w-7xl px-4 py-10 space-y-4">
          <div className="h-8 w-1/3 rounded bg-zinc-800 animate-pulse" />
          <div className="h-4 w-2/3 rounded bg-zinc-800 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!manga) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center bg-black px-4 text-center">
        <h1 className="text-2xl font-black text-white">Manga Not Found</h1>
        <Link to="/manga" className="mt-5 rounded-full bg-narmax-cyan px-6 py-2.5 text-sm font-bold text-black">
          Back to Manga
        </Link>
      </div>
    );
  }

  const firstCh = chapters[0];
  const latestCh = chapters[chapters.length - 1];

  return (
    <div className="min-h-screen bg-black pb-28">
      <Helmet>
        <title>{manga.title} — NARMAX Manga</title>
        <meta name="description" content={manga.description?.slice(0, 155) || `Read ${manga.title} on NARMAX`} />
      </Helmet>

      {/* Banner */}
      <div className="relative -mt-16 sm:-mt-20 min-h-[440px] sm:min-h-[520px] w-full overflow-hidden bg-zinc-950">
        {manga.backdrop_path && (
          <img
            src={manga.backdrop_path}
            alt={manga.title}
            className="absolute inset-0 h-full w-full object-cover opacity-40"
          />
        )}
        <div className="cine-vignette-hero absolute inset-0" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black via-black/80 to-transparent" />

        <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-28 pb-12 sm:flex-row sm:items-end sm:px-8 lg:px-12">
          {manga.poster_path && (
            <img
              src={manga.poster_path}
              alt={manga.title}
              className="hidden sm:block h-64 w-44 shrink-0 rounded-2xl object-cover shadow-2xl ring-1 ring-white/20 md:h-72 md:w-52"
            />
          )}

          <div className="flex-1">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-narmax-cyan/40 bg-narmax-cyan/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-narmax-cyan">
                {manga.format || 'MANGA'}
              </span>
              {manga.status && (
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  {manga.status.replace(/_/g, ' ')}
                </span>
              )}
              {manga.vote_average && (
                <span className="flex items-center gap-1 text-sm font-bold text-white">
                  <span className="text-amber-400">★</span> {manga.vote_average}/10
                </span>
              )}
              {manga.year && <span className="text-sm text-zinc-400">• {manga.year}</span>}
              {chapters.length > 0 && (
                <span className="text-sm text-zinc-400">• {chapters.length} Chapters</span>
              )}
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white drop-shadow-lg">
              {manga.title}
            </h1>
            {manga.romaji_title && manga.romaji_title !== manga.title && (
              <p className="mt-1 text-sm font-medium text-zinc-400">{manga.romaji_title}</p>
            )}

            {manga.genres?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {manga.genres.map((g) => (
                  <span key={g} className="rounded-lg border border-white/10 bg-black/50 px-2.5 py-1 text-xs text-zinc-300">
                    {g}
                  </span>
                ))}
              </div>
            )}

            {manga.description && (
              <p className="mt-4 max-w-3xl text-sm leading-relaxed text-zinc-300 line-clamp-4 sm:line-clamp-5">
                {manga.description}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to={`/manga/read/${manga.id}?ch=${firstCh?.number ?? 1}&provider=${activeProvider}${
                  firstCh?.id ? `&unitId=${encodeURIComponent(firstCh.id)}` : ''
                }`}
                className="cine-play-pill text-sm sm:text-base"
              >
                Read Chapter {firstCh?.number ?? 1}
              </Link>

              {latestCh && latestCh.number !== firstCh?.number && (
                <Link
                  to={`/manga/read/${manga.id}?ch=${latestCh.number}&provider=${activeProvider}${
                    latestCh.id ? `&unitId=${encodeURIComponent(latestCh.id)}` : ''
                  }`}
                  className="rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:border-narmax-cyan hover:text-narmax-cyan"
                >
                  Latest: Ch. {latestCh.number}
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Chapters Section */}
      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-8 lg:px-12">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-narmax-cyan">NARMAX Manga Reader</p>
            <h2 className="mt-1 text-2xl font-black text-white">Chapters ({chapters.length})</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Provider Selector */}
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs font-bold text-white outline-none focus:border-narmax-cyan"
            >
              <option value="auto">Source: Auto ({activeProvider})</option>
              {(manga.providers || []).map((p) => (
                <option key={p.id} value={p.id}>
                  Source: {p.label}
                </option>
              ))}
            </select>

            <input
              type="search"
              value={chapterQuery}
              onChange={(e) => setChapterQuery(e.target.value)}
              placeholder="Filter chapter..."
              className="w-36 sm:w-44 rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white outline-none placeholder:text-zinc-500 focus:border-narmax-cyan"
            />

            <button
              type="button"
              onClick={() => setSortDesc((s) => !s)}
              className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-200 hover:border-narmax-cyan hover:text-white"
            >
              {sortDesc ? 'Newest First ↓' : 'Oldest First ↑'}
            </button>
          </div>
        </div>

        {loadingChapters ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div key={idx} className="h-14 rounded-xl skeleton" />
            ))}
          </div>
        ) : filteredChapters.length > 0 ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredChapters.map((ch) => (
              <Link
                key={ch.id || ch.number}
                to={`/manga/read/${manga.id}?ch=${ch.number}&provider=${activeProvider}${
                  ch.id ? `&unitId=${encodeURIComponent(ch.id)}` : ''
                }`}
                className="group flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 transition hover:border-narmax-cyan/60 hover:bg-white/[0.07]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-narmax-cyan">
                    Chapter {ch.number}
                  </p>
                  <p className="mt-0.5 truncate text-xs font-medium text-zinc-300 group-hover:text-white">
                    {ch.title}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-bold text-zinc-500 transition group-hover:translate-x-0.5 group-hover:text-narmax-cyan">
                  →
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-12 text-center text-sm text-zinc-400">
            No chapters found on this source. Try switching the source dropdown above.
          </div>
        )}

        {/* Recommendations */}
        {manga.recommendations?.length > 0 && (
          <section className="mt-14">
            <h2 className="mb-5 text-2xl font-black text-white">Similar Manga</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {manga.recommendations.map((rec) => (
                <MovieGridCard
                  key={rec.id}
                  movie={rec}
                  kind="manga"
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
