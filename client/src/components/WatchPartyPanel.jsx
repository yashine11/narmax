import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import AdminAvatar from './AdminAvatar.jsx';

const MAX_USERS = 4;

function MemberAvatar({ member, className = 'h-7 w-7' }) {
  if (member?.user_role === 'admin' || member?.role === 'admin') {
    return <AdminAvatar className={className} />;
  }
  if (member?.avatar) {
    return (
      <img
        src={member.avatar}
        alt={member.username || 'User'}
        className={`${className} rounded-full border border-white/15 object-cover`}
      />
    );
  }
  const initial = String(member?.username || 'U').trim().charAt(0).toUpperCase() || 'U';
  return (
    <span
      className={`${className} inline-flex items-center justify-center rounded-full border border-white/15 bg-zinc-800 text-[11px] font-bold text-white`}
    >
      {initial}
    </span>
  );
}

export function WatchPartyCreateModal({
  open,
  onClose,
  media,
  onCreated,
}) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [userResults, setUserResults] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open || !user) return undefined;
    const timer = window.setTimeout(() => {
      api
        .get('/api/watch-party/search-users', {
          params: userQuery.trim() ? { q: userQuery.trim() } : {},
        })
        .then((res) => setUserResults(res.data?.users || []))
        .catch(() => {});
    }, 220);
    return () => window.clearTimeout(timer);
  }, [open, user, userQuery]);

  if (!open) return null;

  const toggleInvite = (u) => {
    const exists = selectedUsers.some((item) => item.id === u.id);
    if (exists) {
      setSelectedUsers((prev) => prev.filter((item) => item.id !== u.id));
      return;
    }
    if (selectedUsers.length >= MAX_USERS - 1) {
      toast.error(`Watch Together supports max ${MAX_USERS} users (host + ${MAX_USERS - 1} guests).`);
      return;
    }
    setSelectedUsers((prev) => [...prev, u]);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!media?.mediaId || !media?.title) {
      toast.error('Select something to watch first.');
      return;
    }
    setCreating(true);
    try {
      const { data } = await api.post('/api/watch-party', {
        mediaType: media.mediaType || 'movie',
        mediaId: String(media.mediaId),
        title: media.title,
        poster: media.poster || null,
        season: media.season || 1,
        episode: media.episode || 1,
        serverIdx: media.serverIdx || 0,
        playbackTime: Math.max(0, Number(media.playbackTime) || 0),
        isOpen,
        invitedUserIds: selectedUsers.map((u) => u.id),
      });
      toast.success('Watch Together room started!');
      window.dispatchEvent(new Event('narmax:watch-party-updated'));
      onCreated?.(data.room);
      onClose?.();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not start Watch Together');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Start Watch Together"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#0b0d14] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-narmax-cyan">
              Watch Together · Max {MAX_USERS} Users
            </p>
            <h2 className="mt-1 text-lg font-black text-white line-clamp-1">
              {media?.title || 'Host Watch Party'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/15 hover:text-white"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {!user ? (
          <div className="p-6 text-center space-y-4">
            <p className="text-sm text-zinc-300">
              All Watch Together users must have an account to host or join a party.
            </p>
            <div className="flex justify-center gap-3">
              <Link
                to="/login"
                className="rounded-full bg-narmax-red px-6 py-2.5 text-sm font-bold text-white transition hover:bg-red-700"
              >
                Sign In
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-zinc-300 hover:bg-white/10"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="p-5 space-y-5">
            {/* Room Privacy */}
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                Who can join?
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className={`rounded-xl border p-3 text-left transition ${
                    !isOpen
                      ? 'border-white bg-white/15 text-white'
                      : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25'
                  }`}
                >
                  <p className="text-sm font-bold">Private (Add Users)</p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Only users you add from the website
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(true)}
                  className={`rounded-xl border p-3 text-left transition ${
                    isOpen
                      ? 'border-narmax-cyan bg-narmax-cyan/15 text-white'
                      : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25'
                  }`}
                >
                  <p className="text-sm font-bold">Open for Everyone</p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Any logged-in user can join (max 4)
                  </p>
                </button>
              </div>
            </div>

            {/* Add Website Users */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Add Users From Website
                </p>
                <span className="text-xs font-semibold text-zinc-300">
                  {1 + selectedUsers.length} / {MAX_USERS} users
                </span>
              </div>

              <input
                type="search"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Search username on NARMAX..."
                className="w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-white/45"
              />

              {selectedUsers.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedUsers.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => toggleInvite(u)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-narmax-cyan/40 bg-narmax-cyan/15 px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      <span>{u.username}</span>
                      <span className="text-zinc-300">×</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-2.5 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {userResults.map((u) => {
                  const picked = selectedUsers.some((item) => item.id === u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => toggleInvite(u)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                        picked
                          ? 'border-narmax-cyan/50 bg-narmax-cyan/10 text-white'
                          : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <MemberAvatar member={u} className="h-7 w-7" />
                        <span className="truncate text-sm font-semibold">{u.username}</span>
                      </span>
                      <span className="text-xs font-bold text-narmax-cyan">
                        {picked ? 'Added ✓' : '+ Add'}
                      </span>
                    </button>
                  );
                })}
                {userResults.length === 0 && (
                  <p className="py-3 text-center text-xs text-zinc-500">
                    No matching users found.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-zinc-300 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-full bg-white px-5 py-2 text-xs font-black text-black transition hover:bg-zinc-200 disabled:opacity-50"
              >
                {creating ? 'Starting...' : 'Start Watch Together'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function WatchPartyPanel({
  partyCode,
  onRoomUpdate,
  onRoomEnded,
  onLeaveParty,
  onManualSync,
}) {
  const { user, loading: authLoading } = useAuth();
  const [room, setRoom] = useState(null);
  const [members, setMembers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [isHost, setIsHost] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [userResults, setUserResults] = useState([]);
  const chatEndRef = useRef(null);
  const leavingRef = useRef(false);
  const pollTimerRef = useRef(null);
  const sseConnectedRef = useRef(false);
  const isHostRef = useRef(false);

  useEffect(() => {
    leavingRef.current = false;
  }, [partyCode]);

  useEffect(() => {
    isHostRef.current = isHost;
  }, [isHost]);

  const applyRoomPayload = useCallback(
    (payload, rttMs = 0) => {
      if (!payload || leavingRef.current) return;
      if (payload.room) setRoom(payload.room);
      if (Array.isArray(payload.members)) setMembers(payload.members);
      if (Array.isArray(payload.messages)) setMessages(payload.messages);
      if (payload.isHost !== undefined) setIsHost(Boolean(payload.isHost));
      setErrorMsg('');
      if (payload.room) {
        onRoomUpdate?.(payload.room, Boolean(payload.isHost), { rttMs, receivedAt: Date.now() });
      }
    },
    [onRoomUpdate]
  );

  const fetchState = useCallback(async () => {
    if (!partyCode || !user || leavingRef.current) return;
    const reqStart = performance.now();
    try {
      const { data } = await api.get(`/api/watch-party/${partyCode}`);
      if (leavingRef.current) return;
      const rttMs = Math.max(0, performance.now() - reqStart);
      applyRoomPayload(data, rttMs);
    } catch (err) {
      if (leavingRef.current) return;
      const status = err.response?.status;
      const msg = err.response?.data?.message || 'Watch Together unavailable';
      setErrorMsg(msg);
      if (status === 404) {
        onRoomEnded?.();
      }
    }
  }, [partyCode, user, applyRoomPayload, onRoomEnded]);

  useEffect(() => {
    if (!partyCode || !user) return undefined;
    let cancelled = false;
    let controller = null;
    let reconnectTimer = null;

    const connectSse = async () => {
      const token = localStorage.getItem('narmax_token');
      if (!token || cancelled || leavingRef.current) return;
      controller = new AbortController();
      const baseUrl = import.meta.env.VITE_API_URL || '';
      try {
        const resp = await fetch(`${baseUrl}/api/watch-party/${partyCode}/stream`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!resp.ok || !resp.body) {
          sseConnectedRef.current = false;
          if (!cancelled && !leavingRef.current) {
            reconnectTimer = window.setTimeout(connectSse, 3000);
          }
          return;
        }

        sseConnectedRef.current = true;
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let currentEvent = 'message';

        while (!cancelled && !leavingRef.current) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (!line) {
              currentEvent = 'message';
              continue;
            }
            if (line.startsWith(':')) continue;
            if (line.startsWith('event:')) {
              currentEvent = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              const rawJson = line.slice(5).trim();
              if (!rawJson) continue;
              try {
                const parsed = JSON.parse(rawJson);
                if (currentEvent === 'ended') {
                  onRoomEnded?.();
                  return;
                }
                if (currentEvent === 'update') {
                  applyRoomPayload(parsed, 20);
                }
              } catch {
                /* ignore malformed frame */
              }
            }
          }
        }
      } catch {
        /* reconnect below unless aborted */
      } finally {
        sseConnectedRef.current = false;
        if (!cancelled && !leavingRef.current) {
          reconnectTimer = window.setTimeout(connectSse, 2000);
        }
      }
    };

    fetchState();
    connectSse();

    // Adaptive fallback polling: fast 1s if SSE is unavailable, 4.5s heartbeat when SSE is connected
    let tickCount = 0;
    pollTimerRef.current = window.setInterval(() => {
      if (document.hidden || leavingRef.current) return;
      tickCount += 1;
      if (!sseConnectedRef.current || tickCount % 4 === 0) {
        fetchState();
      }
    }, 1000);

    return () => {
      cancelled = true;
      sseConnectedRef.current = false;
      if (controller) controller.abort();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (pollTimerRef.current) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [partyCode, user, fetchState, applyRoomPayload, onRoomEnded]);

  // Auto-remove guest from room if they close tab or press browser Back without clicking Leave
  useEffect(() => {
    if (!partyCode || !user) return undefined;

    const sendKeepaliveLeave = () => {
      if (leavingRef.current || isHostRef.current) return;
      leavingRef.current = true;
      try {
        const token = localStorage.getItem('narmax_token');
        if (!token) return;
        const baseUrl = import.meta.env.VITE_API_URL || '';
        fetch(`${baseUrl}/api/watch-party/${partyCode}/remove-member`, {
          method: 'POST',
          keepalive: true,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ userId: user.id }),
        }).catch(() => {});
      } catch {}
    };

    window.addEventListener('pagehide', sendKeepaliveLeave);
    return () => {
      window.removeEventListener('pagehide', sendKeepaliveLeave);
      sendKeepaliveLeave();
    };
  }, [partyCode, user]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  useEffect(() => {
    if (!inviteOpen || !isHost || !partyCode) return undefined;
    const timer = window.setTimeout(() => {
      api
        .get('/api/watch-party/search-users', {
          params: { q: userQuery.trim() || undefined, code: partyCode },
        })
        .then((res) => setUserResults(res.data?.users || []))
        .catch(() => {});
    }, 200);
    return () => window.clearTimeout(timer);
  }, [inviteOpen, isHost, partyCode, userQuery]);

  if (!partyCode) return null;

  if (!authLoading && !user) {
    return (
      <div className="rounded-2xl border border-amber-400/30 bg-amber-950/20 p-5 text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
          Watch Together
        </p>
        <p className="mt-2 text-sm text-zinc-200">
          You must sign in with an account to use Watch Together.
        </p>
        <Link
          to="/login"
          className="mt-4 inline-block rounded-full bg-narmax-red px-5 py-2 text-xs font-bold text-white"
        >
          Log In
        </Link>
      </div>
    );
  }

  if (errorMsg && !room) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-950/20 p-5 text-center">
        <p className="text-sm font-bold text-red-200">{errorMsg}</p>
        <div className="mt-3 flex justify-center gap-2">
          <button
            type="button"
            onClick={onLeaveParty}
            className="rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white"
          >
            Exit Party Mode
          </button>
          <Link
            to="/watch-together"
            className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-black"
          >
            Watch Together Lobby
          </Link>
        </div>
      </div>
    );
  }

  const copyInviteLink = async () => {
    const shareUrl = `${window.location.origin}/watch-party/${partyCode}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Invite link copied!');
    } catch {
      toast(`Room Code: ${partyCode}`);
    }
  };

  const handleToggleOpen = async () => {
    if (!isHost || !room) return;
    try {
      const nextOpen = !room.is_open;
      const { data } = await api.patch(`/api/watch-party/${partyCode}/settings`, {
        isOpen: nextOpen,
      });
      setRoom(data.room);
      window.dispatchEvent(new Event('narmax:watch-party-updated'));
      toast.success(nextOpen ? 'Room is now Open for everyone' : 'Room is now Invite-Only');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update privacy');
    }
  };

  const handleInviteUser = async (targetUserId) => {
    try {
      const { data } = await api.post(`/api/watch-party/${partyCode}/invite`, {
        userId: targetUserId,
      });
      setMembers(data.members || []);
      setUserResults((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, already_in_party: true } : u))
      );
      toast.success('User added & notified!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add user');
    }
  };

  const handleRemoveMember = async (targetUserId) => {
    const isSelf = targetUserId === user?.id;
    if (isSelf) {
      leavingRef.current = true;
      if (pollTimerRef.current) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    }
    try {
      const { data } = await api.post(`/api/watch-party/${partyCode}/remove-member`, {
        userId: targetUserId,
      });
      if (!isSelf) {
        setMembers(data.members || []);
      } else {
        window.dispatchEvent(new Event('narmax:watch-party-updated'));
        onLeaveParty?.();
      }
    } catch (err) {
      if (isSelf) {
        window.dispatchEvent(new Event('narmax:watch-party-updated'));
        onLeaveParty?.();
      } else {
        toast.error(err.response?.data?.message || 'Could not remove member');
      }
    }
  };

  const handleEndParty = async () => {
    leavingRef.current = true;
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    try {
      await api.delete(`/api/watch-party/${partyCode}`);
      window.dispatchEvent(new Event('narmax:watch-party-updated'));
      toast.success('Watch Together ended');
      onRoomEnded?.();
    } catch (err) {
      leavingRef.current = false;
      toast.error(err.response?.data?.message || 'Failed to end room');
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    const content = chatText.trim();
    if (!content || sendingChat) return;
    setSendingChat(true);
    try {
      const { data } = await api.post(`/api/watch-party/${partyCode}/chat`, { content });
      if (data?.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
        );
      }
      setChatText('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not send message');
    } finally {
      setSendingChat(false);
    }
  };

  return (
    <div className="rounded-2xl border border-narmax-cyan/25 bg-[#090d16]/95 p-4 shadow-2xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-black uppercase tracking-[0.18em] text-narmax-cyan">
              Watch Together
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            Code: <span className="font-mono font-bold text-white">{partyCode}</span> ·{' '}
            {room?.is_open ? 'Open to Everyone' : 'Private (Invite Only)'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={copyInviteLink}
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold text-zinc-200 hover:bg-white/15"
          >
            Copy Link
          </button>
          {isHost ? (
            <button
              type="button"
              onClick={handleEndParty}
              className="rounded-full border border-red-500/40 bg-red-500/15 px-3 py-1 text-[11px] font-bold text-red-200 hover:bg-red-500/30"
            >
              End
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleRemoveMember(user?.id)}
              className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold text-zinc-300 hover:bg-white/15"
            >
              Leave
            </button>
          )}
        </div>
      </div>

      {/* Host controls: Privacy toggle + Add users + Sync button */}
      {isHost && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleOpen}
            className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
              room?.is_open
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                : 'border-white/15 bg-white/5 text-zinc-300 hover:border-white/35'
            }`}
          >
            {room?.is_open ? 'Open to Everyone ✓' : 'Make Open to Everyone'}
          </button>

          {members.length < MAX_USERS && (
            <button
              type="button"
              onClick={() => setInviteOpen((v) => !v)}
              className="rounded-full border border-narmax-cyan/40 bg-narmax-cyan/15 px-3 py-1 text-[11px] font-bold text-narmax-cyan hover:bg-narmax-cyan/25"
            >
              {inviteOpen ? 'Close Add Users' : '+ Add User'}
            </button>
          )}

          {onManualSync && (
            <button
              type="button"
              onClick={onManualSync}
              className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold text-zinc-200 hover:bg-white/15"
            >
              Sync Room
            </button>
          )}
        </div>
      )}

      {/* Host User Invite Picker */}
      {isHost && inviteOpen && (
        <div className="mt-3 rounded-xl border border-white/10 bg-black/50 p-3 space-y-2">
          <input
            type="search"
            value={userQuery}
            onChange={(e) => setUserQuery(e.target.value)}
            placeholder="Search NARMAX username..."
            className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-narmax-cyan"
          />
          <div className="max-h-32 space-y-1 overflow-y-auto">
            {userResults.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-white/5"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <MemberAvatar member={u} className="h-6 w-6" />
                  <span className="truncate text-xs font-semibold text-zinc-200">{u.username}</span>
                </span>
                <button
                  type="button"
                  disabled={u.already_in_party || members.length >= MAX_USERS}
                  onClick={() => handleInviteUser(u.id)}
                  className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-black text-black disabled:opacity-40"
                >
                  {u.already_in_party ? 'Added' : 'Add'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Members List (Max 4) */}
      <div className="mt-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
          <span>Viewers</span>
          <span>{members.length} / {MAX_USERS}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {members.map((m) => (
            <div
              key={m.user_id}
              className="flex items-center justify-between gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5"
            >
              <div className="flex items-center gap-2 min-w-0">
                <MemberAvatar member={m} className="h-6 w-6" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{m.username}</p>
                  {m.role === 'host' && (
                    <span className="block text-[9px] font-bold uppercase tracking-wider text-narmax-cyan">
                      Host
                    </span>
                  )}
                </div>
              </div>
              {isHost && m.role !== 'host' && (
                <button
                  type="button"
                  onClick={() => handleRemoveMember(m.user_id)}
                  title={`Remove ${m.username}`}
                  className="text-xs text-zinc-500 hover:text-red-400"
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Live Party Chat */}
      <div className="mt-3 border-t border-white/10 pt-3">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
          Party Chat
        </p>
        <div className="episode-scroll h-44 space-y-2 overflow-y-auto rounded-xl border border-white/10 bg-black/40 p-2.5">
          {messages.length === 0 ? (
            <p className="py-12 text-center text-xs text-zinc-500">
              Say hi to start chatting while watching!
            </p>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className="flex items-start gap-2 text-xs">
                <MemberAvatar member={msg} className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-bold text-narmax-cyan">{msg.username}: </span>
                  <span className="break-words text-zinc-200">{msg.content}</span>
                </div>
              </div>
            ))
          )}
          <div ref={chatEndRef} />
        </div>

        <form onSubmit={handleSendChat} className="mt-2 flex gap-2">
          <input
            type="text"
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            maxLength={400}
            placeholder="Message party..."
            className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-narmax-cyan"
          />
          <button
            type="submit"
            disabled={!chatText.trim() || sendingChat}
            className="rounded-xl bg-white px-3.5 py-1.5 text-xs font-black text-black transition hover:bg-zinc-200 disabled:opacity-40"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
