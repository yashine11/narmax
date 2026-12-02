import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Logo from './Logo.jsx';

const FALLBACK_GENRES = [
  { id: 28, tvGenreId: 10759, name: 'Action', icon: '⚡' },
  { id: 12, tvGenreId: 10759, name: 'Adventure', icon: '🧭' },
  { id: 35, tvGenreId: 35, name: 'Comedy', icon: '😂' },
  { id: 18, tvGenreId: 18, name: 'Drama', icon: '🎭' },
  { id: 878, tvGenreId: 10765, name: 'Sci-Fi', icon: '🚀' },
  { id: 14, tvGenreId: 10765, name: 'Fantasy', icon: '✨' },
  { id: 53, tvGenreId: 80, name: 'Thriller', icon: '🔥' },
  { id: 27, tvGenreId: 9648, name: 'Horror', icon: '👻' },
  { id: 80, tvGenreId: 80, name: 'Crime', icon: '🕵️' },
  { id: 10749, tvGenreId: 18, name: 'Romance', icon: '💖' },
  { id: 16, tvGenreId: 16, name: 'Animation', icon: '🎨' },
  { id: 9648, tvGenreId: 9648, name: 'Mystery', icon: '🧩' },
  { id: 10751, tvGenreId: 10751, name: 'Family', icon: '🏠' },
  { id: 99, tvGenreId: 99, name: 'Documentary', icon: '🎬' },
];

const BYPASS_PREFIXES = ['/login', '/register', '/auth/callback', '/watch', '/anime/watch', '/manga/read', '/kids'];
const REQUIRED_COUNT = 4;

function isProfileGateDone() {
  try {
    return window.sessionStorage.getItem('narmax:profile_entered') === 'true';
  } catch {
    return true;
  }
}

function toggleFixedSelection(prev, id, limit, label) {
  if (prev.includes(id)) {
    return prev.filter((item) => item !== id);
  }
  if (prev.length >= limit) {
    toast(`You already selected ${limit} ${label}. Unselect one to swap.`);
    return prev;
  }
  return [...prev, id];
}

function MediaSelectionGrid({ items, selectedIds, onToggle, loading }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div key={idx} className="aspect-[2/3] skeleton rounded-xl" />
        ))}
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-10 text-center text-sm text-zinc-400">
        No titles found. Try going back to adjust your categories.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 gap-3">
      {items.map((item) => {
        const selected = selectedIds.includes(item.id);
        const year = String(item.release_date || '').slice(0, 4);
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onToggle(item.id)}
            className={`group relative overflow-hidden rounded-xl border text-left transition-all duration-200 focus:outline-none ${
              selected
                ? 'border-white ring-2 ring-white/80 scale-[0.98]'
                : 'border-white/10 bg-zinc-900 hover:border-white/40'
            }`}
          >
            <div className="aspect-[2/3] w-full bg-zinc-900 overflow-hidden">
              {item.poster_path ? (
                <img
                  src={item.poster_path}
                  alt={item.title}
                  className={`h-full w-full object-cover transition duration-300 ${
                    selected ? 'brightness-75 scale-105' : 'group-hover:scale-105'
                  }`}
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs font-semibold text-zinc-400">
                  {item.title}
                </div>
              )}
            </div>

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/25 to-transparent" />

            {/* Selection badge */}
            <span
              className={`absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full border text-xs font-black transition ${
                selected
                  ? 'border-white bg-white text-black shadow-lg'
                  : 'border-white/40 bg-black/60 text-transparent group-hover:border-white/80'
              }`}
            >
              ✓
            </span>

            <div className="absolute bottom-0 left-0 right-0 p-2.5">
              <p className="line-clamp-2 text-xs font-bold text-white leading-snug">{item.title}</p>
              <div className="mt-0.5 flex items-center gap-2 text-[10px] text-zinc-300">
                {year && <span>{year}</span>}
                {item.vote_average ? <span className="text-amber-300">★ {Number(item.vote_average).toFixed(1)}</span> : null}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export default function TasteOnboardingModal() {
  const { user, loading: authLoading, setUser } = useAuth();
  const { pathname } = useLocation();

  const [profileEntered, setProfileEntered] = useState(isProfileGateDone);
  const [step, setStep] = useState(1); // 1: Categories (4), 2: Movies (4), 3: TV Shows (4)
  const [genres, setGenres] = useState(FALLBACK_GENRES);
  const [selectedGenres, setSelectedGenres] = useState([]);
  const [movieOptions, setMovieOptions] = useState([]);
  const [selectedMovies, setSelectedMovies] = useState([]);
  const [tvOptions, setTvOptions] = useState([]);
  const [selectedTv, setSelectedTv] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [saving, setSaving] = useState(false);

  const isBypassedRoute = BYPASS_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const shouldOpen = Boolean(
    !authLoading &&
      user &&
      !user.onboarding_completed &&
      profileEntered &&
      !isBypassedRoute
  );

  // Sync with IntroProfileGate completion so onboarding pops up right after choosing a profile
  useEffect(() => {
    const syncEntered = () => setProfileEntered(isProfileGateDone());
    window.addEventListener('narmax:profile-entered', syncEntered);
    return () => window.removeEventListener('narmax:profile-entered', syncEntered);
  }, []);

  // Load genre table options once modal is ready
  useEffect(() => {
    if (!shouldOpen) return undefined;
    api
      .get('/api/user/onboarding/options', { params: { step: 'genres' } })
      .then((res) => {
        if (Array.isArray(res.data?.genres) && res.data.genres.length > 0) {
          setGenres(res.data.genres);
        }
      })
      .catch(() => {});
    return undefined;
  }, [shouldOpen]);

  // Fetch Step 2 Movies or Step 3 TV Shows when advancing
  useEffect(() => {
    if (!shouldOpen || (step !== 2 && step !== 3)) return undefined;
    const genreParam = selectedGenres.join(',');
    let cancelled = false;
    setLoadingOptions(true);

    api
      .get('/api/user/onboarding/options', {
        params: {
          step: step === 2 ? 'movies' : 'tv',
          genres: genreParam,
        },
      })
      .then((res) => {
        if (cancelled) return;
        const items = res.data?.items || [];
        if (step === 2) setMovieOptions(items);
        else setTvOptions(items);
      })
      .catch(() => {
        if (!cancelled) toast.error('Could not load suggestions. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoadingOptions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [shouldOpen, step, selectedGenres]);

  if (!shouldOpen) return null;

  const currentSelection =
    step === 1 ? selectedGenres : step === 2 ? selectedMovies : selectedTv;
  const canProceed = currentSelection.length === REQUIRED_COUNT;

  const handleNext = async () => {
    if (!canProceed) {
      toast.error(`Please select ${REQUIRED_COUNT} items to continue`);
      return;
    }
    if (step < 3) {
      setStep((s) => s + 1);
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.post('/api/user/onboarding', {
        genres: selectedGenres,
        movieIds: selectedMovies,
        tvIds: selectedTv,
      });
      if (data?.user) {
        setUser(data.user);
      } else {
        setUser((prev) => (prev ? { ...prev, onboarding_completed: true } : prev));
      }
      try {
        window.sessionStorage.removeItem('narmax:cache:home');
      } catch {
        // Ignore
      }
      window.dispatchEvent(new Event('narmax:taste-updated'));
      toast.success('Personalized suggestions ready!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save your preferences');
    } finally {
      setSaving(false);
    }
  };

  const stepMeta =
    step === 1
      ? { title: 'Choose 4 categories you love', subtitle: 'Pick 4 genres to shape your movies & shows feed.' }
      : step === 2
        ? { title: 'Pick 4 movies you like', subtitle: 'We picked popular titles from your categories.' }
        : { title: 'Pick 4 TV shows you like', subtitle: 'Almost done — choose 4 series to tailor your recommendations.' };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Personalize your NARMAX feed"
      className="fixed inset-0 z-[115] flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-md"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#090b12] shadow-2xl">
        {/* Header */}
        <div className="border-b border-white/10 px-5 py-4 sm:px-7">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Logo className="h-7 w-7 rounded-lg" />
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-400">
                Step {step} of 3
              </span>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                canProceed
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'bg-white/10 text-zinc-200 border border-white/15'
              }`}
            >
              {currentSelection.length} / {REQUIRED_COUNT} selected
            </span>
          </div>

          <h2 className="mt-3 text-xl font-black text-white sm:text-2xl">{stepMeta.title}</h2>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">{stepMeta.subtitle}</p>

          {/* 3-step progress bar */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`h-1.5 rounded-full transition-colors ${
                  idx <= step ? 'bg-white' : 'bg-white/15'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {step === 1 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {genres.map((genre) => {
                const selected = selectedGenres.includes(genre.id);
                return (
                  <button
                    key={genre.id}
                    type="button"
                    onClick={() =>
                      setSelectedGenres((prev) =>
                        toggleFixedSelection(prev, genre.id, REQUIRED_COUNT, 'categories')
                      )
                    }
                    className={`flex items-center justify-between rounded-xl border px-4 py-3.5 text-left transition-all focus:outline-none ${
                      selected
                        ? 'border-white bg-white text-black shadow-lg'
                        : 'border-white/12 bg-white/[0.04] text-zinc-200 hover:border-white/35 hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="text-base" aria-hidden="true">{genre.icon}</span>
                      <span className="text-sm font-bold">{genre.name}</span>
                    </span>
                    <span className={`text-xs font-black ${selected ? 'text-black' : 'text-zinc-500'}`}>
                      {selected ? '✓' : '+'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {step === 2 && (
            <MediaSelectionGrid
              items={movieOptions}
              selectedIds={selectedMovies}
              loading={loadingOptions}
              onToggle={(id) =>
                setSelectedMovies((prev) =>
                  toggleFixedSelection(prev, id, REQUIRED_COUNT, 'movies')
                )
              }
            />
          )}

          {step === 3 && (
            <MediaSelectionGrid
              items={tvOptions}
              selectedIds={selectedTv}
              loading={loadingOptions}
              onToggle={(id) =>
                setSelectedTv((prev) =>
                  toggleFixedSelection(prev, id, REQUIRED_COUNT, 'TV shows')
                )
              }
            />
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-black/40 px-5 py-4 sm:px-7">
          {step > 1 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => setStep((s) => s - 1)}
              className="rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-zinc-200 transition hover:bg-white/10 disabled:opacity-50"
            >
              ← Back
            </button>
          ) : (
            <span className="text-xs text-zinc-500">Pick {REQUIRED_COUNT} to unlock Next</span>
          )}

          <button
            type="button"
            disabled={!canProceed || saving}
            onClick={handleNext}
            className="rounded-full bg-white px-6 py-2.5 text-sm font-black text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? 'Saving...' : step === 3 ? 'Finish & Personalize ✓' : 'Next →'}
          </button>
        </div>
      </div>
    </div>
  );
}
