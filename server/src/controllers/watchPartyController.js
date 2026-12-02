import crypto from 'crypto';
import { db } from '../config/database.js';
import { createNotification } from './notificationController.js';

export const MAX_WATCH_PARTY_USERS = 4;

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const partySubscribers = new Map();

function writeSseEvent(res, event, data) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    if (typeof res.flush === 'function') res.flush();
  } catch {
    /* ignore closed socket */
  }
}

function addPartySubscriber(code, entry) {
  const key = String(code || '').toUpperCase();
  if (!key) return;
  let set = partySubscribers.get(key);
  if (!set) {
    set = new Set();
    partySubscribers.set(key, set);
  }
  set.add(entry);
}

function removePartySubscriber(code, entry) {
  const key = String(code || '').toUpperCase();
  const set = partySubscribers.get(key);
  if (!set) return;
  set.delete(entry);
  if (set.size === 0) partySubscribers.delete(key);
}

function generateRoomCode(length = 6) {
  let code = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i += 1) {
    code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return code;
}

async function generateUniqueRoomCode() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateRoomCode(6);
    const existing = await db.prepare('SELECT id FROM watch_parties WHERE code = ?').get(code);
    if (!existing) return code;
  }
  return `${generateRoomCode(4)}${Date.now().toString(36).slice(-2).toUpperCase()}`;
}

async function pruneStaleGuests(partyId = null) {
  if (partyId) {
    await db
      .prepare(
        `DELETE FROM watch_party_members
         WHERE party_id = ? AND role = 'guest' AND status = 'active'
           AND last_seen_at < datetime('now', '-25 seconds')`
      )
      .run(partyId);
    return;
  }
  await db
    .prepare(
      `DELETE FROM watch_party_members
       WHERE role = 'guest' AND status = 'active'
         AND last_seen_at < datetime('now', '-25 seconds')`
    )
    .run();
}

async function getPartyMembers(partyId) {
  return await db
    .prepare(
      `SELECT wpm.user_id, wpm.role, wpm.status, wpm.joined_at, wpm.last_seen_at,
              u.username, u.avatar, u.role as user_role
       FROM watch_party_members wpm
       JOIN users u ON u.id = wpm.user_id
       WHERE wpm.party_id = ?
       ORDER BY CASE WHEN wpm.role = 'host' THEN 0 ELSE 1 END, wpm.joined_at ASC`
    )
    .all(partyId);
}

async function getPartyMessages(partyId) {
  return await db
    .prepare(
      `SELECT m.id, m.party_id, m.user_id, m.content, m.created_at,
              u.username, u.avatar, u.role as user_role
       FROM watch_party_messages m
       JOIN users u ON u.id = m.user_id
       WHERE m.party_id = ?
       ORDER BY m.id DESC
       LIMIT 60`
    )
    .all(partyId)
    .then((rows) => rows.reverse());
}

function computeEffectivePlaybackTime(row) {
  const base = Math.max(0, Number(row?.playback_time) || 0);
  if (!row?.is_playing || !row?.playback_updated_at) {
    return Math.round(base * 100) / 100;
  }
  const raw = String(row.playback_updated_at).trim();
  const iso = raw.includes('T')
    ? raw.endsWith('Z')
      ? raw
      : `${raw}Z`
    : `${raw.replace(' ', 'T')}Z`;
  const updatedMs = Date.parse(iso);
  if (!Number.isFinite(updatedMs)) {
    return Math.round(base * 100) / 100;
  }
  const elapsedSec = Math.max(0, (Date.now() - updatedMs) / 1000);
  return Math.round((base + elapsedSec) * 100) / 100;
}

function formatRoom(row, memberCount = undefined) {
  if (!row) return null;
  const effectiveTime = computeEffectivePlaybackTime(row);
  return {
    id: row.id,
    code: row.code,
    host_id: row.host_id,
    host_username: row.host_username || null,
    host_avatar: row.host_avatar || null,
    media_type: row.media_type,
    media_id: row.media_id,
    title: row.title,
    poster: row.poster || null,
    season: Number(row.season) || 1,
    episode: Number(row.episode) || 1,
    server_idx: Number(row.server_idx) || 0,
    playback_time: Number(row.playback_time) || 0,
    effective_playback_time: effectiveTime,
    server_now: Date.now(),
    is_playing: Boolean(row.is_playing),
    playback_updated_at: row.playback_updated_at,
    is_open: Boolean(row.is_open),
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    max_users: MAX_WATCH_PARTY_USERS,
    ...(memberCount !== undefined ? { member_count: Number(memberCount) || 0 } : {}),
  };
}

async function broadcastPartyUpdate(code) {
  const key = String(code || '').toUpperCase();
  const subs = partySubscribers.get(key);
  if (!subs || subs.size === 0) return;

  try {
    const party = await db
      .prepare(
        `SELECT wp.*, u.username as host_username, u.avatar as host_avatar
         FROM watch_parties wp
         JOIN users u ON u.id = wp.host_id
         WHERE wp.code = ?`
      )
      .get(key);

    if (!party || !party.is_active) {
      for (const entry of subs) {
        writeSseEvent(entry.res, 'ended', { code: key });
      }
      return;
    }

    const members = await getPartyMembers(party.id);
    const activeCount = members.filter((m) => m.status === 'active').length;
    const messages = await getPartyMessages(party.id);
    const room = formatRoom(party, activeCount);

    for (const entry of subs) {
      writeSseEvent(entry.res, 'update', {
        room,
        members,
        messages,
        isHost: party.host_id === entry.userId,
        maxUsers: MAX_WATCH_PARTY_USERS,
      });
    }
  } catch (err) {
    console.error('broadcastPartyUpdate error:', err);
  }
}

export async function listPublicRooms(_req, res) {
  try {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    await db
      .prepare(
        `UPDATE watch_parties
         SET is_active = 0
         WHERE is_active = 1 AND datetime(playback_updated_at) < datetime('now', '-12 hours')`
      )
      .run();
    await pruneStaleGuests();

    const openRows = await db
      .prepare(
        `SELECT wp.*, u.username as host_username, u.avatar as host_avatar,
                (SELECT COUNT(*) FROM watch_party_members m2 WHERE m2.party_id = wp.id AND m2.status = 'active') as member_count
         FROM watch_parties wp
         JOIN users u ON u.id = wp.host_id
         WHERE wp.is_active = 1 AND wp.is_open = 1
         ORDER BY wp.created_at DESC
         LIMIT 20`
      )
      .all();

    return res.json({
      rooms: openRows.map((r) => formatRoom(r, r.member_count)),
      maxUsers: MAX_WATCH_PARTY_USERS,
    });
  } catch (e) {
    console.error('listPublicRooms error:', e);
    return res.status(500).json({ message: 'Failed to load public Watch Together rooms' });
  }
}

export async function listRooms(req, res) {
  try {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    // Auto-expire parties inactive for > 12 hours
    await db
      .prepare(
        `UPDATE watch_parties
         SET is_active = 0
         WHERE is_active = 1 AND datetime(playback_updated_at) < datetime('now', '-12 hours')`
      )
      .run();
    await pruneStaleGuests();

    const userId = req.user.id;

    const myRows = await db
      .prepare(
        `SELECT wp.*, u.username as host_username, u.avatar as host_avatar,
                (SELECT COUNT(*) FROM watch_party_members m2 WHERE m2.party_id = wp.id AND m2.status = 'active') as member_count
         FROM watch_parties wp
         JOIN users u ON u.id = wp.host_id
         JOIN watch_party_members wpm ON wpm.party_id = wp.id AND wpm.user_id = ?
         WHERE wp.is_active = 1
         ORDER BY wp.playback_updated_at DESC
         LIMIT 20`
      )
      .all(userId);

    const openRows = await db
      .prepare(
        `SELECT wp.*, u.username as host_username, u.avatar as host_avatar,
                (SELECT COUNT(*) FROM watch_party_members m2 WHERE m2.party_id = wp.id AND m2.status = 'active') as member_count
         FROM watch_parties wp
         JOIN users u ON u.id = wp.host_id
         WHERE wp.is_active = 1 AND wp.is_open = 1
         ORDER BY wp.created_at DESC
         LIMIT 30`
      )
      .all();

    return res.json({
      myRooms: myRows.map((r) => formatRoom(r, r.member_count)),
      openRooms: openRows.map((r) => formatRoom(r, r.member_count)),
      maxUsers: MAX_WATCH_PARTY_USERS,
    });
  } catch (e) {
    console.error('listRooms error:', e);
    return res.status(500).json({ message: 'Failed to load Watch Together rooms' });
  }
}

export async function searchUsers(req, res) {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const excludePartyCode = String(req.query.code || '').trim().toUpperCase();

    let partyId = null;
    if (excludePartyCode) {
      const party = await db.prepare('SELECT id FROM watch_parties WHERE code = ?').get(excludePartyCode);
      partyId = party?.id || null;
    }

    const rows = q
      ? await db
          .prepare(
            `SELECT id, username, avatar, role
             FROM users
             WHERE LOWER(username) LIKE ? AND id != ?
             ORDER BY username ASC
             LIMIT 15`
          )
          .all(`%${q}%`, req.user.id)
      : await db
          .prepare(
            `SELECT id, username, avatar, role
             FROM users
             WHERE id != ?
             ORDER BY id DESC
             LIMIT 12`
          )
          .all(req.user.id);

    let memberSet = new Set();
    if (partyId) {
      const members = await db
        .prepare('SELECT user_id FROM watch_party_members WHERE party_id = ?')
        .all(partyId);
      memberSet = new Set(members.map((m) => m.user_id));
    }

    return res.json({
      users: rows.map((u) => ({
        id: u.id,
        username: u.username,
        avatar: u.avatar,
        role: u.role,
        already_in_party: memberSet.has(u.id),
      })),
    });
  } catch (e) {
    console.error('watch party searchUsers error:', e);
    return res.status(500).json({ message: 'Failed to search users' });
  }
}

export async function createRoom(req, res) {
  try {
    const hostId = req.user.id;
    const mediaType = ['movie', 'tv', 'anime'].includes(req.body?.mediaType)
      ? req.body.mediaType
      : 'movie';
    const mediaId = String(req.body?.mediaId || '').trim();
    const title = String(req.body?.title || '').trim();
    const poster = req.body?.poster ? String(req.body.poster).trim() : null;
    const season = Math.max(1, Number(req.body?.season) || 1);
    const episode = Math.max(1, Number(req.body?.episode) || 1);
    const serverIdx = Math.max(0, Number(req.body?.serverIdx) || 0);
    const playbackTime = Math.max(0, Math.round((Number(req.body?.playbackTime) || 0) * 100) / 100);
    const isOpen = req.body?.isOpen ? 1 : 0;
    const nowIso = new Date().toISOString();

    if (!mediaId || !title) {
      return res.status(400).json({ message: 'Media id and title are required' });
    }

    const code = await generateUniqueRoomCode();

    const info = await db
      .prepare(
        `INSERT INTO watch_parties
         (code, host_id, media_type, media_id, title, poster, season, episode, server_idx, playback_time, playback_updated_at, is_open)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(code, hostId, mediaType, mediaId, title, poster, season, episode, serverIdx, playbackTime, nowIso, isOpen);

    const partyId = Number(info.lastInsertRowid);

    await db
      .prepare(`INSERT INTO watch_party_members (party_id, user_id, role, status) VALUES (?, ?, 'host', 'active')`)
      .run(partyId, hostId);

    const hostUser = await db.prepare('SELECT id, username, avatar FROM users WHERE id = ?').get(hostId);

    // Optional initial invites (max 3 guests -> 4 total users max)
    const invitedIds = Array.isArray(req.body?.invitedUserIds)
      ? Array.from(
          new Set(
            req.body.invitedUserIds
              .map((v) => Number(v))
              .filter((id) => Number.isFinite(id) && id > 0 && id !== hostId)
          )
        ).slice(0, MAX_WATCH_PARTY_USERS - 1)
      : [];

    for (const guestId of invitedIds) {
      const targetUser = await db.prepare('SELECT id FROM users WHERE id = ?').get(guestId);
      if (!targetUser) continue;
      await db
        .prepare(`INSERT OR IGNORE INTO watch_party_members (party_id, user_id, role, status) VALUES (?, ?, 'guest', 'invited')`)
        .run(partyId, guestId);
      await createNotification(
        guestId,
        'watch_party',
        'Watch Together Invite',
        `${hostUser?.username || 'Someone'} invited you to watch "${title}" together.`,
        `/watch-party/${code}`,
        hostUser?.avatar || null
      );
    }

    const partyRow = await db
      .prepare(
        `SELECT wp.*, u.username as host_username, u.avatar as host_avatar
         FROM watch_parties wp
         JOIN users u ON u.id = wp.host_id
         WHERE wp.id = ?`
      )
      .get(partyId);
    const members = await getPartyMembers(partyId);

    return res.status(201).json({
      room: formatRoom(partyRow, members.length),
      members,
      messages: [],
      isHost: true,
      maxUsers: MAX_WATCH_PARTY_USERS,
    });
  } catch (e) {
    console.error('createRoom error:', e);
    return res.status(500).json({ message: 'Failed to create Watch Together room' });
  }
}

export async function getRoomState(req, res) {
  try {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ message: 'Room code required' });

    const party = await db
      .prepare(
        `SELECT wp.*, u.username as host_username, u.avatar as host_avatar
         FROM watch_parties wp
         JOIN users u ON u.id = wp.host_id
         WHERE wp.code = ?`
      )
      .get(code);

    if (!party || !party.is_active) {
      return res.status(404).json({ message: 'Watch Together room has ended or does not exist.' });
    }

    await pruneStaleGuests(party.id);

    const userId = req.user.id;
    let members = await getPartyMembers(party.id);
    const isAlreadyMember = members.some((m) => m.user_id === userId);

    if (!isAlreadyMember) {
      if (!party.is_open) {
        return res.status(403).json({
          message: 'This room is private. Ask the host to add you from the website.',
        });
      }
      if (members.length >= MAX_WATCH_PARTY_USERS) {
        return res.status(403).json({
          message: `This Watch Together room is full (${MAX_WATCH_PARTY_USERS}/${MAX_WATCH_PARTY_USERS} users max).`,
        });
      }
      await db
        .prepare(`INSERT OR IGNORE INTO watch_party_members (party_id, user_id, role, status) VALUES (?, ?, 'guest', 'active')`)
        .run(party.id, userId);
      members = await getPartyMembers(party.id);
      broadcastPartyUpdate(code);
    } else {
      await db
        .prepare(`UPDATE watch_party_members SET status = 'active', last_seen_at = datetime('now') WHERE party_id = ? AND user_id = ?`)
        .run(party.id, userId);
      members = await getPartyMembers(party.id);
    }

    const activeCount = members.filter((m) => m.status === 'active').length;
    const messages = await getPartyMessages(party.id);

    return res.json({
      room: formatRoom(party, activeCount),
      members,
      messages,
      isHost: party.host_id === userId,
      maxUsers: MAX_WATCH_PARTY_USERS,
    });
  } catch (e) {
    console.error('getRoomState error:', e);
    return res.status(500).json({ message: 'Failed to load room state' });
  }
}

export async function streamRoomState(req, res) {
  const code = String(req.params.code || '').trim().toUpperCase();
  if (!code) return res.status(400).json({ message: 'Room code required' });

  try {
    const party = await db
      .prepare(
        `SELECT wp.*, u.username as host_username, u.avatar as host_avatar
         FROM watch_parties wp
         JOIN users u ON u.id = wp.host_id
         WHERE wp.code = ?`
      )
      .get(code);

    if (!party || !party.is_active) {
      return res.status(404).json({ message: 'Watch Together room has ended or does not exist.' });
    }

    const userId = req.user.id;
    let members = await getPartyMembers(party.id);
    const isAlreadyMember = members.some((m) => m.user_id === userId);

    if (!isAlreadyMember && !party.is_open) {
      return res.status(403).json({
        message: 'This room is private. Ask the host to add you from the website.',
      });
    }
    if (!isAlreadyMember && members.length >= MAX_WATCH_PARTY_USERS) {
      return res.status(403).json({
        message: `This Watch Together room is full (${MAX_WATCH_PARTY_USERS}/${MAX_WATCH_PARTY_USERS} users max).`,
      });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const entry = { res, userId };
    addPartySubscriber(code, entry);

    const activeCount = members.filter((m) => m.status === 'active').length;
    const messages = await getPartyMessages(party.id);
    writeSseEvent(res, 'update', {
      room: formatRoom(party, activeCount),
      members,
      messages,
      isHost: party.host_id === userId,
      maxUsers: MAX_WATCH_PARTY_USERS,
    });

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
        if (typeof res.flush === 'function') res.flush();
      } catch {
        clearInterval(keepAlive);
        removePartySubscriber(code, entry);
      }
    }, 15000);

    req.on('close', () => {
      clearInterval(keepAlive);
      removePartySubscriber(code, entry);
    });
  } catch (e) {
    console.error('streamRoomState error:', e);
    if (!res.headersSent) {
      return res.status(500).json({ message: 'Failed to connect Watch Together stream' });
    }
  }
}

export async function inviteUser(req, res) {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const targetUserId = Number(req.body?.userId);
    if (!targetUserId) {
      return res.status(400).json({ message: 'User id is required' });
    }

    const party = await db.prepare('SELECT * FROM watch_parties WHERE code = ? AND is_active = 1').get(code);
    if (!party) return res.status(404).json({ message: 'Room not found or ended' });
    if (party.host_id !== req.user.id) {
      return res.status(403).json({ message: 'Only the host can add users' });
    }

    const target = await db.prepare('SELECT id, username FROM users WHERE id = ?').get(targetUserId);
    if (!target) return res.status(404).json({ message: 'User not found' });

    const existing = await getPartyMembers(party.id);
    if (existing.some((m) => m.user_id === targetUserId)) {
      return res.json({ members: existing, alreadyAdded: true });
    }
    if (existing.length >= MAX_WATCH_PARTY_USERS) {
      return res.status(400).json({
        message: `Watch Together is limited to ${MAX_WATCH_PARTY_USERS} users max.`,
      });
    }

    await db
      .prepare(`INSERT INTO watch_party_members (party_id, user_id, role, status) VALUES (?, ?, 'guest', 'invited')`)
      .run(party.id, targetUserId);

    const hostUser = await db.prepare('SELECT username, avatar FROM users WHERE id = ?').get(req.user.id);
    await createNotification(
      targetUserId,
      'watch_party',
      'Watch Together Invite',
      `${hostUser?.username || 'Host'} added you to watch "${party.title}" together.`,
      `/watch-party/${party.code}`,
      hostUser?.avatar || null
    );

    const members = await getPartyMembers(party.id);
    broadcastPartyUpdate(code);
    return res.json({ ok: true, members });
  } catch (e) {
    console.error('inviteUser error:', e);
    return res.status(500).json({ message: 'Failed to add user to party' });
  }
}

export async function removeMember(req, res) {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const targetUserId = Number(req.body?.userId || req.user.id);

    const party = await db.prepare('SELECT * FROM watch_parties WHERE code = ? AND is_active = 1').get(code);
    if (!party) return res.status(404).json({ message: 'Room not found' });

    const isSelfLeave = targetUserId === req.user.id;
    if (party.host_id !== req.user.id && !isSelfLeave) {
      return res.status(403).json({ message: 'Only the host can remove other users' });
    }
    if (targetUserId === party.host_id) {
      return res.status(400).json({ message: 'Host cannot be removed; end the party instead.' });
    }

    await db
      .prepare('DELETE FROM watch_party_members WHERE party_id = ? AND user_id = ?')
      .run(party.id, targetUserId);

    const members = await getPartyMembers(party.id);
    broadcastPartyUpdate(code);
    return res.json({ ok: true, members });
  } catch (e) {
    console.error('removeMember error:', e);
    return res.status(500).json({ message: 'Failed to remove member' });
  }
}

export async function updateSettings(req, res) {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const party = await db.prepare('SELECT * FROM watch_parties WHERE code = ? AND is_active = 1').get(code);
    if (!party) return res.status(404).json({ message: 'Room not found' });
    if (party.host_id !== req.user.id) {
      return res.status(403).json({ message: 'Only the host can change room privacy' });
    }

    const isOpen = req.body?.isOpen ? 1 : 0;
    const nowIso = new Date().toISOString();
    await db
      .prepare(`UPDATE watch_parties SET is_open = ?, playback_updated_at = ? WHERE id = ?`)
      .run(isOpen, nowIso, party.id);

    const updated = await db
      .prepare(
        `SELECT wp.*, u.username as host_username, u.avatar as host_avatar
         FROM watch_parties wp
         JOIN users u ON u.id = wp.host_id
         WHERE wp.id = ?`
      )
      .get(party.id);
    broadcastPartyUpdate(code);
    return res.json({ room: formatRoom(updated) });
  } catch (e) {
    console.error('updateSettings error:', e);
    return res.status(500).json({ message: 'Failed to update settings' });
  }
}

export async function syncPlayback(req, res) {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const party = await db.prepare('SELECT * FROM watch_parties WHERE code = ? AND is_active = 1').get(code);
    if (!party) return res.status(404).json({ message: 'Room not found' });
    if (party.host_id !== req.user.id) {
      return res.status(403).json({ message: 'Only the host controls playback sync' });
    }

    const season = req.body?.season !== undefined ? Math.max(1, Number(req.body.season) || 1) : party.season;
    const episode = req.body?.episode !== undefined ? Math.max(1, Number(req.body.episode) || 1) : party.episode;
    const serverIdx = req.body?.serverIdx !== undefined ? Math.max(0, Number(req.body.serverIdx) || 0) : party.server_idx;
    const playbackTime =
      req.body?.playbackTime !== undefined
        ? Math.max(0, Math.round((Number(req.body.playbackTime) || 0) * 100) / 100)
        : party.playback_time;
    const isPlaying =
      req.body?.isPlaying !== undefined ? (req.body.isPlaying ? 1 : 0) : party.is_playing;
    const nowIso = new Date().toISOString();

    await db
      .prepare(
        `UPDATE watch_parties
         SET season = ?, episode = ?, server_idx = ?, playback_time = ?, is_playing = ?, playback_updated_at = ?
         WHERE id = ?`
      )
      .run(season, episode, serverIdx, playbackTime, isPlaying, nowIso, party.id);

    const updated = await db
      .prepare(
        `SELECT wp.*, u.username as host_username, u.avatar as host_avatar
         FROM watch_parties wp
         JOIN users u ON u.id = wp.host_id
         WHERE wp.id = ?`
      )
      .get(party.id);
    broadcastPartyUpdate(code);
    return res.json({ room: formatRoom(updated) });
  } catch (e) {
    console.error('syncPlayback error:', e);
    return res.status(500).json({ message: 'Failed to sync playback' });
  }
}

export async function postChat(req, res) {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const content = String(req.body?.content || '').trim();
    if (!content) return res.status(400).json({ message: 'Message cannot be empty' });
    if (content.length > 400) {
      return res.status(400).json({ message: 'Message too long (max 400 characters)' });
    }

    const party = await db.prepare('SELECT * FROM watch_parties WHERE code = ? AND is_active = 1').get(code);
    if (!party) return res.status(404).json({ message: 'Room not found' });

    const member = await db
      .prepare('SELECT id FROM watch_party_members WHERE party_id = ? AND user_id = ?')
      .get(party.id, req.user.id);
    if (!member) {
      return res.status(403).json({ message: 'Join the room before sending chat messages' });
    }

    const info = await db
      .prepare('INSERT INTO watch_party_messages (party_id, user_id, content) VALUES (?, ?, ?)')
      .run(party.id, req.user.id, content);

    const created = await db
      .prepare(
        `SELECT m.id, m.party_id, m.user_id, m.content, m.created_at,
                u.username, u.avatar, u.role as user_role
         FROM watch_party_messages m
         JOIN users u ON u.id = m.user_id
         WHERE m.id = ?`
      )
      .get(info.lastInsertRowid);

    broadcastPartyUpdate(code);
    return res.status(201).json({ message: created });
  } catch (e) {
    console.error('postChat error:', e);
    return res.status(500).json({ message: 'Failed to send message' });
  }
}

export async function endRoom(req, res) {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const party = await db.prepare('SELECT * FROM watch_parties WHERE code = ?').get(code);
    if (!party) return res.status(404).json({ message: 'Room not found' });
    if (party.host_id !== req.user.id) {
      return res.status(403).json({ message: 'Only the host can close the room' });
    }

    await db.prepare('UPDATE watch_parties SET is_active = 0 WHERE id = ?').run(party.id);
    broadcastPartyUpdate(code);
    return res.json({ ok: true });
  } catch (e) {
    console.error('endRoom error:', e);
    return res.status(500).json({ message: 'Failed to end Watch Together room' });
  }
}
