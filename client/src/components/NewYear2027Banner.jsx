import { useEffect, useState } from 'react';

// Countdown target: January 1, 2027 00:00:00 local time
const NEW_YEAR_2027_MS = new Date(2027, 0, 1, 0, 0, 0).getTime();
// Auto-disable ("take off") date: 01/02/2027 (M/D/Y = January 2, 2027 00:00:00 local time)
const TAKE_OFF_AT_MS = new Date(2027, 0, 2, 0, 0, 0).getTime();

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

function pad2(num) {
  return String(num).padStart(2, '0');
}

export default function NewYear2027Banner() {
  const [timeState, setTimeState] = useState(() => computeState(Date.now()));

  useEffect(() => {
    if (!timeState.active) return undefined;
    const timer = setInterval(() => {
      setTimeState(computeState(Date.now()));
    }, 1000);
    return () => clearInterval(timer);
  }, [timeState.active]);

  // Automatically disappears on 01/02/2027 (M/D/Y)
  if (!timeState.active) return null;

  const units = [
    { label: 'Days', value: pad2(timeState.days) },
    { label: 'Hours', value: pad2(timeState.hours) },
    { label: 'Min', value: pad2(timeState.minutes) },
    { label: 'Sec', value: pad2(timeState.seconds) },
  ];

  return (
    <section
      aria-label="New Year 2027 Countdown"
      className="mx-auto max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] px-4 pb-4 sm:px-10 md:px-16 tv:px-24"
    >
      <div className="relative overflow-hidden rounded-2xl border border-amber-200/20 bg-gradient-to-r from-[#11100c] via-[#17140e] to-[#0d0d0f] px-5 py-5 shadow-xl sm:px-8 sm:py-6">
        {/* Clean subtle corner hairlines */}
        <div className="pointer-events-none absolute left-0 top-0 h-8 w-8 border-l-2 border-t-2 border-amber-300/35 rounded-tl-2xl" />
        <div className="pointer-events-none absolute right-0 bottom-0 h-8 w-8 border-r-2 border-b-2 border-amber-300/35 rounded-br-2xl" />

        <div className="relative flex flex-col items-start justify-between gap-5 lg:flex-row lg:items-center">
          {/* Left Typography */}
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border border-amber-200/25 bg-amber-200/[0.06] text-amber-200">
              <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-amber-300/80">JAN</span>
              <span className="text-xl font-black leading-none text-amber-100">01</span>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-300" />
                <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-amber-200/85">
                  {timeState.isNewYearDay ? 'Welcome 2027' : 'Countdown to 2027'}
                </p>
              </div>
              <h2 className="mt-1 text-xl font-black tracking-tight text-white sm:text-2xl 3xl:text-3xl">
                {timeState.isNewYearDay ? (
                  <>
                    Happy New Year <span className="text-amber-200">2027</span>
                  </>
                ) : (
                  <>
                    Ringing in <span className="text-amber-200">2027</span> on NARMAX
                  </>
                )}
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-zinc-400">
                {timeState.isNewYearDay
                  ? 'Wishing you a year of unforgettable cinema, series, and anime.'
                  : 'Celebrating the final countdown to the new year together.'}
              </p>
            </div>
          </div>

          {/* Right Segmented Countdown */}
          {!timeState.isNewYearDay ? (
            <div className="grid w-full grid-cols-4 gap-2 sm:w-auto sm:gap-3">
              {units.map((u) => (
                <div
                  key={u.label}
                  className="flex min-w-[66px] sm:min-w-[82px] flex-col items-center justify-center rounded-xl border border-amber-200/15 bg-black/55 px-3 py-2.5 sm:px-4 sm:py-3"
                >
                  <span className="text-2xl sm:text-3xl font-black tabular-nums tracking-tight text-amber-100 leading-none">
                    {u.value}
                  </span>
                  <span className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                    {u.label}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/30 bg-amber-200/10 px-5 py-2.5 text-sm font-black tracking-wide text-amber-100">
              <span>2027</span>
              <span className="text-amber-300">•</span>
              <span>Now Streaming</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
