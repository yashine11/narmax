import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Logo, { SnowyBrandText } from './Logo.jsx';
import AdminAvatar from './AdminAvatar.jsx';

const ENTERED_KEY = 'narmax:profile_entered';
const SKIP_INTRO_KEY = 'narmax:skip_intro_once';

const BYPASS_PREFIXES = ['/login', '/register', '/auth/callback', '/watch', '/anime/watch', '/manga/read', '/kids'];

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

function ProfileAvatarTile({ user, failed, onError }) {
  if (user?.role === 'admin') {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-sky-950 via-zinc-900 to-black">
        <AdminAvatar className="h-16 w-16 sm:h-20 sm:w-20" />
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
      <span className="text-4xl sm:text-5xl font-black text-white drop-shadow">{initial}</span>
    </div>
  );
}

export default function IntroProfileGate() {
  const { user, loading: authLoading } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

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

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.avatar, user?.id]);

  // Re-check skip flag when returning from /login or /auth/callback
  useEffect(() => {
    if (stage === 'done' || isBypassedRoute) return;
    if (getStorageFlag(SKIP_INTRO_KEY)) {
      setStorageFlag(SKIP_INTRO_KEY, false);
      setMinDelayDone(true);
      setStage('profiles');
    }
  }, [pathname, isBypassedRoute, stage]);

  // Minimum duration for the Shahid-inspired loading animation (~2.15s)
  useEffect(() => {
    if (stage !== 'loading') return undefined;
    const timer = window.setTimeout(() => {
      setMinDelayDone(true);
    }, 2150);
    return () => window.clearTimeout(timer);
  }, [stage]);

  // Transition smoothly from loading screen to profile selection once both timer & auth settle
  useEffect(() => {
    if (stage !== 'loading' || !minDelayDone || authLoading) return undefined;
    setExitingLoader(true);
    const fadeTimer = window.setTimeout(() => {
      setStage('profiles');
      setExitingLoader(false);
    }, 340);
    return () => window.clearTimeout(fadeTimer);
  }, [stage, minDelayDone, authLoading]);

  if (stage === 'done' || isBypassedRoute) return null;

  const completeEntry = (targetPath) => {
    setStorageFlag(ENTERED_KEY, true);
    setStorageFlag(SKIP_INTRO_KEY, false);
    setExitingGate(true);
    window.setTimeout(() => {
      setStage('done');
      setExitingGate(false);
      if (targetPath && pathname !== targetPath) {
        navigate(targetPath);
      }
    }, 240);
  };

  const handleSkipIntro = () => {
    if (authLoading) return;
    setMinDelayDone(true);
    setExitingLoader(true);
    window.setTimeout(() => {
      setStage('profiles');
      setExitingLoader(false);
    }, 220);
  };

  const handleGoToLogin = () => {
    setStorageFlag(SKIP_INTRO_KEY, true);
    navigate('/login');
  };

  if (stage === 'loading') {
    return (
      <div
        className={`fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-[#03050a] px-6 transition-all duration-300 ${
          exitingLoader ? 'opacity-0 scale-[1.03]' : 'opacity-100 scale-100'
        }`}
        role="status"
        aria-label="Loading NARMAX"
      >
        {/* Shahid-inspired ambient soft emerald/sky/gold radial shimmer */}
        <div
          className="pointer-events-none absolute inset-0 animate-shahid-aura"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(16, 185, 129, 0.14) 0%, rgba(56, 189, 248, 0.08) 28%, rgba(224, 182, 83, 0.04) 48%, rgba(3, 5, 10, 0) 72%)',
          }}
        />

        {/* Center animated emblem + sweeping spectrum orbit */}
        <div className="relative flex flex-col items-center">
          <div className="relative flex h-32 w-32 sm:h-40 sm:w-40 items-center justify-center">
            <svg
              viewBox="0 0 160 160"
              className="pointer-events-none absolute inset-0 h-full w-full animate-shahid-orbit"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="shahidRing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.9" />
                  <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#e0b653" stopOpacity="0.9" />
                </linearGradient>
              </defs>
              <circle
                cx="80"
                cy="80"
                r="72"
                fill="none"
                stroke="url(#shahidRing)"
                strokeWidth="2.2"
                strokeDasharray="125 90 48 90"
                strokeLinecap="round"
              />
            </svg>

            <div className="relative overflow-hidden rounded-3xl p-2 animate-shahid-emblem">
              <Logo className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl shadow-[0_18px_50px_rgba(0,0,0,0.85)]" />
              <div
                className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-shahid-glint"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="mt-6 animate-shahid-word">
            <SnowyBrandText className="text-3xl sm:text-4xl" />
          </div>

          {/* Shahid-style sleek multi-tone spectrum progress ribbon */}
          <div className="mt-6 h-[3px] w-48 sm:w-60 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full w-full rounded-full animate-shahid-ribbon"
              style={{
                background: 'linear-gradient(90deg, #10b981 0%, #38bdf8 45%, #e0b653 78%, #e50914 100%)',
              }}
            />
          </div>

          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.34em] text-zinc-400">
            Cinema • Series • Anime
          </p>
        </div>

        {!authLoading && (
          <button
            type="button"
            onClick={handleSkipIntro}
            className="absolute bottom-6 right-6 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-white/35 hover:bg-white/10 hover:text-white"
          >
            Skip →
          </button>
        )}
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#03050a]">
        <Logo className="h-14 w-14 animate-pulse rounded-2xl" />
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-y-auto bg-[#04070e]/95 px-4 py-10 backdrop-blur-2xl transition-all duration-200 ${
        exitingGate ? 'opacity-0 scale-[1.02]' : 'opacity-100 scale-100'
      }`}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 45% at 50% 0%, rgba(186, 230, 253, 0.08) 0%, transparent 70%)',
        }}
      />

      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center text-center animate-rise-fade">
        <div className="mb-8 flex items-center gap-3">
          <Logo className="h-9 w-9 rounded-xl shadow-lg" />
          <SnowyBrandText className="text-2xl" />
        </div>

        <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
          Who&apos;s watching?
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          {user ? 'Choose a profile to enter NARMAX' : 'Continue as Guest or sign in to your account'}
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-6 sm:gap-10">
          {user ? (
            <>
              {/* Account Owner Profile */}
              <button
                type="button"
                onClick={() => completeEntry()}
                className="group flex flex-col items-center gap-3 focus:outline-none"
              >
                <div className="snowy-card h-36 w-36 sm:h-44 sm:w-44 overflow-hidden rounded-2xl border-2 border-white/20 bg-zinc-900 shadow-2xl transition-all duration-300 group-hover:-translate-y-1.5 group-hover:border-white group-hover:shadow-[0_20px_50px_rgba(255,255,255,0.12)] group-focus-visible:border-white">
                  <ProfileAvatarTile
                    user={user}
                    failed={avatarFailed}
                    onError={() => setAvatarFailed(true)}
                  />
                </div>
                <div className="text-center">
                  <p className="max-w-[160px] truncate text-base sm:text-lg font-bold text-zinc-200 transition group-hover:text-white">
                    {user.username || 'Profile'}
                  </p>
                  <p className="text-xs text-zinc-500">Your Profile</p>
                </div>
              </button>

              {/* Kids Profile */}
              <button
                type="button"
                onClick={() => completeEntry('/kids')}
                className="group flex flex-col items-center gap-3 focus:outline-none"
              >
                <div className="snowy-card flex h-36 w-36 sm:h-44 sm:w-44 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-sky-300/35 bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 shadow-2xl transition-all duration-300 group-hover:-translate-y-1.5 group-hover:border-white group-hover:shadow-[0_20px_50px_rgba(56,189,248,0.28)] group-focus-visible:border-white">
                  <svg viewBox="0 0 64 64" className="h-14 w-14 sm:h-16 sm:w-16 text-white drop-shadow" fill="none" aria-hidden="true">
                    <path
                      d="M32 6l4.6 9.6L47 17.2l-7.5 7.4 1.8 10.4L32 30l-9.3 5 1.8-10.4L17 17.2l10.4-1.6L32 6z"
                      fill="#FDE047"
                    />
                    <path
                      d="M19 42c3.2 4.8 8 7.5 13 7.5s9.8-2.7 13-7.5"
                      stroke="currentColor"
                      strokeWidth="4.2"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="mt-1 rounded-full bg-white/20 px-3 py-0.5 text-xs font-black uppercase tracking-[0.22em] text-white backdrop-blur-sm">
                    KIDS
                  </span>
                </div>
                <div className="text-center">
                  <p className="text-base sm:text-lg font-bold text-zinc-200 transition group-hover:text-white">
                    Kids
                  </p>
                  <p className="text-xs text-zinc-500">Family-safe zone</p>
                </div>
              </button>
            </>
          ) : (
            <>
              {/* Guest Profile */}
              <button
                type="button"
                onClick={() => completeEntry()}
                className="group flex flex-col items-center gap-3 focus:outline-none"
              >
                <div className="snowy-card flex h-36 w-36 sm:h-44 sm:w-44 items-center justify-center overflow-hidden rounded-2xl border-2 border-white/20 bg-gradient-to-br from-slate-700 via-zinc-800 to-zinc-950 shadow-2xl transition-all duration-300 group-hover:-translate-y-1.5 group-hover:border-white group-hover:shadow-[0_20px_50px_rgba(255,255,255,0.12)] group-focus-visible:border-white">
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-16 w-16 sm:h-20 sm:w-20 text-zinc-200 transition-transform duration-300 group-hover:scale-105" aria-hidden="true">
                    <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.418 0-8 2.462-8 5.5 0 .828.672 1.5 1.5 1.5h13c.828 0 1.5-.672 1.5-1.5 0-3.038-3.582-5.5-8-5.5Z" />
                  </svg>
                </div>
                <div className="text-center">
                  <p className="text-base sm:text-lg font-bold text-zinc-200 transition group-hover:text-white">
                    Guest
                  </p>
                  <p className="text-xs text-zinc-500">Browse as guest</p>
                </div>
              </button>

              {/* Log In Action Card */}
              <button
                type="button"
                onClick={handleGoToLogin}
                className="group flex flex-col items-center gap-3 focus:outline-none"
              >
                <div className="snowy-card flex h-36 w-36 sm:h-44 sm:w-44 items-center justify-center overflow-hidden rounded-2xl border-2 border-red-500/35 bg-gradient-to-br from-[#2a090e] via-zinc-900 to-black shadow-2xl transition-all duration-300 group-hover:-translate-y-1.5 group-hover:border-[#e50914] group-hover:shadow-[0_20px_50px_rgba(229,9,20,0.25)] group-focus-visible:border-[#e50914]">
                  <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-transform duration-300 group-hover:scale-105 group-hover:bg-[#e50914]">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-8 w-8 sm:h-9 sm:w-9" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
                    </svg>
                  </div>
                </div>
                <div className="text-center">
                  <p className="text-base sm:text-lg font-bold text-zinc-200 transition group-hover:text-white">
                    Log In
                  </p>
                  <p className="text-xs text-zinc-500">Sign in to account</p>
                </div>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
