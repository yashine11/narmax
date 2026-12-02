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
    <div className="anime-aurora-bg min-h-screen text-white selection:bg-rose-500 selection:text-white">
      <RouteLoadingBar />

      {/* Dedicated Anime Header */}
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'border-b border-fuchsia-500/20 bg-[#080514]/92 shadow-[0_14px_44px_rgba(88,28,135,0.35)] backdrop-blur-2xl'
            : 'bg-gradient-to-b from-[#080514]/95 via-[#080514]/65 to-transparent'
        }`}
      >
        {/* Top subtle sakura-violet neon hairline */}
        <div className="h-[2px] w-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-cyan-400 opacity-85" />

        <div className="mx-auto flex h-16 max-w-[1920px] items-center justify-between gap-3 px-4 sm:h-20 sm:px-8 tv:px-16">
          {/* Left: Back + Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            {location.pathname !== '/anime' && (
              <button
                type="button"
                onClick={handleBack}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-fuchsia-400/25 bg-fuchsia-500/10 text-white transition hover:border-rose-400 hover:bg-rose-500/20 active:scale-95"
                title="Go back"
                aria-label="Go back"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            )}

            <Link to="/anime" className="group flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 via-fuchsia-600 to-indigo-600 shadow-[0_0_24px_rgba(244,63,94,0.45)] transition-transform duration-300 group-hover:scale-105">
                <span className="text-sm font-black text-white">ア</span>
              </div>
              <div className="leading-tight">
                <span className="block text-base sm:text-lg font-black tracking-wider text-white">
                  NARMAX <span className="bg-gradient-to-r from-rose-400 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">ANIME</span>
                </span>
                <span className="hidden sm:block text-[9px] font-bold uppercase tracking-[0.28em] text-fuchsia-300/75">
                  アニメ · Streaming Universe
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Quick Anime Search */}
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
                className="w-full rounded-full border border-fuchsia-400/25 bg-[#120d26]/85 py-2 pl-4 pr-10 text-xs sm:text-sm text-white outline-none transition placeholder:text-zinc-400 focus:border-rose-400 focus:bg-[#1a1236] focus:shadow-[0_0_20px_rgba(244,63,94,0.25)]"
              />
              <button
                type="submit"
                aria-label="Search anime"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white transition hover:brightness-110"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="h-3.5 w-3.5">
                  <circle cx="11" cy="11" r="8" />
                  <path d="M21 21l-4.35-4.35" />
                </svg>
              </button>
            </form>

            {searchFocused && suggest.length > 0 && (
              <ul className="absolute left-0 right-0 top-full z-[100] mt-2 max-h-80 overflow-y-auto rounded-2xl border border-fuchsia-400/25 bg-[#0e0920]/98 p-2 shadow-2xl backdrop-blur-2xl">
                {suggest.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={`/anime/${item.id}`}
                      onClick={() => {
                        setSearchFocused(false);
                        setQuery('');
                      }}
                      className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-fuchsia-500/15"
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
                        <p className="mt-0.5 text-[10px] text-fuchsia-300/80">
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

          {/* Right: Navigation Pills + Exit to Cinema */}
          <div className="flex items-center gap-2 sm:gap-3">
            <nav className="hidden xl:flex items-center gap-1 rounded-full border border-white/10 bg-[#120d26]/80 p-1 backdrop-blur-xl">
              <NavLink
                to="/anime"
                end
                className={({ isActive }) =>
                  `rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    isActive ? 'bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white shadow' : 'text-zinc-300 hover:text-white'
                  }`
                }
              >
                Anime Hub
              </NavLink>
              <Link
                to="/manga"
                className="rounded-full px-3.5 py-1.5 text-xs font-bold text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                Manga
              </Link>
              <Link
                to="/movies"
                className="rounded-full px-3.5 py-1.5 text-xs font-bold text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                Movies
              </Link>
              <Link
                to="/tv"
                className="rounded-full px-3.5 py-1.5 text-xs font-bold text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                Shows
              </Link>
            </nav>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-400/10 px-3.5 py-1.5 text-xs font-bold text-cyan-200 transition hover:border-cyan-300 hover:bg-cyan-400/20 hover:text-white"
              title="Return to Main Movies & TV Website"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l9-9 9 9M5 10v10a1 1 0 001 1h3m10-11v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1" />
              </svg>
              <span className="hidden sm:inline">Main Site</span>
            </Link>

            {user ? (
              <Link
                to="/profile"
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-fuchsia-400/35 bg-fuchsia-500/10 transition hover:border-rose-400"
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
                className="rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-600 px-4 py-2 text-xs font-bold text-white shadow-lg transition hover:brightness-110"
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

      {/* Dedicated Anime Footer */}
      <footer className="relative z-10 mt-16 border-t border-fuchsia-500/20 bg-[#070412]/90">
        <div className="mx-auto flex max-w-[1920px] flex-col items-center justify-between gap-4 px-4 py-8 text-center sm:flex-row sm:px-8 sm:text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-rose-500 to-fuchsia-600 text-xs font-black text-white">
              ア
            </div>
            <div>
              <p className="text-sm font-black tracking-wider text-white">NARMAX ANIME</p>
              <p className="text-xs text-zinc-400">Dedicated HLS Anime Experience · 30,000+ Titles</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-semibold text-zinc-300">
            <Link to="/anime" className="hover:text-rose-400 transition">Anime Hub</Link>
            <Link to="/manga" className="hover:text-rose-400 transition">Manga Reader</Link>
            <Link to="/movies" className="hover:text-cyan-300 transition">Movies</Link>
            <Link to="/tv" className="hover:text-cyan-300 transition">TV Shows</Link>
            <Link to="/" className="hover:text-white transition">Back to Main Site</Link>
          </div>
        </div>
      </footer>

      {showTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Back to top"
          className="fixed bottom-6 right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-fuchsia-400/35 bg-[#120d26]/90 text-white shadow-xl backdrop-blur-md transition hover:scale-105 hover:border-rose-400"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
          </svg>
        </button>
      )}
    </div>
  );
}
