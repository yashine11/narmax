import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { readFastCache } from '../lib/fastCache.js';
import { setTvModePreference, useTvMode } from '../lib/tvMode.js';
import Logo from './Logo.jsx';
import AdminAvatar from './AdminAvatar.jsx';

const ENTERED_KEY = 'narmax:profile_entered';
const SKIP_INTRO_KEY = 'narmax:skip_intro_once';

const BYPASS_PREFIXES = ['/login', '/register', '/auth/callback', '/watch', '/anime/watch', '/manga/read', '/kids'];
const MOSAIC_SLOTS = 24;

const FALLBACK_MOSAIC_POSTERS = [
  'https://image.tmdb.org/t/p/w342/bSqt9rhDZx1Q7UZ86dBPKdNomp2.jpg',
  'https://image.tmdb.org/t/p/w342/yn5ihODtZ7ofn8pDYfxCmxh8AXI.jpg',
  'https://image.tmdb.org/t/p/w342/stAu0oF6dY3g5hqG5u2A0qP8y9I.jpg',
  'https://image.tmdb.org/t/p/w342/onTSipZ8R3bliBdKfPtsDuHTdlL.jpg',
  'https://image.tmdb.org/t/p/w342/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
  'https://image.tmdb.org/t/p/w342/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg',
  'https://image.tmdb.org/t/p/w342/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg',
  'https://image.tmdb.org/t/p/w342/vpnVM9B6NMmQpWeZvzLvDESb2QY.jpg',
];

function getStorageFlag(key) {
  try {
    return window.sessionStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function setStorageFlag(key, value) {
  try {
    if (value) window.sessionStorage.setItem(key, 'true');
    else window.sessionStorage.removeItem(key);
  } catch {
    // ignore storage errors on restricted TVs
  }
}

function getCachedPosters() {
  const cached = readFastCache('narmax:cache:home', 24 * 60 * 60 * 1000);
  const pool = cached ? [...(cached.trending || []), ...(cached.popular || []), ...(cached.topRated || [])] : [];
  const urls = [];
  const seen = new Set();
  for (const item of pool) {
    if (item?.poster_path && !seen.has(item.poster_path)) {
      seen.add(item.poster_path);
      urls.push(item.poster_path);
    }
    if (urls.length >= MOSAIC_SLOTS) break;
  }
  return urls.length >= 6 ? urls : [...urls, ...FALLBACK_MOSAIC_POSTERS];
}

function PosterMosaicBackdrop({ dimmed = false, lightweight = false }) {
  const posters = useMemo(() => (lightweight ? [] : getCachedPosters()), [lightweight]);

  if (lightweight) {
    return (
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: dimmed
            ? 'linear-gradient(125deg, #1a0720 0%, #070b18 52%, #051d26 100%)'
            : 'linear-gradient(125deg, #27092f 0%, #080d1e 52%, #062a34 100%)',
        }}
        aria-hidden="true"
      />
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#060812]" aria-hidden="true">
      {/* Diagonal Tilted Poster Grid (MBC / Shahid Backdrop) */}
      <div className="animate-mosaic-drift absolute -inset-24 grid grid-cols-4 sm:grid-cols-6 gap-2.5 sm:gap-3.5 opacity-45">
        {Array.from({ length: MOSAIC_SLOTS }).map((_, idx) => {
          const src = posters.length ? posters[idx % posters.length] : null;
          return (
            <div
              key={idx}
              className="aspect-[2/3] overflow-hidden rounded-lg border border-white/[0.06] bg-gradient-to-br from-white/[0.06] to-white/[0.015]"
            >
              {src && (
                <img
                  src={src}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="h-full w-full object-cover opacity-80 saturate-50"
                  loading="eager"
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Deep plum -> midnight -> dark teal wash like MBC/Shahid splash */}
      <div
        className="absolute inset-0"
        style={{
          background: dimmed
            ? 'linear-gradient(115deg, rgba(46, 10, 52, 0.88) 0%, rgba(7, 11, 24, 0.94) 50%, rgba(6, 44, 56, 0.88) 100%)'
            : 'linear-gradient(115deg, rgba(66, 12, 72, 0.78) 0%, rgba(8, 13, 30, 0.84) 50%, rgba(6, 56, 68, 0.78) 100%)',
        }}
      />

      {/* Soft center vignette for sharp white logo contrast */}
      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(circle at 50% 50%, rgba(4, 7, 16, 0.55) 0%, rgba(3, 5, 12, 0.25) 55%, rgba(2, 4, 10, 0.7) 100%)',
        }}
      />
    </div>
  );
}

function ProfileAvatarTile({ user, failed, onError }) {
  if (user?.role === 'admin') {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-sky-950 via-zinc-900 to-black">
        <AdminAvatar className="h-10 w-10 sm:h-12 sm:w-12" />
      </div>
    );
  }

  if (user?.avatar && !failed) {
    return (
      <img
        src={user.avatar}
        alt={user.username || 'User profile'}
        onError={onError}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
    );
  }

  const initial = String(user?.username || 'U').trim().charAt(0).toUpperCase() || 'U';
  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 via-zinc-900 to-black">
      <span className="text-2xl sm:text-3xl font-black text-white">{initial}</span>
    </div>
  );
}

export default function IntroProfileGate() {
  const { user, loading: authLoading } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tvMode = useTvMode();

  const isBypassedRoute = BYPASS_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  const [stage, setStage] = useState(() => {
    if (getStorageFlag(ENTERED_KEY)) return 'done';
    if (getStorageFlag(SKIP_INTRO_KEY)) {
      setStorageFlag(SKIP_INTRO_KEY, false);
      return 'profiles';
    }
    return 'loading';
  });
  const [minDelayDone, setMinDelayDone] = useState(stage !== 'loading');
  const [exitingLoader, setExitingLoader] = useState(false);
  const [exitingGate, setExitingGate] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const firstProfileRef = useRef(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.avatar, user?.id]);

  // Auto-focus first profile button for Samsung / Android TV remotes
  useEffect(() => {
    if (stage === 'profiles' && !authLoading && !isBypassedRoute) {
      const id = window.setTimeout(() => {
        try {
          firstProfileRef.current?.focus();
        } catch {
          // Ignore
        }
      }, 60);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [stage, authLoading, isBypassedRoute, user]);

  // Re-check skip flag when returning from /login or /auth/callback
  useEffect(() => {
    if (stage === 'done' || isBypassedRoute) return;
    if (getStorageFlag(SKIP_INTRO_KEY)) {
      setStorageFlag(SKIP_INTRO_KEY, false);
      setMinDelayDone(true);
      setStage('profiles');
    }
  }, [pathname, isBypassedRoute, stage]);

  // Snappy splash duration (~2.0s desktop, ~350ms on Smart TVs for instant load)
  useEffect(() => {
    if (stage !== 'loading') return undefined;
    const timer = window.setTimeout(() => {
      setMinDelayDone(true);
    }, tvMode ? 350 : 2000);
    return () => window.clearTimeout(timer);
  }, [stage, tvMode]);

  // Transition smoothly into profiles once timer and auth finish
  useEffect(() => {
    if (stage !== 'loading' || !minDelayDone || authLoading) return undefined;
    setExitingLoader(true);
    const fadeTimer = window.setTimeout(() => {
      setStage('profiles');
      setExitingLoader(false);
    }, 300);
    return () => window.clearTimeout(fadeTimer);
  }, [stage, minDelayDone, authLoading]);

  if (stage === 'done' || isBypassedRoute) return null;

  const completeEntry = (targetPath) => {
    setStorageFlag(ENTERED_KEY, true);
    setStorageFlag(SKIP_INTRO_KEY, false);
    window.dispatchEvent(new Event('narmax:profile-entered'));
    setExitingGate(true);
    window.setTimeout(() => {
      setStage('done');
      setExitingGate(false);
      if (targetPath && pathname !== targetPath) {
        navigate(targetPath);
      }
    }, 220);
  };

  const handleSkipIntro = () => {
    if (authLoading) return;
    setMinDelayDone(true);
    setExitingLoader(true);
    window.setTimeout(() => {
      setStage('profiles');
      setExitingLoader(false);
    }, 200);
  };

  const handleGoToLogin = () => {
    setStorageFlag(SKIP_INTRO_KEY, true);
    navigate('/login');
  };

  if (stage === 'loading') {
    return (
      <div
        className={`fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden px-6 transition-all duration-300 ${
          exitingLoader ? 'opacity-0 scale-[1.02]' : 'opacity-100 scale-100'
        }`}
        role="status"
        aria-label="Loading NARMAX"
      >
        <PosterMosaicBackdrop lightweight={tvMode} />

        {/* Clean NARMAX-only animated logo lockup over the mosaic backdrop */}
        <div className="relative z-10 flex flex-col items-center animate-mbc-lockup">
          <div className="relative overflow-hidden rounded-3xl p-1.5">
            <Logo className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl shadow-[0_14px_40px_rgba(0,0,0,0.75)]" />
            <div
              className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-narmax-glint"
              aria-hidden="true"
            />
          </div>

          <span className="mt-4 text-3xl sm:text-4xl font-black tracking-[0.22em] text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]">
            NAR<span className="text-[#e50914]">MAX</span>
          </span>

          <div className="mt-5 h-[2px] w-36 sm:w-44 overflow-hidden rounded-full bg-white/15">
            <div className="h-full w-full rounded-full bg-white/90 animate-mbc-bar" />
          </div>
        </div>

        {!authLoading && (
          <button
            type="button"
            onClick={handleSkipIntro}
            className="absolute bottom-6 right-6 z-10 rounded-full border border-white/15 bg-black/35 px-3.5 py-1 text-xs font-semibold text-zinc-300 backdrop-blur-md transition hover:border-white/40 hover:text-white"
          >
            Skip →
          </button>
        )}
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#060812]">
        <PosterMosaicBackdrop dimmed lightweight={tvMode} />
        <Logo className="relative z-10 h-12 w-12 animate-pulse rounded-xl" />
      </div>
    );
  }

  return (
    <div
      id="intro-profile-gate"
      role="dialog"
      aria-modal="true"
      aria-label="Select profile"
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-y-auto px-4 py-8 transition-all duration-200 ${
        exitingGate ? 'opacity-0 scale-[1.02]' : 'opacity-100 scale-100'
      }`}
    >
      <PosterMosaicBackdrop dimmed lightweight={tvMode} />

      <div className="relative z-10 flex w-full max-w-lg flex-col items-center text-center animate-rise-fade">
        <div className="mb-5 flex items-center gap-2">
          <Logo className="h-7 w-7 rounded-lg" />
          <span className="text-lg font-black tracking-wide text-white">NARMAX</span>
        </div>

        <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
          Who&apos;s watching?
        </h1>

        <div className="mt-7 flex flex-wrap items-start justify-center gap-5 sm:gap-8">
          {user ? (
            <>
              {/* Account Owner Profile */}
              <button
                ref={firstProfileRef}
                type="button"
                onClick={() => completeEntry()}
                className="group flex flex-col items-center gap-2.5 rounded-2xl p-1.5 focus:outline-none"
              >
                <div className="h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-2xl border border-white/25 bg-zinc-900 shadow-lg transition-all duration-200 group-hover:scale-105 group-hover:border-white group-focus-visible:border-white">
                  <ProfileAvatarTile
                    user={user}
                    failed={avatarFailed}
                    onError={() => setAvatarFailed(true)}
                  />
                </div>
                <span className="max-w-[100px] truncate text-xs sm:text-sm font-semibold text-zinc-300 transition group-hover:text-white">
                  {user.username || 'Profile'}
                </span>
              </button>

              {/* Kids Profile */}
              <button
                type="button"
                onClick={() => completeEntry('/kids')}
                className="group flex flex-col items-center gap-2.5 focus:outline-none"
              >
                <div className="flex h-20 w-20 sm:h-24 sm:w-24 flex-col items-center justify-center overflow-hidden rounded-2xl border border-sky-300/35 bg-gradient-to-br from-sky-500 to-indigo-700 shadow-lg transition-all duration-200 group-hover:scale-105 group-hover:border-white group-focus-visible:border-white">
                  <svg viewBox="0 0 48 48" className="h-8 w-8 sm:h-9 sm:w-9 text-white" fill="none" aria-hidden="true">
                    <path
                      d="M24 5l3.5 7.2 7.8 1.2-5.6 5.5 1.3 7.8L24 23l-7 3.7 1.3-7.8-5.6-5.5 7.8-1.2L24 5z"
                      fill="#FDE047"
                    />
                    <path
                      d="M15 32c2.5 3.6 6 5.5 9 5.5s6.5-1.9 9-5.5"
                      stroke="currentColor"
                      strokeWidth="3.4"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="mt-0.5 text-[10px] font-black uppercase tracking-[0.2em] text-white/95">
                    KIDS
                  </span>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-zinc-300 transition group-hover:text-white">
                  Kids
                </span>
              </button>
            </>
          ) : (
            <>
              {/* Guest Profile */}
              <button
                ref={firstProfileRef}
                type="button"
                onClick={() => completeEntry()}
                className="group flex flex-col items-center gap-2.5 rounded-2xl p-1.5 focus:outline-none"
              >
                <div className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center overflow-hidden rounded-2xl border border-white/25 bg-gradient-to-br from-slate-700 to-zinc-900 shadow-lg transition-all duration-200 group-hover:scale-105 group-hover:border-white group-focus-visible:border-white">
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-9 w-9 sm:h-10 sm:w-10 text-zinc-200" aria-hidden="true">
                    <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.418 0-8 2.462-8 5.5 0 .828.672 1.5 1.5 1.5h13c.828 0 1.5-.672 1.5-1.5 0-3.038-3.582-5.5-8-5.5Z" />
                  </svg>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-zinc-300 transition group-hover:text-white">
                  Guest
                </span>
              </button>

              {/* Log In */}
              <button
                type="button"
                onClick={handleGoToLogin}
                className="group flex flex-col items-center gap-2.5 focus:outline-none"
              >
                <div className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center overflow-hidden rounded-2xl border border-white/25 bg-gradient-to-br from-[#2b0910] to-zinc-950 shadow-lg transition-all duration-200 group-hover:scale-105 group-hover:border-[#e50914] group-focus-visible:border-[#e50914]">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-8 w-8 sm:h-9 sm:w-9 text-white" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
                  </svg>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-zinc-300 transition group-hover:text-white">
                  Log In
                </span>
              </button>
            </>
          )}

          {/* TV Mode Tile (Fast, Picture-Only Hero + Clean Cards for Samsung / Android TVs) */}
          <button
            type="button"
            onClick={() => {
              setTvModePreference(true);
              completeEntry();
            }}
            className="group flex flex-col items-center gap-2.5 rounded-2xl p-1.5 focus:outline-none"
          >
            <div className={`flex h-20 w-20 sm:h-24 sm:w-24 flex-col items-center justify-center overflow-hidden rounded-2xl border shadow-lg transition-all duration-200 group-hover:scale-105 ${
              tvMode
                ? 'border-narmax-cyan bg-gradient-to-br from-cyan-900 to-zinc-950 ring-2 ring-narmax-cyan/50'
                : 'border-white/25 bg-gradient-to-br from-cyan-950 to-zinc-950 group-hover:border-narmax-cyan group-focus-visible:border-narmax-cyan'
            }`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-8 w-8 sm:h-9 sm:w-9 text-narmax-cyan" aria-hidden="true">
                <rect x="2" y="4" width="20" height="14" rx="2" />
                <path strokeLinecap="round" d="M8 21h8M12 18v3" />
              </svg>
              <span className="mt-1 text-[9px] font-black uppercase tracking-[0.18em] text-narmax-cyan">
                FAST UI
              </span>
            </div>
            <span className="text-xs sm:text-sm font-semibold text-zinc-300 transition group-hover:text-white">
              TV Mode
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
