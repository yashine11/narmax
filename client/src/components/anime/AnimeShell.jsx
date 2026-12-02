import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import AdminAvatar from '../AdminAvatar.jsx';
import RouteLoadingBar from '../RouteLoadingBar.jsx';
import { useSmartBack } from '../../hooks/useSmartBack.js';

export default function AnimeShell() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const handleBack = useSmartBack();

  const [scrolled, setScrolled] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [query, setQuery] = useState('');
  const [suggest, setSuggest] = useState([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
      setShowTop(window.scrollY > 650);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onClickOut = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
    };
    window.addEventListener('pointerdown', onClickOut);
    return () => window.removeEventListener('pointerdown', onClickOut);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggest([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      api
        .get('/api/anime/browse', { params: { q, perPage: 6 }, timeout: 15000 })
        .then((res) => setSuggest(res.data.results || []))
        .catch(() => setSuggest([]));
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearchFocused(false);
    navigate(`/anime?q=${encodeURIComponent(q)}`);
  };

  const scrollToTop = () => {
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      window.scrollTo(0, 0);
    }
  };

  return (
    <div className="anime-aurora-bg min-h-screen text-white">
      <RouteLoadingBar />

      {/* Clean Dedicated Anime Header (Anime & Manga Only) */}
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'border-b border-white/10 bg-[#09090b]/95 shadow-lg backdrop-blur-xl'
            : 'bg-gradient-to-b from-black/90 via-black/60 to-transparent'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1920px] items-center justify-between gap-3 px-4 sm:h-20 sm:px-8 tv:px-16">
          {/* Left: Back + Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            {location.pathname !== '/anime' && (
              <button
                type="button"
                onClick={handleBack}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition hover:border-white/35 hover:bg-white/15 active:scale-95"
                title="Go back"
                aria-label="Go back"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            )}

            <Link to="/anime" className="group flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-narmax-red text-sm font-black text-white transition-transform duration-300 group-hover:scale-105">
                N
              </div>
              <div className="leading-tight">
                <span className="block text-base sm:text-lg font-black tracking-wider text-white">
                  NARMAX <span className="text-zinc-400 font-bold">ANIME</span>
                </span>
                <span className="hidden sm:block text-[9px] font-semibold uppercase tracking-[0.24em] text-zinc-400">
                  Anime &amp; Manga
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Clean Anime Search */}
          <div ref={searchBoxRef} className="relative hidden md:block w-72 lg:w-96">
            <form onSubmit={handleSubmit}>
              <input
                type="search"
                value={query}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search anime (Frieren, Solo Leveling...)"
                className="w-full rounded-full border border-white/15 bg-white/[0.06] py-2 pl-4 pr-10 text-xs sm:text-sm text-white outline-none transition placeholder:text-zinc-400 focus:border-white/40 focus:bg-white/[0.1]"
              />
              <button
                type="submit"
                aria-label="Search anime"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-white text-black transition hover:bg-zinc-200"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="h-3.5 w-3.5">
                  <circle cx="11" cy="11" r="8" />
                  <path d="M21 21l-4.35-4.35" />
                </svg>
              </button>
            </form>

            {searchFocused && suggest.length > 0 && (
              <ul className="absolute left-0 right-0 top-full z-[100] mt-2 max-h-80 overflow-y-auto rounded-2xl border border-white/15 bg-zinc-950/98 p-2 shadow-2xl backdrop-blur-xl">
                {suggest.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={`/anime/${item.id}`}
                      onClick={() => {
                        setSearchFocused(false);
                        setQuery('');
                      }}
                      className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-white/10"
                    >
                      {item.poster_path ? (
                        <img
                          src={item.poster_path}
                          alt={item.title}
                          className="h-12 w-8 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="h-12 w-8 shrink-0 rounded-lg bg-zinc-800" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-white">{item.title}</p>
                        <p className="mt-0.5 text-[10px] text-zinc-400">
                          {item.format || 'TV'} {item.year ? `• ${item.year}` : ''}{' '}
                          {item.vote_average ? `• ★ ${item.vote_average}` : ''}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Right: Only Anime & Manga + Exit to Main Site */}
          <div className="flex items-center gap-2 sm:gap-3">
            <nav className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] p-1 backdrop-blur-xl">
              <NavLink
                to="/anime"
                end
                className={({ isActive }) =>
                  `rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    isActive ? 'bg-white text-black shadow' : 'text-zinc-300 hover:text-white'
                  }`
                }
              >
                Anime
              </NavLink>
              <NavLink
                to="/manga"
                className={({ isActive }) =>
                  `rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    isActive ? 'bg-white text-black shadow' : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                Manga
              </NavLink>
            </nav>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-white/35 hover:bg-white/10 hover:text-white"
              title="Return to Main Website"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l9-9 9 9M5 10v10a1 1 0 001 1h3m10-11v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1" />
              </svg>
              <span className="hidden sm:inline">Main Site</span>
            </Link>

            {user ? (
              <Link
                to="/profile"
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-white/20 bg-white/5 transition hover:border-white/50"
                title={user.username}
              >
                {user.role === 'admin' ? (
                  <AdminAvatar className="h-7 w-7" />
                ) : (
                  <img src={user.avatar} alt={user.username} className="h-full w-full object-cover" />
                )}
              </Link>
            ) : (
              <Link
                to="/login"
                className="rounded-full bg-narmax-red px-4 py-2 text-xs font-bold text-white transition hover:bg-red-700"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="pt-16 sm:pt-20">
        <Outlet />
      </main>

      {/* Clean Anime Footer (Anime & Manga Only) */}
      <footer className="relative z-10 mt-16 border-t border-white/10 bg-black/80">
        <div className="mx-auto flex max-w-[1920px] flex-col items-center justify-between gap-4 px-4 py-8 text-center sm:flex-row sm:px-8 sm:text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-narmax-red text-xs font-black text-white">
              N
            </div>
            <div>
              <p className="text-sm font-black tracking-wider text-white">NARMAX ANIME</p>
              <p className="text-xs text-zinc-400">Anime &amp; Manga · Clean Streaming Experience</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-semibold text-zinc-300">
            <Link to="/anime" className="hover:text-white transition">Anime</Link>
            <Link to="/manga" className="hover:text-white transition">Manga</Link>
            <Link to="/" className="hover:text-white transition">Main Site</Link>
          </div>
        </div>
      </footer>

      {showTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Back to top"
          className="fixed bottom-6 right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-zinc-900/90 text-white shadow-xl backdrop-blur-md transition hover:scale-105 hover:border-white/40"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
          </svg>
        </button>
      )}
    </div>
  );
}
