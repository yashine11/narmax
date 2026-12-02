import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function AnimePlayer({
  streams = [],
  title = '',
  episodeNumber = 1,
  episodeTitle = '',
  poster = '',
  rating = null,
  year = null,
  durationMinutes = null,
  provider = 'auto',
  providerLabel = '',
  providers = [],
  onSelectProvider,
  language = 'sub',
  onSelectLanguage,
  loadingStream = false,
  streamError = '',
  onRetryStream,
  hasPrev = false,
  hasNext = false,
  onPrevEpisode,
  onNextEpisode,
  initialTime = 0,
  onProgress,
  theaterMode = false,
  onToggleTheater,
  guestLocked = false,
  externalSync = null,
  onPlaybackSync,
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const hideTimerRef = useRef(null);
  const seekAppliedRef = useRef(false);
  const suppressSyncRef = useRef(false);
  const lastTimeSyncRef = useRef(0);

  const [streamIndex, setStreamIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('narmax:anime-volume'));
      return Number.isFinite(saved) ? Math.max(0, Math.min(1, saved)) : 1;
    } catch {
      return 1;
    }
  });
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [autoNext, setAutoNext] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [openMenu, setOpenMenu] = useState(null); // 'quality' | 'captions' | 'servers' | 'settings' | null
  const [hoverSeek, setHoverSeek] = useState(null); // { percent, time }
  const [skipFeedback, setSkipFeedback] = useState(null); // '-10s' | '+10s'
  const [nextCountdown, setNextCountdown] = useState(null);

  // HLS levels vs stream-level qualities
  const [hlsLevels, setHlsLevels] = useState([]);
  const [selectedHlsLevel, setSelectedHlsLevel] = useState(-1); // -1 = Auto
  const [activeSubtitleIdx, setActiveSubtitleIdx] = useState(0); // -1 = Off, >=0 = track index

  const activeStream = streams[streamIndex] || streams[0] || null;
  const subtitles = useMemo(() => activeStream?.subtitles || [], [activeStream]);

  // Reset stream index when stream list changes
  useEffect(() => {
    setStreamIndex(0);
    setHlsLevels([]);
    setSelectedHlsLevel(-1);
    setNextCountdown(null);
    seekAppliedRef.current = false;
  }, [streams]);

  // Default subtitle track selection (prefer English if available)
  useEffect(() => {
    if (!subtitles.length) {
      setActiveSubtitleIdx(-1);
      return;
    }
    const enIdx = subtitles.findIndex((s) =>
      /en|english/i.test(`${s.language || ''} ${s.label || ''}`)
    );
    setActiveSubtitleIdx(enIdx >= 0 ? enIdx : 0);
  }, [subtitles]);

  // Reveal controls and auto-hide after inactivity
  const bumpControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setControlsVisible(false);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  // Attach HLS or native source
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (!activeStream?.sourceUrl) {
      video.removeAttribute('src');
      video.load();
      return undefined;
    }

    setBuffering(true);
    setCurrentTime(0);
    setDuration(0);
    setBufferedEnd(0);
    seekAppliedRef.current = false;

    const url = activeStream.sourceUrl;
    const isHlsSource = activeStream.isHLS || /\.m3u8(\?|$)/i.test(url);

    if (isHlsSource && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 60,
      });
      hlsRef.current = hls;
      hls.loadSource(url);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        const levels = (data?.levels || []).map((lvl, idx) => ({
          index: idx,
          height: lvl.height,
          bitrate: lvl.bitrate,
          label: lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`,
        }));
        setHlsLevels(levels);
        setSelectedHlsLevel(-1);
        video.play().catch(() => {});
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data?.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          hls.startLoad();
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
        } else {
          hls.destroy();
          setBuffering(false);
        }
      });

      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    }

    // Native HLS (Safari / Smart TVs) or direct MP4
    video.src = url;
    video.load();
    video.play().catch(() => {});

    return () => {
      video.pause();
      video.removeAttribute('src');
    };
  }, [activeStream?.sourceUrl, activeStream?.isHLS]);

  // Sync volume, mute, playbackRate
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = muted ? 0 : volume;
    video.muted = muted;
  }, [volume, muted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = playbackRate;
  }, [playbackRate]);

  // Apply external Watch Together sync state for guests
  useEffect(() => {
    if (!externalSync?.enabled) return;
    const video = videoRef.current;
    if (!video) return;

    suppressSyncRef.current = true;
    const targetTime = Number(externalSync.playbackTime);
    if (Number.isFinite(targetTime) && targetTime >= 0 && Math.abs((video.currentTime || 0) - targetTime) > 2.8) {
      try {
        video.currentTime = targetTime;
      } catch {}
    }

    if (externalSync.isPlaying && video.paused) {
      video.play().catch(() => {});
    } else if (!externalSync.isPlaying && !video.paused) {
      video.pause();
    }

    const timer = window.setTimeout(() => {
      suppressSyncRef.current = false;
    }, 350);
    return () => window.clearTimeout(timer);
  }, [externalSync?.enabled, externalSync?.isPlaying, externalSync?.playbackTime, externalSync?.updatedAt]);

  // Sync TextTrack visibility with activeSubtitleIdx
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !video.textTracks) return;
    for (let i = 0; i < video.textTracks.length; i++) {
      video.textTracks[i].mode = i === activeSubtitleIdx ? 'showing' : 'disabled';
    }
  }, [activeSubtitleIdx, subtitles, activeStream?.sourceUrl]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      const fsEl =
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement;
      setIsFullscreen(Boolean(fsEl));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  // Auto-next countdown timer
  useEffect(() => {
    if (nextCountdown === null) return undefined;
    if (nextCountdown <= 0) {
      setNextCountdown(null);
      onNextEpisode?.();
      return undefined;
    }
    const timer = setTimeout(() => setNextCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [nextCountdown, onNextEpisode]);

  const togglePlay = useCallback(() => {
    if (guestLocked) return;
    const video = videoRef.current;
    if (!video) return;
    bumpControls();
    if (video.paused || video.ended) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [bumpControls, guestLocked]);

  const seekBy = useCallback(
    (delta) => {
      if (guestLocked) return;
      const video = videoRef.current;
      if (!video || !Number.isFinite(video.duration)) return;
      bumpControls();
      const target = Math.max(0, Math.min(video.duration, video.currentTime + delta));
      video.currentTime = target;
      setCurrentTime(target);
      setSkipFeedback(delta < 0 ? '-10s' : '+10s');
      setTimeout(() => setSkipFeedback(null), 650);
    },
    [bumpControls]
  );

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    const video = videoRef.current;
    if (!el) return;
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    } else if (video?.webkitEnterFullscreen) {
      video.webkitEnterFullscreen();
    }
  }, []);

  // Keyboard / TV Remote shortcuts while player is focused or active
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (loadingStream || !activeStream) return;

      switch (e.key) {
        case ' ':
        case 'k':
        case 'K':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
        case 'j':
        case 'J':
          e.preventDefault();
          seekBy(-10);
          break;
        case 'ArrowRight':
        case 'l':
        case 'L':
          e.preventDefault();
          seekBy(10);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setMuted(false);
          setVolume((v) => {
            const next = Math.min(1, Number((v + 0.1).toFixed(2)));
            try { localStorage.setItem('narmax:anime-volume', String(next)); } catch {}
            return next;
          });
          bumpControls();
          break;
        case 'ArrowDown':
          e.preventDefault();
          setVolume((v) => {
            const next = Math.max(0, Number((v - 0.1).toFixed(2)));
            try { localStorage.setItem('narmax:anime-volume', String(next)); } catch {}
            return next;
          });
          bumpControls();
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          setMuted((m) => !m);
          bumpControls();
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'c':
        case 'C':
          if (subtitles.length > 0) {
            e.preventDefault();
            setActiveSubtitleIdx((prev) => (prev + 1 >= subtitles.length ? -1 : prev + 1));
            bumpControls();
          }
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeStream, bumpControls, loadingStream, seekBy, subtitles.length, toggleFullscreen, togglePlay]);

  const handleSeekBarClick = (e) => {
    if (guestLocked) return;
    const video = videoRef.current;
    if (!video || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const target = ratio * duration;
    video.currentTime = target;
    setCurrentTime(target);
  };

  const handleSeekBarHover = (e) => {
    if (!duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverSeek({ percent: ratio * 100, time: ratio * duration });
  };

  const selectHlsQuality = (levelIndex) => {
    setSelectedHlsLevel(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
    setOpenMenu(null);
  };

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPercent = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;
  const showHud = controlsVisible || !playing || Boolean(openMenu) || loadingStream || Boolean(streamError);

  return (
    <div
      ref={containerRef}
      onMouseMove={bumpControls}
      onMouseLeave={() => playing && !openMenu && setControlsVisible(false)}
      onTouchStart={bumpControls}
      className="group/player relative aspect-video w-full overflow-hidden rounded-[1.4rem] border border-white/10 bg-black shadow-2xl select-none"
    >
      {/* HTML5 Video Element */}
      <video
        ref={videoRef}
        poster={poster || undefined}
        playsInline
        crossOrigin="anonymous"
        onClick={() => {
          if (openMenu) {
            setOpenMenu(null);
            return;
          }
          togglePlay();
        }}
        onDoubleClick={toggleFullscreen}
        onPlay={(e) => {
          setPlaying(true);
          setBuffering(false);
          bumpControls();
          if (!suppressSyncRef.current) {
            onPlaybackSync?.(true, e.currentTarget.currentTime || 0);
          }
        }}
        onPause={(e) => {
          setPlaying(false);
          setControlsVisible(true);
          if (!suppressSyncRef.current) {
            onPlaybackSync?.(false, e.currentTarget.currentTime || 0);
          }
        }}
        onSeeked={(e) => {
          if (!suppressSyncRef.current) {
            onPlaybackSync?.(!e.currentTarget.paused, e.currentTarget.currentTime || 0);
          }
        }}
        onWaiting={() => setBuffering(true)}
        onCanPlay={() => setBuffering(false)}
        onLoadedMetadata={(e) => {
          const vid = e.currentTarget;
          setDuration(vid.duration || 0);
          if (!seekAppliedRef.current && initialTime > 5 && vid.duration > initialTime + 10) {
            vid.currentTime = initialTime;
            seekAppliedRef.current = true;
          }
        }}
        onTimeUpdate={(e) => {
          const vid = e.currentTarget;
          const ct = vid.currentTime || 0;
          const dur = vid.duration || 0;
          setCurrentTime(ct);
          if (dur && dur !== duration) setDuration(dur);
          if (vid.buffered && vid.buffered.length > 0) {
            setBufferedEnd(vid.buffered.end(vid.buffered.length - 1));
          }
          onProgress?.(ct, dur);
          const nowMs = Date.now();
          if (!suppressSyncRef.current && !guestLocked && nowMs - lastTimeSyncRef.current >= 3000) {
            lastTimeSyncRef.current = nowMs;
            onPlaybackSync?.(!vid.paused, ct);
          }
        }}
        onEnded={() => {
          setPlaying(false);
          setControlsVisible(true);
          if (autoNext && hasNext) {
            setNextCountdown(5);
          }
        }}
        className="h-full w-full bg-black object-contain"
      >
        {subtitles.map((track, idx) => (
          <track
            key={`${track.url}-${idx}`}
            kind="subtitles"
            src={track.url}
            srcLang={track.language || 'en'}
            label={track.label || track.language || `Subtitle ${idx + 1}`}
            default={idx === activeSubtitleIdx}
          />
        ))}
      </video>

      {/* Top Gradient & Episode Header */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 bg-gradient-to-b from-black/85 via-black/40 to-transparent px-4 py-3.5 transition-opacity duration-300 sm:px-6 ${
          showHud ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-narmax-cyan/20 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-narmax-cyan border border-narmax-cyan/30">
              EP {episodeNumber}
            </span>
            <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-200">
              {providerLabel || provider} · {language.toUpperCase()}
            </span>
          </div>
          <p className="mt-1 truncate text-xs font-bold text-white sm:text-sm">
            {title}
            {episodeTitle ? ` — ${episodeTitle}` : ''}
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {onSelectLanguage && (
            <div className="flex rounded-full border border-white/15 bg-black/70 p-0.5 backdrop-blur-md">
              {['sub', 'dub'].map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onSelectLanguage(lang)}
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase transition ${
                    language === lang ? 'bg-narmax-cyan text-black' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          )}

          {onToggleTheater && !isFullscreen && (
            <button
              type="button"
              onClick={onToggleTheater}
              title={theaterMode ? 'Default View' : 'Theater Mode'}
              className={`hidden sm:flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition ${
                theaterMode
                  ? 'border-narmax-cyan bg-narmax-cyan/20 text-narmax-cyan'
                  : 'border-white/15 bg-black/70 text-zinc-200 hover:border-white/30 hover:text-white'
              }`}
            >
              Theater
            </button>
          )}
        </div>
      </div>

      {/* Center Status Overlays (Loading / Buffering / Error / Big Play / Skip Feedback) */}
      {loadingStream && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="h-12 w-12 animate-spin rounded-full border-3 border-white/15 border-t-narmax-cyan" />
          <p className="mt-3 text-sm font-bold text-white">Resolving anime stream...</p>
          <p className="mt-1 text-xs text-zinc-400">Connecting via {providerLabel || provider} ({language.toUpperCase()})</p>
        </div>
      )}

      {!loadingStream && streamError && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/90 px-6 text-center">
          <p className="text-xs font-black uppercase tracking-[0.22em] text-narmax-red">Stream Unavailable</p>
          <h3 className="mt-2 text-lg font-bold text-white sm:text-xl">{streamError}</h3>
          <p className="mt-1 max-w-md text-xs text-zinc-400">
            Try switching to another anime provider or switching between SUB and DUB.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {providers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProvider?.(p.id)}
                className={`rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                  provider === p.id
                    ? 'border-narmax-red bg-narmax-red/20 text-white'
                    : 'border-white/15 bg-white/5 text-zinc-200 hover:border-narmax-cyan hover:text-narmax-cyan'
                }`}
              >
                {p.label}
              </button>
            ))}
            {onRetryStream && (
              <button
                type="button"
                onClick={onRetryStream}
                className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-black transition hover:bg-zinc-200"
              >
                Retry
              </button>
            )}
          </div>
        </div>
      )}

      {!loadingStream && !streamError && buffering && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-3 border-white/20 border-t-white" />
        </div>
      )}

      {!loadingStream && !streamError && !playing && !buffering && !guestLocked && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Play video"
          className="absolute left-1/2 top-1/2 z-20 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/70 text-white shadow-2xl backdrop-blur-md transition hover:scale-110 hover:border-narmax-cyan hover:bg-black/90 sm:h-20 sm:w-20"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="ml-1 h-8 w-8 sm:h-9 sm:w-9">
            <path d="M8 5v14l11-7z" />
          </svg>
        </button>
      )}

      {guestLocked && (
        <div className="pointer-events-none absolute top-3 right-3 z-25 rounded-full border border-narmax-cyan/40 bg-black/75 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-narmax-cyan backdrop-blur-md">
          {playing ? 'Host controls playback' : 'Paused by Host'}
        </div>
      )}

      {guestLocked && !playing && !loadingStream && !streamError && !buffering && (
        <div className="pointer-events-none absolute inset-0 z-15 flex flex-col items-center justify-center bg-black/55 backdrop-blur-[2px]">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-black/80 text-white">
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
              <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
            </svg>
          </div>
          <p className="mt-2.5 text-sm font-black text-white">Paused by Host</p>
        </div>
      )}

      {skipFeedback && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-25 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/80 px-5 py-2 text-sm font-black text-white shadow-xl backdrop-blur-md">
          {skipFeedback}
        </div>
      )}

      {/* Auto-Next Countdown Card */}
      {nextCountdown !== null && hasNext && (
        <div className="absolute bottom-24 right-4 z-30 rounded-2xl border border-white/20 bg-zinc-950/95 p-4 shadow-2xl backdrop-blur-xl sm:right-6">
          <p className="text-[11px] font-bold uppercase tracking-wider text-narmax-cyan">
            Up Next in {nextCountdown}s
          </p>
          <p className="mt-1 text-sm font-bold text-white">Episode {Number(episodeNumber) + 1}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setNextCountdown(null);
                onNextEpisode?.();
              }}
              className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-black hover:bg-zinc-200"
            >
              Play Now
            </button>
            <button
              type="button"
              onClick={() => setNextCountdown(null)}
              className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Bottom Sleek Control Bar (Matching Screenshot Design) */}
      <div
        className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 pt-10 pb-3 transition-opacity duration-300 sm:px-5 sm:pb-4 ${
          showHud ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {/* Metadata Strip above Progress Bar (★ rating • year • runtime) */}
        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-zinc-200">
          <div className="flex items-center gap-2">
            {rating && (
              <span className="flex items-center gap-1 text-white font-bold">
                <span className="text-amber-400">★</span> {rating}
              </span>
            )}
            {year && <span className="text-zinc-300">• {year}</span>}
            {durationMinutes && <span className="text-zinc-300">• {durationMinutes} min</span>}
          </div>

          {!guestLocked && (
            <div className="flex items-center gap-2">
              {hasPrev && (
                <button
                  type="button"
                  onClick={onPrevEpisode}
                  className="rounded-full border border-white/15 bg-black/60 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-200 hover:border-white/35 hover:text-white"
                >
                  Prev EP
                </button>
              )}
              {hasNext && (
                <button
                  type="button"
                  onClick={onNextEpisode}
                  className="rounded-full border border-white/15 bg-black/60 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-200 hover:border-narmax-cyan hover:text-narmax-cyan"
                >
                  Next EP
                </button>
              )}
            </div>
          )}
        </div>

        {/* Sleek Interactive Seek Bar */}
        <div
          role="slider"
          aria-label="Seek video"
          aria-valuemin={0}
          aria-valuemax={Math.floor(duration)}
          aria-valuenow={Math.floor(currentTime)}
          tabIndex={guestLocked ? -1 : 0}
          onClick={handleSeekBarClick}
          onMouseMove={guestLocked ? undefined : handleSeekBarHover}
          onMouseLeave={() => setHoverSeek(null)}
          className={`group/seek relative mb-3 flex h-4 items-center ${guestLocked ? 'pointer-events-none' : 'cursor-pointer'}`}
        >
          {hoverSeek && (
            <div
              className="pointer-events-none -top-7 absolute -translate-x-1/2 rounded bg-zinc-900/95 px-2 py-0.5 text-[11px] font-bold text-white shadow ring-1 ring-white/15"
              style={{ left: `${hoverSeek.percent}%` }}
            >
              {formatTime(hoverSeek.time)}
            </div>
          )}
          <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/20 transition-all group-hover/seek:h-1.5">
            <div
              className="absolute inset-y-0 left-0 bg-white/30"
              style={{ width: `${bufferedPercent}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 bg-white"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div
            className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)] opacity-0 transition-opacity group-hover/seek:opacity-100"
            style={{ left: `${progressPercent}%` }}
          />
        </div>

        {/* Controls Row: Left Pill Clusters & Right Pill Capsule */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left Controls */}
          <div className="flex items-center gap-2">
            {!guestLocked && (
              <>
                {/* Play / Pause */}
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={playing ? 'Pause' : 'Play'}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900/90 text-white ring-1 ring-white/15 backdrop-blur-md transition hover:bg-zinc-800 hover:ring-white/30"
                >
                  {playing ? (
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                      <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-4 w-4">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>

                {/* -10s / +10s Pill Cluster */}
                <div className="flex items-center gap-1 rounded-full bg-zinc-900/90 px-1.5 py-1 ring-1 ring-white/15 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => seekBy(-10)}
                    title="Rewind 10s"
                    aria-label="Rewind 10 seconds"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-200 transition hover:bg-white/10 hover:text-white"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-5 w-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12.5 8.5 9.5 5.5l3-3" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.8 5.5A7.5 7.5 0 1 0 19.5 13" />
                      <text x="12" y="15.5" textAnchor="middle" fill="currentColor" stroke="none" fontSize="6.5" fontWeight="800">10</text>
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => seekBy(10)}
                    title="Forward 10s"
                    aria-label="Forward 10 seconds"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-200 transition hover:bg-white/10 hover:text-white"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-5 w-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11.5 8.5 14.5 5.5l-3-3" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14.2 5.5A7.5 7.5 0 1 1 4.5 13" />
                      <text x="12" y="15.5" textAnchor="middle" fill="currentColor" stroke="none" fontSize="6.5" fontWeight="800">10</text>
                    </svg>
                  </button>
                </div>
              </>
            )}

            {/* Volume + Expandable Slider */}
            <div className="group/vol flex items-center gap-1 rounded-full bg-zinc-900/90 px-2.5 py-1 ring-1 ring-white/15 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
                className="flex h-8 w-6 items-center justify-center text-zinc-200 hover:text-white"
              >
                {muted || volume === 0 ? (
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                    <path d="M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06A8.99 8.99 0 0 0 17.73 18l2 2L21 18.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                  </svg>
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMuted(val === 0);
                  setVolume(val);
                  try { localStorage.setItem('narmax:anime-volume', String(val)); } catch {}
                }}
                aria-label="Volume"
                className="w-0 opacity-0 transition-all duration-200 accent-white group-hover/vol:w-16 group-hover/vol:opacity-100 focus:w-16 focus:opacity-100 cursor-pointer"
              />
            </div>

            {/* Time Capsule */}
            <div className="hidden xs:flex items-center rounded-full bg-zinc-900/90 px-3.5 py-2 text-xs font-semibold tabular-nums ring-1 ring-white/15 backdrop-blur-md">
              <span className="text-white">{formatTime(currentTime)}</span>
              <span className="mx-1 text-zinc-500">/</span>
              <span className="text-zinc-400">{formatTime(duration)}</span>
            </div>
          </div>

          {/* Right Pill Capsule: HD | CC | Servers | Settings | Fullscreen */}
          <div className="relative flex items-center gap-1 rounded-full bg-zinc-900/90 px-2 py-1 ring-1 ring-white/15 backdrop-blur-md">
            {/* Quality / HD */}
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'quality' ? null : 'quality'))}
              title="Video Quality"
              aria-label="Video Quality"
              className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                openMenu === 'quality' ? 'bg-white text-black' : 'text-zinc-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="rounded border border-current px-1 py-0.2 text-[9px] font-black leading-tight">
                {selectedHlsLevel >= 0 && hlsLevels[selectedHlsLevel]
                  ? hlsLevels[selectedHlsLevel].label
                  : 'HD'}
              </span>
            </button>

            {/* Captions / CC */}
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'captions' ? null : 'captions'))}
              title="Subtitles / CC"
              aria-label="Subtitles"
              className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                openMenu === 'captions'
                  ? 'bg-white text-black'
                  : activeSubtitleIdx >= 0 && subtitles.length > 0
                    ? 'text-narmax-cyan hover:bg-white/10'
                    : 'text-zinc-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="M8 10h2m4 0h2m-8 4h5m3 0h1" strokeLinecap="round" />
              </svg>
            </button>

            {/* Servers / Providers */}
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'servers' ? null : 'servers'))}
              title="Anime Provider / Server"
              aria-label="Switch Anime Server"
              className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                openMenu === 'servers' ? 'bg-white text-black' : 'text-zinc-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
                <rect x="3" y="4" width="18" height="6" rx="1.5" />
                <rect x="3" y="14" width="18" height="6" rx="1.5" />
                <circle cx="7" cy="7" r="1" fill="currentColor" />
                <circle cx="7" cy="17" r="1" fill="currentColor" />
              </svg>
            </button>

            {/* Settings Gear */}
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'settings' ? null : 'settings'))}
              title="Player Settings"
              aria-label="Player Settings"
              className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                openMenu === 'settings' ? 'bg-white text-black' : 'text-zinc-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
              </svg>
            </button>

            {/* Fullscreen */}
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-200 transition hover:bg-white/10 hover:text-white"
            >
              {isFullscreen ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V5a1 1 0 0 1 1-1h3m8 0h3a1 1 0 0 1 1 1v3m0 8v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
                </svg>
              )}
            </button>

            {/* Popover Menus */}
            {openMenu === 'quality' && (
              <div className="absolute right-0 bottom-12 z-40 w-44 rounded-2xl border border-white/15 bg-zinc-950/95 p-2 shadow-2xl backdrop-blur-xl">
                <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">Quality</p>
                {hlsLevels.length > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => selectHlsQuality(-1)}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-semibold ${
                        selectedHlsLevel === -1 ? 'bg-narmax-cyan/20 text-narmax-cyan' : 'text-zinc-200 hover:bg-white/10'
                      }`}
                    >
                      <span>Auto</span>
                      {selectedHlsLevel === -1 && <span>✓</span>}
                    </button>
                    {hlsLevels.map((lvl) => (
                      <button
                        key={lvl.index}
                        type="button"
                        onClick={() => selectHlsQuality(lvl.index)}
                        className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-semibold ${
                          selectedHlsLevel === lvl.index ? 'bg-narmax-cyan/20 text-narmax-cyan' : 'text-zinc-200 hover:bg-white/10'
                        }`}
                      >
                        <span>{lvl.label}</span>
                        {selectedHlsLevel === lvl.index && <span>✓</span>}
                      </button>
                    ))}
                  </>
                ) : (
                  streams.map((s, idx) => (
                    <button
                      key={`${s.quality}-${idx}`}
                      type="button"
                      onClick={() => {
                        setStreamIndex(idx);
                        setOpenMenu(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-semibold ${
                        streamIndex === idx ? 'bg-narmax-cyan/20 text-narmax-cyan' : 'text-zinc-200 hover:bg-white/10'
                      }`}
                    >
                      <span>{s.quality || 'Auto'}</span>
                      {streamIndex === idx && <span>✓</span>}
                    </button>
                  ))
                )}
              </div>
            )}

            {openMenu === 'captions' && (
              <div className="absolute right-0 bottom-12 z-40 w-48 max-h-60 overflow-y-auto rounded-2xl border border-white/15 bg-zinc-950/95 p-2 shadow-2xl backdrop-blur-xl">
                <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">Subtitles</p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubtitleIdx(-1);
                    setOpenMenu(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-semibold ${
                    activeSubtitleIdx === -1 ? 'bg-narmax-cyan/20 text-narmax-cyan' : 'text-zinc-200 hover:bg-white/10'
                  }`}
                >
                  <span>Off</span>
                  {activeSubtitleIdx === -1 && <span>✓</span>}
                </button>
                {subtitles.length === 0 ? (
                  <p className="px-2.5 py-2 text-[11px] text-zinc-500">No external subtitle tracks on this server.</p>
                ) : (
                  subtitles.map((t, idx) => (
                    <button
                      key={`${t.label}-${idx}`}
                      type="button"
                      onClick={() => {
                        setActiveSubtitleIdx(idx);
                        setOpenMenu(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-semibold ${
                        activeSubtitleIdx === idx ? 'bg-narmax-cyan/20 text-narmax-cyan' : 'text-zinc-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="truncate">{t.label || t.language || `Track ${idx + 1}`}</span>
                      {activeSubtitleIdx === idx && <span>✓</span>}
                    </button>
                  ))
                )}
              </div>
            )}

            {openMenu === 'servers' && (
              <div className="absolute right-0 bottom-12 z-40 w-48 rounded-2xl border border-white/15 bg-zinc-950/95 p-2 shadow-2xl backdrop-blur-xl">
                <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">Anime Server</p>
                <button
                  type="button"
                  onClick={() => {
                    onSelectProvider?.('auto');
                    setOpenMenu(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-semibold ${
                    provider === 'auto' ? 'bg-narmax-cyan/20 text-narmax-cyan' : 'text-zinc-200 hover:bg-white/10'
                  }`}
                >
                  <span>Auto (Fastest)</span>
                  {provider === 'auto' && <span>✓</span>}
                </button>
                {providers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectProvider?.(p.id);
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-semibold ${
                      provider === p.id ? 'bg-narmax-cyan/20 text-narmax-cyan' : 'text-zinc-200 hover:bg-white/10'
                    }`}
                  >
                    <span>{p.label}</span>
                    {provider === p.id && <span>✓</span>}
                  </button>
                ))}
              </div>
            )}

            {openMenu === 'settings' && (
              <div className="absolute right-0 bottom-12 z-40 w-52 rounded-2xl border border-white/15 bg-zinc-950/95 p-3 shadow-2xl backdrop-blur-xl space-y-3">
                <div>
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">Playback Speed</p>
                  <div className="grid grid-cols-3 gap-1">
                    {[0.75, 1, 1.25, 1.5, 1.75, 2].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => setPlaybackRate(spd)}
                        className={`rounded-lg py-1 text-xs font-bold transition ${
                          playbackRate === spd ? 'bg-narmax-cyan text-black' : 'bg-white/5 text-zinc-300 hover:bg-white/15'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                {onSelectLanguage && (
                  <div>
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">Audio</p>
                    <div className="grid grid-cols-3 gap-1">
                      {['sub', 'dub', 'raw'].map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => {
                            onSelectLanguage(lang);
                            setOpenMenu(null);
                          }}
                          className={`rounded-lg py-1 text-xs font-bold uppercase transition ${
                            language === lang ? 'bg-narmax-cyan text-black' : 'bg-white/5 text-zinc-300 hover:bg-white/15'
                          }`}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <label className="flex cursor-pointer items-center justify-between pt-1 border-t border-white/10 text-xs font-semibold text-zinc-200">
                  <span>Auto-Next Episode</span>
                  <input
                    type="checkbox"
                    checked={autoNext}
                    onChange={(e) => setAutoNext(e.target.checked)}
                    className="accent-narmax-cyan"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
