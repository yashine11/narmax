import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

// Countdown target: January 1, 2027 00:00:00 local time
const NEW_YEAR_2027_MS = new Date(2027, 0, 1, 0, 0, 0).getTime();
// Auto-disable ("take off") date: 01/02/2027 (M/D/Y = January 2, 2027 00:00:00 local time)
const TAKE_OFF_AT_MS = new Date(2027, 0, 2, 0, 0, 0).getTime();

const FALLBACK_POSTERS = [
  { id: 1585, title: "It's a Wonderful Life", poster_path: 'https://image.tmdb.org/t/p/w342/bSqt9rhDZx1Q7UZ86dBPKdNomp2.jpg' },
  { id: 331482, title: 'Little Women', poster_path: 'https://image.tmdb.org/t/p/w342/yn5ihODtZ7ofn8pDYfxCmxh8AXI.jpg' },
  { id: 360920, title: 'The Grinch', poster_path: 'https://image.tmdb.org/t/p/w342/stAu0oF6dY3g5hqG5u2A0qP8y9I.jpg' },
  { id: 771, title: 'Home Alone', poster_path: 'https://image.tmdb.org/t/p/w342/onTSipZ8R3bliBdKfPtsDuHTdlL.jpg' },
  { id: 5255, title: 'The Polar Express', poster_path: 'https://image.tmdb.org/t/p/w342/eOOCzH0M6vQ0s9Y7mR8J1cN2X7B.jpg' },
];

const BULB_COLORS = [
  '#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#eab308',
  '#ec4899', '#22c55e', '#f97316', '#38bdf8', '#ef4444',
  '#eab308', '#10b981', '#60a5fa', '#f43f5e', '#22c55e',
  '#f59e0b', '#38bdf8', '#ef4444', '#10b981', '#f97316',
];

const SNOW_DOTS = [
  { left: '8%', top: '26%', size: 3, opacity: 0.55 },
  { left: '19%', top: '68%', size: 2, opacity: 0.4 },
  { left: '34%', top: '42%', size: 3, opacity: 0.5 },
  { left: '45%', top: '22%', size: 6, opacity: 0.75, flake: true },
  { left: '53%', top: '58%', size: 2.5, opacity: 0.45 },
  { left: '61%', top: '34%', size: 3, opacity: 0.5 },
  { left: '72%', top: '18%', size: 5, opacity: 0.65, flake: true },
  { left: '86%', top: '28%', size: 2.5, opacity: 0.45 },
  { left: '28%', top: '82%', size: 3, opacity: 0.45 },
];

function computeState(now) {
  if (now >= TAKE_OFF_AT_MS) {
    return { active: false, isNewYearDay: false, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  if (now >= NEW_YEAR_2027_MS) {
    return { active: true, isNewYearDay: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const diff = Math.max(0, NEW_YEAR_2027_MS - now);
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { active: true, isNewYearDay: false, days, hours, minutes, seconds };
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

export default function NewYear2027Banner({ movies = [] }) {
  const navigate = useNavigate();
  const [timeState, setTimeState] = useState(() => computeState(Date.now()));
  const [deckOffset, setDeckOffset] = useState(0);

  useEffect(() => {
    if (!timeState.active) return undefined;
    const timer = setInterval(() => {
      setTimeState(computeState(Date.now()));
    }, 1000);
    return () => clearInterval(timer);
  }, [timeState.active]);

  const deckPool = useMemo(() => {
    const valid = (movies || []).filter((m) => m?.id && m?.poster_path);
    const seen = new Set();
    const unique = [];
    for (const item of valid) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      unique.push(item);
    }
    return unique.length >= 5 ? unique : FALLBACK_POSTERS;
  }, [movies]);

  const fivePosters = useMemo(() => {
    const out = [];
    for (let i = 0; i < 5; i++) {
      out.push(deckPool[(deckOffset + i) % deckPool.length]);
    }
    return out;
  }, [deckPool, deckOffset]);

  // Automatically turns off on 01/02/2027 (M/D/Y)
  if (!timeState.active) return null;

  const handleShuffle = () => {
    if (deckPool.length > 5) {
      setDeckOffset((prev) => (prev + 3) % deckPool.length);
    } else if (fivePosters[2]?.id) {
      navigate(`/movie/${fivePosters[2].id}`);
    }
  };

  const cardTransforms = [
    '-rotate-6 translate-y-2 z-[1] scale-95',
    '-rotate-3 translate-y-1 z-[2]',
    'rotate-0 -translate-y-1 z-[4] scale-105 shadow-2xl',
    'rotate-3 translate-y-1 z-[3]',
    'rotate-6 translate-y-2 z-[2] scale-95',
  ];

  return (
    <section
      aria-label="Cozy up for 2027 Countdown"
      className="mx-auto max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] px-4 pb-4 sm:px-10 md:px-16 tv:px-24"
    >
      <div
        className="relative overflow-hidden rounded-3xl border border-emerald-900/50 shadow-2xl"
        style={{
          background: 'linear-gradient(125deg, #0b1c15 0%, #0d2118 45%, #07130e 100%)',
        }}
      >
        {/* Top Festive String Lights */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 overflow-hidden">
          <svg viewBox="0 0 1200 36" className="w-full h-8 sm:h-9" preserveAspectRatio="none" aria-hidden="true">
            <path
              d="M0,4 Q150,24 300,6 T600,6 T900,6 T1200,4"
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.5"
            />
          </svg>
          <div className="absolute inset-x-0 top-0 flex justify-between px-3 sm:px-6">
            {BULB_COLORS.map((color, idx) => (
              <div
                key={idx}
                className="flex flex-col items-center"
                style={{ transform: `translateY(${idx % 2 === 0 ? '4px' : '11px'})` }}
              >
                <span className="h-1.5 w-1 bg-zinc-700 rounded-t-sm" />
                <span
                  className="h-2.5 w-2 rounded-b-full rounded-t-sm"
                  style={{
                    backgroundColor: color,
                    opacity: 0.9,
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Subtle Snow Dots & Stars */}
        {SNOW_DOTS.map((dot, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            className="pointer-events-none absolute select-none text-white"
            style={{
              left: dot.left,
              top: dot.top,
              opacity: dot.opacity,
              fontSize: dot.flake ? '13px' : undefined,
            }}
          >
            {dot.flake ? (
              '❄'
            ) : (
              <span
                className="block rounded-full bg-white"
                style={{ width: `${dot.size}px`, height: `${dot.size}px` }}
              />
            )}
          </span>
        ))}

        {/* Moon & Rolling Winter Hills + Pine Silhouettes (Right Background) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[12%] top-10 hidden h-20 w-20 rounded-full bg-[#f8fafc] opacity-90 sm:block"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 800 180"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 right-0 h-28 w-full sm:w-3/4 opacity-85"
        >
          <path d="M0,180 Q180,95 400,140 T800,105 L800,180 Z" fill="#06120d" />
          <path d="M180,180 Q380,110 600,150 T800,130 L800,180 Z" fill="#081811" />
          {/* Little Pine Trees */}
          {[470, 560, 675, 745].map((x, i) => (
            <g key={x} transform={`translate(${x}, ${i % 2 === 0 ? 112 : 122})`}>
              <polygon points="12,0 0,24 24,24" fill="#0f3d28" />
              <polygon points="12,10 -3,36 27,36" fill="#0d3523" />
              <rect x="10" y="36" width="4" height="8" fill="#2d1e14" />
            </g>
          ))}
        </svg>

        {/* Main Content Grid */}
        <div className="relative z-10 flex flex-col items-start justify-between gap-8 px-6 pt-14 pb-8 sm:px-10 sm:pt-16 sm:pb-10 lg:flex-row lg:items-center lg:gap-10">
          {/* Left Column: Countdown Pill + Title + Actions + Collection Card */}
          <div className="max-w-lg">
            {/* Countdown Pill */}
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-amber-400/25 bg-[#1e1815]/90 px-3.5 py-1 text-xs font-bold text-amber-200">
              <span aria-hidden="true">🎄</span>
              {timeState.isNewYearDay ? (
                <span>Happy New Year 2027!</span>
              ) : (
                <span>
                  {timeState.days} {timeState.days === 1 ? 'day' : 'days'} to 2027
                  <span className="ml-2 font-mono text-[11px] text-amber-100/80">
                    {pad2(timeState.hours)}:{pad2(timeState.minutes)}:{pad2(timeState.seconds)}
                  </span>
                </span>
              )}
            </div>

            {/* Warm Serif Heading */}
            <h2
              className="mt-4 text-3xl sm:text-5xl font-black tracking-tight text-[#fff4e6]"
              style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", Times, serif' }}
            >
              {timeState.isNewYearDay ? 'Welcome to 2027.' : 'Cozy up for 2027.'}
            </h2>

            <p className="mt-2.5 text-sm text-emerald-100/75 leading-relaxed">
              {timeState.isNewYearDay
                ? 'Warm family films, classics, and new favorites to celebrate the new year.'
                : 'Warm family films, classics, and new favorites to share as we count down to 2027.'}
            </p>

            {/* Primary CTA + Shuffle Button */}
            <div className="mt-5 flex items-center gap-2.5">
              <Link
                to="/movies"
                className="inline-flex items-center gap-2 rounded-xl bg-[#d93829] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md transition hover:bg-[#e54839] active:scale-95"
              >
                <span>→</span>
                <span>Explore 2027 Picks</span>
              </Link>

              <button
                type="button"
                onClick={handleShuffle}
                title="Shuffle featured movie deck"
                aria-label="Shuffle featured movie deck"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-zinc-200 transition hover:border-white/35 hover:bg-white/15 hover:text-white active:scale-95"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
                </svg>
              </button>
            </div>

            {/* Mini Collection Strip Card */}
            <Link
              to="/search?q=holiday"
              className="mt-5 flex max-w-sm items-center justify-between gap-3 rounded-2xl border border-white/15 bg-black/30 p-2.5 backdrop-blur-md transition hover:border-white/30 hover:bg-black/45"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative flex h-11 w-14 shrink-0 items-center">
                  {fivePosters.slice(0, 3).map((m, idx) => (
                    <img
                      key={`${m.id}-mini-${idx}`}
                      src={m.poster_path}
                      alt=""
                      className="h-11 w-8 rounded-md object-cover ring-1 ring-black/60 shadow"
                      style={{
                        marginLeft: idx === 0 ? 0 : '-14px',
                        transform: `rotate(${(idx - 1) * 7}deg)`,
                      }}
                    />
                  ))}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">New Year &amp; Holiday Picks</p>
                  <p className="truncate text-[11px] text-emerald-100/65">Festive films · tap to browse</p>
                </div>
              </div>
              <span className="pr-1 text-sm text-zinc-300">→</span>
            </Link>
          </div>

          {/* Right Column: Fanned 5-Poster Movie Deck */}
          <div className="flex w-full items-center justify-center py-2 lg:w-auto lg:justify-end">
            <div className="flex items-center justify-center">
              {fivePosters.map((movie, idx) => (
                <Link
                  key={`${movie.id}-${idx}`}
                  to={`/movie/${movie.id}`}
                  title={movie.title}
                  className={`group relative block h-36 w-24 sm:h-48 sm:w-32 md:h-52 md:w-36 shrink-0 overflow-hidden rounded-xl border border-white/20 bg-zinc-900 shadow-xl transition-all duration-300 hover:z-20 hover:-translate-y-3 hover:scale-105 hover:border-white/60 ${
                    cardTransforms[idx]
                  }`}
                  style={{
                    marginLeft: idx === 0 ? 0 : '-18px',
                  }}
                >
                  <img
                    src={movie.poster_path}
                    alt={movie.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
