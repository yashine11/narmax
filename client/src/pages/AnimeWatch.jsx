import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import api from '../api/client.js';
import AnimePlayer from '../components/AnimePlayer.jsx';
import WatchPartyPanel, { WatchPartyCreateModal } from '../components/WatchPartyPanel.jsx';

export default function AnimeWatch() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const episode = Math.max(1, Number(searchParams.get('ep')) || 1);
  const language = searchParams.get('lang') || 'sub';
  const partyCode = String(searchParams.get('party') || '').trim().toUpperCase();
  const [createPartyOpen, setCreatePartyOpen] = useState(false);
  const [partyHost, setPartyHost] = useState(false);
  const [partySync, setPartySync] = useState(null);
  const [provider, setProvider] = useState('auto');
  const [theaterMode, setTheaterMode] = useState(() => {
    try {
      return localStorage.getItem('narmax:anime-theater') === 'true';
    } catch {
      return false;
    }
  });

  const [anime, setAnime] = useState(null);
  const [episodes, setEpisodes] = useState([]);
  const [streams, setStreams] = useState([]);
  const [providers, setProviders] = useState([]);
  const [activeProvider, setActiveProvider] = useState('auto');
  const [activeProviderLabel, setActiveProviderLabel] = useState('Auto');
  const [loadingStream, setLoadingStream] = useState(true);
  const [streamError, setStreamError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const lastSaveRef = useRef(0);

  // Resume position stored locally per anime + episode
  const resumeKey = `narmax:anime-resume:${id}:ep${episode}`;
  const initialTime = useMemo(() => {
    try {
      return Number(localStorage.getItem(resumeKey)) || 0;
    } catch {
      return 0;
    }
  }, [resumeKey]);

  const handleProgress = useCallback(
    (ct, dur) => {
      if (!ct || ct < 5) return;
      const now = Date.now();
      if (now - lastSaveRef.current < 5000) return;
      lastSaveRef.current = now;
      try {
        if (dur && ct / dur > 0.94) {
          localStorage.removeItem(resumeKey);
        } else {
          localStorage.setItem(resumeKey, String(Math.floor(ct)));
        }
      } catch {
        // ignore storage restrictions
      }
    },
    [resumeKey]
  );

  // Fetch anime metadata & episode list
  useEffect(() => {
    let cancelled = false;
    api
      .get(`/api/anime/info/${id}`, { timeout: 25000 })
      .then((res) => {
        if (cancelled) return;
        setAnime(res.data);
        setEpisodes(res.data.episodes || []);
        if (res.data.providers) setProviders(res.data.providers);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Resolve stream for active anime + episode + provider + language
  useEffect(() => {
    let cancelled = false;
    setLoadingStream(true);
    setStreamError('');
    setStreams([]);

    api
      .get('/api/anime/stream', {
        params: {
          id,
          episode,
          provider,
          language,
        },
        timeout: 35000,
      })
      .then((res) => {
        if (cancelled) return;
        setStreams(res.data.streams || []);
        setActiveProvider(res.data.provider || provider);
        setActiveProviderLabel(res.data.providerLabel || res.data.provider || provider);
        if (res.data.providers) setProviders(res.data.providers);
      })
      .catch((err) => {
        if (cancelled) return;
        setStreamError(err.response?.data?.message || 'Could not resolve stream for this episode.');
      })
      .finally(() => {
        if (!cancelled) setLoadingStream(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, episode, provider, language, reloadTick]);

  const goToEpisode = useCallback(
    (epNumber) => {
      if (partyCode && !partyHost) return;
      const nextParams = { ep: String(epNumber), lang: language };
      if (partyCode) nextParams.party = partyCode;
      setSearchParams(nextParams, { replace: true });
      if (partyCode && partyHost) {
        api.post(`/api/watch-party/${partyCode}/sync`, { episode: Number(epNumber), playbackTime: 0, isPlaying: true }).catch(() => {});
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [language, partyCode, partyHost, setSearchParams]
  );

  const handleLanguageChange = useCallback(
    (nextLang) => {
      const nextParams = { ep: String(episode), lang: nextLang };
      if (partyCode) nextParams.party = partyCode;
      setSearchParams(nextParams, { replace: true });
    },
    [episode, partyCode, setSearchParams]
  );

  const handlePartyRoomUpdate = useCallback(
    (room, isHostFlag) => {
      setPartyHost(Boolean(isHostFlag));
      if (!room || isHostFlag) {
        setPartySync(null);
        return;
      }
      if (room.episode && Number(room.episode) !== Number(episode)) {
        setSearchParams({ ep: String(room.episode), lang: language, party: partyCode }, { replace: true });
      }
      setPartySync({
        enabled: true,
        isPlaying: Boolean(room.is_playing),
        playbackTime: Number(room.playback_time) || 0,
        updatedAt: room.playback_updated_at || String(Date.now()),
      });
    },
    [episode, language, partyCode, setSearchParams]
  );

  const handleExitParty = useCallback(() => {
    setPartyHost(false);
    setPartySync(null);
    setSearchParams({ ep: String(episode), lang: language }, { replace: true });
  }, [episode, language, setSearchParams]);

  const handleHostPlaybackSync = useCallback(
    (isPlayingNow, timeNow) => {
      if (!partyCode || !partyHost) return;
      api
        .post(`/api/watch-party/${partyCode}/sync`, {
          episode,
          isPlaying: Boolean(isPlayingNow),
          playbackTime: Math.max(0, Math.floor(timeNow || 0)),
        })
        .catch(() => {});
    },
    [episode, partyCode, partyHost]
  );

  const toggleTheater = useCallback(() => {
    setTheaterMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('narmax:anime-theater', String(next));
      } catch {}
      return next;
    });
  }, []);

  const currentEpObj = useMemo(
    () => episodes.find((e) => Number(e.number) === Number(episode)) || null,
    [episodes, episode]
  );

  const totalEpisodes = episodes.length || anime?.episodeCount || 1;
  const hasPrev = episode > 1;
  const hasNext = episode < totalEpisodes;

  return (
    <div className="min-h-screen bg-[#06080e] text-white">
      <Helmet>
        <title>
          {anime ? `${anime.title} Ep ${episode} — NARMAX Anime Player` : 'NARMAX Anime Player'}
        </title>
      </Helmet>

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1920px] items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate(`/anime/${id}`)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition hover:border-narmax-cyan hover:bg-white/10"
              aria-label="Back to anime details"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-white sm:text-base">
                {anime?.title || 'Loading Anime...'}
              </p>
              <p className="text-[11px] text-narmax-cyan font-semibold">
                NARMAX Anime Player · Episode {episode} of {totalEpisodes}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!partyCode && (
              <button
                type="button"
                onClick={() => setCreatePartyOpen(true)}
                className="rounded-full border border-narmax-cyan/40 bg-narmax-cyan/15 px-3.5 py-1.5 text-xs font-bold text-narmax-cyan transition hover:bg-narmax-cyan/25"
              >
                Watch Together
              </button>
            )}
            <Link
              to="/anime"
              className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-bold text-zinc-200 transition hover:border-narmax-cyan hover:text-white"
            >
              Browse Anime
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1920px] px-4 py-6 sm:px-8">
        <div className={`grid gap-6 ${!theaterMode ? 'lg:grid-cols-12' : 'grid-cols-1'}`}>
          {/* Left / Main Column: Custom Anime Player + Provider Bar */}
          <div className={!theaterMode ? 'lg:col-span-8 xl:col-span-9' : 'w-full'}>
            <AnimePlayer
              streams={streams}
              title={anime?.title || ''}
              episodeNumber={episode}
              episodeTitle={currentEpObj?.title || ''}
              poster={currentEpObj?.thumbnailUrl || anime?.backdrop_path || ''}
              rating={anime?.vote_average || null}
              year={anime?.year || null}
              durationMinutes={anime?.durationMinutes || 24}
              provider={provider === 'auto' ? activeProvider : provider}
              providerLabel={activeProviderLabel}
              providers={providers}
              onSelectProvider={(pId) => setProvider(pId)}
              language={language}
              onSelectLanguage={handleLanguageChange}
              loadingStream={loadingStream}
              streamError={streamError}
              onRetryStream={() => setReloadTick((t) => t + 1)}
              hasPrev={hasPrev}
              hasNext={hasNext}
              onPrevEpisode={() => goToEpisode(episode - 1)}
              onNextEpisode={() => goToEpisode(episode + 1)}
              initialTime={initialTime}
              onProgress={handleProgress}
              theaterMode={theaterMode}
              onToggleTheater={toggleTheater}
              guestLocked={Boolean(partyCode && !partyHost)}
              externalSync={partySync}
              onPlaybackSync={handleHostPlaybackSync}
            />

            {/* Quick Provider / Audio Bar Below Player */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              {partyCode && !partyHost ? (
                <p className="text-xs font-bold text-narmax-cyan">
                  Only the Host can switch servers or episodes. Sit back, watch, and chat!
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mr-1">
                      Server:
                    </span>
                    <button
                      type="button"
                      onClick={() => setProvider('auto')}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                        provider === 'auto'
                          ? 'bg-narmax-cyan text-black'
                          : 'border border-white/15 bg-black/40 text-zinc-300 hover:text-white'
                      }`}
                    >
                      Auto
                    </button>
                    {providers.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setProvider(p.id)}
                        className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                          provider === p.id
                            ? 'bg-narmax-cyan text-black'
                            : activeProvider === p.id && provider === 'auto'
                              ? 'border border-narmax-cyan/50 bg-narmax-cyan/15 text-narmax-cyan'
                              : 'border border-white/15 bg-black/40 text-zinc-300 hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!hasPrev}
                      onClick={() => goToEpisode(episode - 1)}
                      className="rounded-full border border-white/15 bg-black/50 px-3.5 py-1.5 text-xs font-bold text-white transition hover:border-narmax-cyan disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      ← Prev
                    </button>
                    <button
                      type="button"
                      disabled={!hasNext}
                      onClick={() => goToEpisode(episode + 1)}
                      className="rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-black transition hover:bg-zinc-200 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      Next →
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right Sidebar: Watch Together + Episodes List */}
          <div className={`${theaterMode ? 'w-full' : 'lg:col-span-4 xl:col-span-3'} space-y-5`}>
            {partyCode && (
              <WatchPartyPanel
                partyCode={partyCode}
                onRoomUpdate={handlePartyRoomUpdate}
                onRoomEnded={handleExitParty}
                onLeaveParty={handleExitParty}
              />
            )}
            <div className="sticky top-20 rounded-2xl border border-white/10 bg-white/[0.02] p-4 backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-narmax-cyan" />
                  <h2 className="text-sm font-black uppercase tracking-wider text-white">
                    Episodes ({episodes.length})
                  </h2>
                </div>
                <span className="text-xs font-semibold text-zinc-400">
                  EP {episode}
                </span>
              </div>

              <div
                className={`episode-scroll mt-3 space-y-2 overflow-y-auto pr-1 ${
                  theaterMode ? 'max-h-[420px]' : 'max-h-[68vh] min-h-[340px]'
                }`}
              >
                {episodes.map((ep) => {
                  const isCurrent = Number(ep.number) === Number(episode);
                  return (
                    <button
                      key={ep.number}
                      type="button"
                      disabled={Boolean(partyCode && !partyHost)}
                      onClick={() => goToEpisode(ep.number)}
                      className={`group flex w-full items-center gap-3 rounded-xl border p-2 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        isCurrent
                          ? 'border-narmax-cyan bg-narmax-cyan/10 shadow-[0_0_15px_rgba(86,207,225,0.15)]'
                          : 'border-white/5 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
                        {ep.thumbnailUrl ? (
                          <img
                            src={ep.thumbnailUrl}
                            alt={ep.title}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-zinc-500">
                            EP {ep.number}
                          </div>
                        )}
                        {isCurrent && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/55">
                            <div className="flex h-4 items-end gap-1">
                              <span className="w-1 rounded-full bg-narmax-cyan wave-bar-1" />
                              <span className="w-1 rounded-full bg-narmax-cyan wave-bar-2" />
                              <span className="w-1 rounded-full bg-narmax-cyan wave-bar-3" />
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`text-[10px] font-extrabold uppercase ${isCurrent ? 'text-narmax-cyan' : 'text-zinc-500'}`}>
                          EP {ep.number}
                        </p>
                        <p className="mt-0.5 truncate text-xs font-semibold text-zinc-200 group-hover:text-white">
                          {ep.title}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>

      <WatchPartyCreateModal
        open={createPartyOpen}
        onClose={() => setCreatePartyOpen(false)}
        media={{
          mediaType: 'anime',
          mediaId: id,
          title: anime?.title || `Anime ${id}`,
          poster: anime?.poster_path || anime?.backdrop_path || null,
          episode,
        }}
        onCreated={(room) => {
          if (room?.code) {
            setSearchParams({ ep: String(episode), lang: language, party: room.code }, { replace: true });
          }
        }}
      />
    </div>
  );
}
