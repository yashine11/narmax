import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { WatchPartyCreateModal } from '../components/WatchPartyPanel.jsx';

function buildPartyWatchUrl(room) {
  if (!room) return '/';
  if (room.media_type === 'anime') {
    return `/anime/watch/${room.media_id}?ep=${room.episode || 1}&party=${room.code}`;
  }
  if (room.media_type === 'tv') {
    return `/watch/${room.media_id}?type=tv&season=${room.season || 1}&episode=${room.episode || 1}&party=${room.code}`;
  }
  return `/watch/${room.media_id}?party=${room.code}`;
}

export default function WatchTogetherPage() {
  const { code } = useParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [joinError, setJoinError] = useState('');
  const [myRooms, setMyRooms] = useState([]);
  const [openRooms, setOpenRooms] = useState([]);
  const [loadingLobby, setLoadingLobby] = useState(true);
  const [roomCodeInput, setRoomCodeInput] = useState('');

  // Quick Host Launcher search state
  const [mediaKind, setMediaKind] = useState('movie'); // 'movie' | 'tv' | 'anime'
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchingMedia, setSearchingMedia] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState(null);

  // Handle direct /watch-party/:code invite link
  useEffect(() => {
    if (!code || authLoading || !user) return undefined;
    let cancelled = false;
    setJoinError('');

    api
      .get(`/api/watch-party/${String(code).toUpperCase()}`)
      .then((res) => {
        if (cancelled) return;
        const room = res.data?.room;
        if (!room) {
          setJoinError('Room not found.');
          return;
        }
        navigate(buildPartyWatchUrl(room), { replace: true });
      })
      .catch((err) => {
        if (!cancelled) {
          setJoinError(err.response?.data?.message || 'Unable to join Watch Together room.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [code, user, authLoading, navigate]);

  const loadLobby = useCallback(() => {
    if (!user) return;
    setLoadingLobby(true);
    api
      .get('/api/watch-party/lobby')
      .then((res) => {
        setMyRooms(res.data?.myRooms || []);
        setOpenRooms(res.data?.openRooms || []);
      })
      .catch(() => {})
      .finally(() => setLoadingLobby(false));
  }, [user]);

  useEffect(() => {
    if (code || !user) return undefined;
    loadLobby();
    const timer = window.setInterval(() => {
      if (!document.hidden) loadLobby();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [code, user, loadLobby]);

  // Search movies, TV shows, or anime to start a Watch Together room
  useEffect(() => {
    if (code || !user) return undefined;
    const q = searchText.trim();
    if (!q) {
      setSearchResults([]);
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setSearchingMedia(true);
      const req =
        mediaKind === 'anime'
          ? api.get('/api/anime/browse', { params: { q, perPage: 12 } })
          : api.get('/api/search', { params: { q, type: mediaKind } });

      req
        .then((res) => {
          const raw = res.data?.results || [];
          const normalized = raw.slice(0, 12).map((item) => ({
            mediaType: mediaKind,
            mediaId: item.id,
            title: item.title || item.name || 'Untitled',
            poster: item.poster_path || null,
            year: String(item.year || item.release_date || item.first_air_date || '').slice(0, 4),
          }));
          setSearchResults(normalized);
        })
        .catch(() => setSearchResults([]))
        .finally(() => setSearchingMedia(false));
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchText, mediaKind, code, user]);

  // Direct Invite Route View
  if (code) {
    return (
      <div className="min-h-screen bg-black px-4 pt-28 pb-20 flex items-center justify-center">
        <Helmet>
          <title>Join Watch Together — NARMAX</title>
        </Helmet>
        <div className="w-full max-w-md rounded-2xl border border-white/15 bg-zinc-950 p-7 text-center shadow-2xl">
          {!authLoading && !user ? (
            <>
              <h1 className="text-2xl font-black text-white">Account Required</h1>
              <p className="mt-2 text-sm text-zinc-400">
                All Watch Together users must have an account. Sign in to join room{' '}
                <span className="font-mono font-bold text-white">{String(code).toUpperCase()}</span>.
              </p>
              <Link
                to="/login"
                className="mt-6 inline-block rounded-full bg-narmax-red px-6 py-2.5 text-sm font-bold text-white"
              >
                Log In
              </Link>
            </>
          ) : joinError ? (
            <>
              <h1 className="text-xl font-black text-white">Cannot Join Room</h1>
              <p className="mt-2 text-sm text-red-300">{joinError}</p>
              <Link
                to="/watch-together"
                className="mt-6 inline-block rounded-full bg-white px-5 py-2 text-xs font-black text-black"
              >
                Back to Watch Together
              </Link>
            </>
          ) : (
            <div className="space-y-3 py-4">
              <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-narmax-cyan border-t-transparent" />
              <p className="text-sm font-semibold text-zinc-300">
                Joining Watch Together room {String(code).toUpperCase()}...
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  const handleJoinByCode = (e) => {
    e.preventDefault();
    const cleaned = roomCodeInput.trim().toUpperCase();
    if (!cleaned) {
      toast.error('Enter a room code');
      return;
    }
    navigate(`/watch-party/${cleaned}`);
  };

  return (
    <div className="min-h-screen bg-black pt-24 pb-28 px-4 sm:px-10 tv:px-24">
      <Helmet>
        <title>Watch Together — NARMAX</title>
      </Helmet>

      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-white/10 pb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-narmax-cyan">
              Co-Watching · Max 4 Users
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-black text-white">Watch Together</h1>
            <p className="mt-1.5 text-sm text-zinc-400">
              Watch movies, TV shows, or anime with up to 4 logged-in friends — invite specific users or open your room for everyone.
            </p>
          </div>

          {user && (
            <form onSubmit={handleJoinByCode} className="flex items-center gap-2">
              <input
                type="text"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                placeholder="Enter code (e.g. AB12CD)"
                maxLength={10}
                className="w-44 rounded-full border border-white/15 bg-zinc-900 px-4 py-2 text-xs font-mono uppercase text-white placeholder-zinc-500 outline-none focus:border-narmax-cyan"
              />
              <button
                type="submit"
                className="rounded-full bg-white px-4 py-2 text-xs font-black text-black hover:bg-zinc-200"
              >
                Join
              </button>
            </form>
          )}
        </div>

        {!authLoading && !user ? (
          <div className="mt-10 mx-auto max-w-lg rounded-2xl border border-white/15 bg-zinc-950 p-8 text-center shadow-2xl">
            <h2 className="text-2xl font-black text-white">Sign In Required</h2>
            <p className="mt-2 text-sm text-zinc-400">
              All Watch Together hosts and viewers must have a NARMAX account. Sign in to host rooms (max 4 users) or join open rooms.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to="/login"
                className="rounded-full bg-narmax-red px-6 py-2.5 text-sm font-bold text-white hover:bg-red-700"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-full border border-white/20 bg-white/5 px-6 py-2.5 text-sm font-bold text-zinc-200 hover:bg-white/10"
              >
                Create Account
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-8 space-y-10">
            {/* Start a Watch Together Party */}
            <section className="rounded-2xl border border-white/12 bg-white/[0.03] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-white">Start a Watch Together Room</h2>
                  <p className="text-xs text-zinc-400">
                    Search any movie, TV show, or anime to host with up to 4 people.
                  </p>
                </div>
                <div className="flex gap-1.5 rounded-full border border-white/10 bg-black/50 p-1">
                  {[
                    { id: 'movie', label: 'Movies' },
                    { id: 'tv', label: 'TV Shows' },
                    { id: 'anime', label: 'Anime' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMediaKind(tab.id)}
                      className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                        mediaKind === tab.id ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <input
                  type="search"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={`Search a ${mediaKind === 'tv' ? 'TV show' : mediaKind} to watch together...`}
                  className="w-full rounded-xl border border-white/15 bg-black/60 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-narmax-cyan"
                />
              </div>

              {searchingMedia && (
                <p className="mt-3 text-xs text-zinc-400">Searching...</p>
              )}

              {searchResults.length > 0 && (
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {searchResults.map((item) => (
                    <button
                      key={`${item.mediaType}:${item.mediaId}`}
                      type="button"
                      onClick={() => setSelectedMedia(item)}
                      className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900 text-left transition hover:border-narmax-cyan"
                    >
                      <div className="aspect-[2/3] w-full bg-zinc-800">
                        {item.poster ? (
                          <img
                            src={item.poster}
                            alt={item.title}
                            className="h-full w-full object-cover transition group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs text-zinc-400">
                            {item.title}
                          </div>
                        )}
                      </div>
                      <div className="p-2">
                        <p className="line-clamp-1 text-xs font-bold text-white">{item.title}</p>
                        <p className="text-[10px] text-narmax-cyan font-semibold mt-0.5">Host Party →</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Your Active / Invited Rooms */}
            {myRooms.length > 0 && (
              <section>
                <h2 className="mb-4 text-lg font-black text-white">Your Active & Invited Rooms</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {myRooms.map((room) => (
                    <div
                      key={room.code}
                      className="flex items-center gap-3.5 rounded-2xl border border-narmax-cyan/30 bg-zinc-950 p-3.5"
                    >
                      {room.poster ? (
                        <img src={room.poster} alt={room.title} className="h-20 w-14 rounded-lg object-cover shrink-0" />
                      ) : (
                        <div className="h-20 w-14 rounded-lg bg-zinc-800 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-white">{room.title}</p>
                        <p className="text-xs text-zinc-400 mt-0.5">
                          Host: {room.host_username} · {room.member_count}/4 users
                        </p>
                        <p className="text-[10px] font-mono text-zinc-500 mt-0.5">
                          Code: {room.code} · {room.is_open ? 'Open' : 'Private'}
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate(buildPartyWatchUrl(room))}
                          className="mt-2 rounded-full bg-white px-3.5 py-1 text-xs font-black text-black hover:bg-zinc-200"
                        >
                          Enter Room
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Open Rooms (Watch with Everyone) */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-black text-white">Open Rooms (Watch With Everyone)</h2>
                  <p className="text-xs text-zinc-400">Public rooms any logged-in member can join (max 4 users per room).</p>
                </div>
                <button
                  type="button"
                  onClick={loadLobby}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-zinc-300 hover:bg-white/10"
                >
                  Refresh
                </button>
              </div>

              {loadingLobby ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3].map((idx) => (
                    <div key={idx} className="h-28 skeleton rounded-2xl" />
                  ))}
                </div>
              ) : openRooms.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-10 text-center text-sm text-zinc-400">
                  No open Watch Together rooms right now. Start one above and choose &ldquo;Open for Everyone&rdquo;!
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {openRooms.map((room) => {
                    const isFull = room.member_count >= 4;
                    return (
                      <div
                        key={room.code}
                        className="flex items-center gap-3.5 rounded-2xl border border-white/12 bg-zinc-950 p-3.5"
                      >
                        {room.poster ? (
                          <img src={room.poster} alt={room.title} className="h-20 w-14 rounded-lg object-cover shrink-0" />
                        ) : (
                          <div className="h-20 w-14 rounded-lg bg-zinc-800 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-white">{room.title}</p>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            Host: {room.host_username}
                          </p>
                          <p className="text-[11px] font-semibold text-emerald-300 mt-0.5">
                            {room.member_count} / 4 watching
                          </p>
                          <button
                            type="button"
                            disabled={isFull}
                            onClick={() => navigate(`/watch-party/${room.code}`)}
                            className="mt-2 rounded-full bg-narmax-cyan px-3.5 py-1 text-xs font-black text-black transition hover:opacity-90 disabled:opacity-40"
                          >
                            {isFull ? 'Room Full (4/4)' : 'Join & Watch'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      <WatchPartyCreateModal
        open={Boolean(selectedMedia)}
        onClose={() => setSelectedMedia(null)}
        media={selectedMedia}
        onCreated={(room) => {
          if (room) navigate(buildPartyWatchUrl(room));
        }}
      />
    </div>
  );
}
