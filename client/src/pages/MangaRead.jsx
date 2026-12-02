import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import api from '../api/client.js';

export default function MangaRead() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const chapterParam = Number(searchParams.get('ch')) || 1;
  const unitIdParam = searchParams.get('unitId') || '';
  const providerParam = searchParams.get('provider') || 'auto';

  const [manga, setManga] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [pages, setPages] = useState([]);
  const [providers, setProviders] = useState([]);
  const [activeProvider, setActiveProvider] = useState(providerParam);
  const [activeProviderLabel, setActiveProviderLabel] = useState(providerParam);

  const [loadingPages, setLoadingPages] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  // Reader settings
  const [readMode, setReadMode] = useState(() => {
    try {
      return localStorage.getItem('narmax:manga-mode') || 'vertical'; // 'vertical' | 'single'
    } catch {
      return 'vertical';
    }
  });
  const [pageWidth, setPageWidth] = useState(() => {
    try {
      return Number(localStorage.getItem('narmax:manga-width')) || 820;
    } catch {
      return 820;
    }
  });
  const [currentPage, setCurrentPage] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/api/manga/info/${id}`, { timeout: 25000 })
      .then((res) => {
        if (!cancelled) {
          setManga(res.data);
          if (res.data.providers) setProviders(res.data.providers);
        }
      })
      .catch(() => {});

    api
      .get(`/api/manga/chapters/${id}`, { params: { provider: providerParam }, timeout: 30000 })
      .then((res) => {
        if (!cancelled) setChapters(res.data.chapters || []);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [id, providerParam]);

  useEffect(() => {
    let cancelled = false;
    setLoadingPages(true);
    setError('');
    setPages([]);
    setCurrentPage(0);

    api
      .get('/api/manga/read', {
        params: {
          id,
          chapter: chapterParam,
          unitId: unitIdParam || undefined,
          provider: providerParam,
        },
        timeout: 35000,
      })
      .then((res) => {
        if (cancelled) return;
        setPages(res.data.imageUrls || []);
        setActiveProvider(res.data.provider || providerParam);
        setActiveProviderLabel(res.data.providerLabel || res.data.provider || providerParam);
        if (res.data.providers) setProviders(res.data.providers);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.data?.message || 'Could not load pages for this chapter.');
      })
      .finally(() => {
        if (!cancelled) setLoadingPages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, chapterParam, unitIdParam, providerParam, reloadTick]);

  const currentIdx = useMemo(
    () => chapters.findIndex((c) => Number(c.number) === Number(chapterParam)),
    [chapters, chapterParam]
  );
  const prevChapter = currentIdx > 0 ? chapters[currentIdx - 1] : null;
  const nextChapter = currentIdx >= 0 && currentIdx < chapters.length - 1 ? chapters[currentIdx + 1] : null;

  const goToChapter = useCallback(
    (chObj, nextProvider = providerParam) => {
      if (!chObj) return;
      const nextParams = {
        ch: String(chObj.number),
        provider: nextProvider,
      };
      if (chObj.id && nextProvider === providerParam) {
        nextParams.unitId = chObj.id;
      }
      setSearchParams(nextParams, { replace: true });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [providerParam, setSearchParams]
  );

  const handleProviderChange = (newProv) => {
    setSearchParams({
      ch: String(chapterParam),
      provider: newProv,
    }, { replace: true });
  };

  const toggleReadMode = () => {
    setReadMode((prev) => {
      const next = prev === 'vertical' ? 'single' : 'vertical';
      try {
        localStorage.setItem('narmax:manga-mode', next);
      } catch {}
      return next;
    });
  };

  const changeWidth = (delta) => {
    setPageWidth((prev) => {
      const next = Math.max(480, Math.min(1400, prev + delta));
      try {
        localStorage.setItem('narmax:manga-width', String(next));
      } catch {}
      return next;
    });
  };

  // Keyboard navigation in Single Page mode
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (readMode !== 'single' || pages.length === 0) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (currentPage < pages.length - 1) {
          setCurrentPage((p) => p + 1);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (nextChapter) {
          goToChapter(nextChapter);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (currentPage > 0) {
          setCurrentPage((p) => p - 1);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (prevChapter) {
          goToChapter(prevChapter);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentPage, goToChapter, nextChapter, pages.length, prevChapter, readMode]);

  return (
    <div className="min-h-screen bg-[#06080e] text-white pb-20">
      <Helmet>
        <title>
          {manga ? `${manga.title} Ch. ${chapterParam} — NARMAX Manga Reader` : 'NARMAX Manga Reader'}
        </title>
      </Helmet>

      {/* Top Reader Toolbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate(`/manga/${id}`)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition hover:border-narmax-cyan hover:bg-white/10"
              aria-label="Back to manga details"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-white sm:text-base">
                {manga?.title || 'Loading Manga...'}
              </p>
              <p className="text-[11px] font-semibold text-narmax-cyan">
                Chapter {chapterParam} · {activeProviderLabel}
                {pages.length > 0 ? ` · ${pages.length} pages` : ''}
              </p>
            </div>
          </div>

          {/* Reader Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {chapters.length > 0 && (
              <select
                value={chapterParam}
                onChange={(e) => {
                  const found = chapters.find((c) => Number(c.number) === Number(e.target.value));
                  if (found) goToChapter(found);
                }}
                aria-label="Select Chapter"
                className="max-w-[160px] rounded-full border border-white/15 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-white outline-none focus:border-narmax-cyan"
              >
                {chapters.map((ch) => (
                  <option key={ch.id || ch.number} value={ch.number}>
                    Ch. {ch.number}
                  </option>
                ))}
              </select>
            )}

            <select
              value={providerParam}
              onChange={(e) => handleProviderChange(e.target.value)}
              aria-label="Select Manga Provider"
              className="rounded-full border border-white/15 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-white outline-none focus:border-narmax-cyan"
            >
              <option value="auto">Auto ({activeProvider})</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={toggleReadMode}
              className="rounded-full border border-narmax-cyan/40 bg-narmax-cyan/15 px-3.5 py-1.5 text-xs font-bold text-narmax-cyan transition hover:bg-narmax-cyan hover:text-black"
            >
              {readMode === 'vertical' ? 'Mode: Vertical' : 'Mode: Single Page'}
            </button>

            <div className="hidden sm:flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-1">
              <button
                type="button"
                onClick={() => changeWidth(-100)}
                aria-label="Zoom out"
                className="px-2 text-xs font-bold text-zinc-300 hover:text-white"
              >
                −
              </button>
              <span className="text-[11px] font-semibold text-zinc-400">{pageWidth}px</span>
              <button
                type="button"
                onClick={() => changeWidth(100)}
                aria-label="Zoom in"
                className="px-2 text-xs font-bold text-zinc-300 hover:text-white"
              >
                +
              </button>
            </div>

            <Link
              to="/manga"
              className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-zinc-200 transition hover:border-white/35 hover:text-white"
            >
              Catalog
            </Link>
          </div>
        </div>
      </header>

      {/* Main Pages Area */}
      <main className="mx-auto px-2 py-6 sm:px-6">
        {loadingPages ? (
          <div className="flex min-h-[65vh] flex-col items-center justify-center">
            <div className="h-12 w-12 animate-spin rounded-full border-3 border-white/15 border-t-narmax-cyan" />
            <p className="mt-4 text-sm font-bold text-white">Loading Chapter {chapterParam}...</p>
            <p className="mt-1 text-xs text-zinc-400">Fetching pages from {activeProviderLabel}</p>
          </div>
        ) : error || pages.length === 0 ? (
          <div className="mx-auto my-12 max-w-lg rounded-3xl border border-white/10 bg-white/[0.03] p-8 text-center">
            <p className="text-xs font-black uppercase tracking-[0.22em] text-narmax-red">Chapter Error</p>
            <h2 className="mt-2 text-xl font-bold text-white">{error || 'No pages returned'}</h2>
            <p className="mt-2 text-xs text-zinc-400">Try switching to another manga source below:</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {providers.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleProviderChange(p.id)}
                  className="rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-bold text-white hover:border-narmax-cyan hover:text-narmax-cyan"
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setReloadTick((t) => t + 1)}
                className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-black hover:bg-zinc-200"
              >
                Retry
              </button>
            </div>
          </div>
        ) : readMode === 'vertical' ? (
          /* Vertical Webtoon / Long-Strip Mode */
          <div className="mx-auto flex flex-col items-center gap-1" style={{ maxWidth: `${pageWidth}px` }}>
            {pages.map((src, idx) => (
              <img
                key={`${src}-${idx}`}
                src={src}
                alt={`Page ${idx + 1}`}
                loading={idx < 4 ? 'eager' : 'lazy'}
                className="w-full rounded-sm bg-zinc-950 object-contain"
              />
            ))}
          </div>
        ) : (
          /* Single Page Mode (Desktop / Tablet / Smart TV friendly) */
          <div className="mx-auto flex flex-col items-center" style={{ maxWidth: `${pageWidth}px` }}>
            <div className="relative w-full">
              <img
                src={pages[currentPage]}
                alt={`Page ${currentPage + 1}`}
                className="mx-auto max-h-[84vh] w-auto rounded-lg bg-zinc-950 object-contain shadow-2xl"
              />

              {/* Left / Right Click Regions */}
              <button
                type="button"
                aria-label="Previous page"
                onClick={() => {
                  if (currentPage > 0) setCurrentPage((p) => p - 1);
                  else if (prevChapter) goToChapter(prevChapter);
                }}
                className="absolute inset-y-0 left-0 w-1/3 cursor-pointer opacity-0 hover:opacity-100 flex items-center justify-start pl-4 transition"
              >
                <span className="rounded-full bg-black/75 px-3 py-2 text-xs font-bold text-white ring-1 ring-white/20">
                  ← Prev
                </span>
              </button>
              <button
                type="button"
                aria-label="Next page"
                onClick={() => {
                  if (currentPage < pages.length - 1) setCurrentPage((p) => p + 1);
                  else if (nextChapter) goToChapter(nextChapter);
                }}
                className="absolute inset-y-0 right-0 w-1/3 cursor-pointer opacity-0 hover:opacity-100 flex items-center justify-end pr-4 transition"
              >
                <span className="rounded-full bg-black/75 px-3 py-2 text-xs font-bold text-white ring-1 ring-white/20">
                  Next →
                </span>
              </button>
            </div>

            {/* Page Scrubber */}
            <div className="mt-5 flex w-full max-w-md items-center gap-3 rounded-full border border-white/15 bg-zinc-900/90 px-4 py-2">
              <button
                type="button"
                disabled={currentPage === 0}
                onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                className="text-xs font-bold text-white disabled:opacity-30"
              >
                ←
              </button>
              <input
                type="range"
                min={0}
                max={pages.length - 1}
                value={currentPage}
                onChange={(e) => setCurrentPage(Number(e.target.value))}
                className="flex-1 accent-narmax-cyan cursor-pointer"
              />
              <span className="text-xs font-bold tabular-nums text-zinc-200">
                {currentPage + 1} / {pages.length}
              </span>
              <button
                type="button"
                disabled={currentPage >= pages.length - 1}
                onClick={() => setCurrentPage((p) => Math.min(pages.length - 1, p + 1))}
                className="text-xs font-bold text-white disabled:opacity-30"
              >
                →
              </button>
            </div>
          </div>
        )}

        {/* Bottom Chapter Navigation */}
        {!loadingPages && pages.length > 0 && (
          <div className="mx-auto mt-10 flex max-w-xl items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <button
              type="button"
              disabled={!prevChapter}
              onClick={() => goToChapter(prevChapter)}
              className="rounded-full border border-white/15 bg-black/60 px-5 py-2.5 text-xs font-bold text-white transition hover:border-narmax-cyan disabled:opacity-30 disabled:cursor-not-allowed"
            >
              ← Chapter {prevChapter?.number ?? ''}
            </button>
            <span className="text-xs font-bold text-zinc-400">Chapter {chapterParam}</span>
            <button
              type="button"
              disabled={!nextChapter}
              onClick={() => goToChapter(nextChapter)}
              className="rounded-full bg-white px-5 py-2.5 text-xs font-bold text-black transition hover:bg-zinc-200 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              Chapter {nextChapter?.number ?? ''} →
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
