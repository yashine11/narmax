import { createClient } from '@libsql/client';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..', '..', '..');

const isTurso = Boolean(process.env.TURSO_DATABASE_URL);

let clientUrl = process.env.TURSO_DATABASE_URL;
if (!isTurso) {
  if (process.env.VERCEL) {
    console.error('WARNING: TURSO_DATABASE_URL is not set on Vercel!');
  }
  const dbPath = process.env.DATABASE_PATH
    ? path.isAbsolute(process.env.DATABASE_PATH)
      ? process.env.DATABASE_PATH
      : path.join(rootDir, process.env.DATABASE_PATH)
    : path.join(rootDir, 'database', 'narmax.db');

  if (!process.env.VERCEL) {
    try {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    } catch (_e) {}
  }
  clientUrl = `file:${dbPath.replace(/\\/g, '/')}`;
}

const client = createClient({
  url: clientUrl || 'file:local.db',
  authToken: process.env.TURSO_AUTH_TOKEN,
});

function normalizeArgs(args) {
  if (args.length === 1 && Array.isArray(args[0])) {
    args = args[0];
  }
  return args.map((v) => (v === undefined ? null : v));
}

const db = {
  rawClient: client,

  async get(sql, ...args) {
    const res = await client.execute({ sql, args: normalizeArgs(args) });
    return res.rows.length > 0 ? res.rows[0] : undefined;
  },

  async all(sql, ...args) {
    const res = await client.execute({ sql, args: normalizeArgs(args) });
    return Array.from(res.rows);
  },

  async run(sql, ...args) {
    const res = await client.execute({ sql, args: normalizeArgs(args) });
    return {
      lastInsertRowid: res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : undefined,
      changes: res.rowsAffected,
      rowsAffected: res.rowsAffected,
    };
  },

  async exec(sql) {
    const statements = sql
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    for (const stmt of statements) {
      try {
        await client.execute(stmt);
      } catch (err) {
        console.warn('Exec statement notice:', err.message);
      }
    }
  },

  prepare(sql) {
    return {
      get: (...args) => db.get(sql, ...args),
      all: (...args) => db.all(sql, ...args),
      run: (...args) => db.run(sql, ...args),
    };
  },
};

export async function initSchema() {
  try {
    await client.execute('PRAGMA journal_mode = WAL;');
  } catch (_e) {
    // Ignored in remote cloud environments
  }
  try {
    await client.execute('PRAGMA foreign_keys = ON;');
  } catch (_e) {
    // Ignored in remote cloud environments
  }

  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      avatar TEXT DEFAULT '/uploads/default-avatar.svg',
      role TEXT NOT NULL DEFAULT 'user',
      oauth_provider TEXT,
      oauth_id TEXT,
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      taste_genres TEXT,
      taste_movies TEXT,
      taste_tv TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS movies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      category TEXT,
      image TEXT,
      video_url TEXT,
      rating REAL DEFAULT 0,
      tmdb_id INTEGER,
      media_type TEXT NOT NULL DEFAULT 'movie',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(tmdb_id, media_type)
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      movie_id INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
      UNIQUE(user_id, movie_id)
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      movie_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS kids_access (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      access_code TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS watch_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      movie_id INTEGER NOT NULL,
      watched_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
      UNIQUE(user_id, movie_id)
    );

    CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
    CREATE INDEX IF NOT EXISTS idx_comments_movie ON comments(movie_id);
    CREATE INDEX IF NOT EXISTS idx_watch_user ON watch_history(user_id);
    CREATE INDEX IF NOT EXISTS idx_movies_tmdb ON movies(tmdb_id);

    CREATE TABLE IF NOT EXISTS comment_reactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      comment_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      vote INTEGER NOT NULL CHECK(vote IN (-1, 1)),
      FOREIGN KEY (comment_id) REFERENCES comments(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(comment_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_comment_reactions_comment ON comment_reactions(comment_id);

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT,
      link TEXT,
      avatar TEXT,
      is_read INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

    CREATE TABLE IF NOT EXISTS liked_cast (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      cast_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      profile_path TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, cast_id)
    );
    CREATE INDEX IF NOT EXISTS idx_liked_cast_user ON liked_cast(user_id);

    CREATE TABLE IF NOT EXISTS direct_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL,
      receiver_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      is_admin_message INTEGER NOT NULL DEFAULT 0,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_dm_pair ON direct_messages(sender_id, receiver_id);
    CREATE INDEX IF NOT EXISTS idx_dm_receiver_read ON direct_messages(receiver_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_dm_admin ON direct_messages(is_admin_message);

    CREATE TABLE IF NOT EXISTS watch_parties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      host_id INTEGER NOT NULL,
      media_type TEXT NOT NULL DEFAULT 'movie',
      media_id TEXT NOT NULL,
      title TEXT NOT NULL,
      poster TEXT,
      season INTEGER NOT NULL DEFAULT 1,
      episode INTEGER NOT NULL DEFAULT 1,
      server_idx INTEGER NOT NULL DEFAULT 0,
      playback_time REAL NOT NULL DEFAULT 0,
      is_playing INTEGER NOT NULL DEFAULT 1,
      playback_updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      is_open INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (host_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_wp_code ON watch_parties(code);
    CREATE INDEX IF NOT EXISTS idx_wp_open ON watch_parties(is_active, is_open);

    CREATE TABLE IF NOT EXISTS watch_party_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      party_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role TEXT NOT NULL DEFAULT 'guest',
      status TEXT NOT NULL DEFAULT 'active',
      joined_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (party_id) REFERENCES watch_parties(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(party_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_wpm_party ON watch_party_members(party_id);
    CREATE INDEX IF NOT EXISTS idx_wpm_user ON watch_party_members(user_id);

    CREATE TABLE IF NOT EXISTS watch_party_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      party_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (party_id) REFERENCES watch_parties(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_wpmsg_party ON watch_party_messages(party_id);
  `);

  await migrateMoviesColumns();
  await migrateCommentsAndWatch();
  await migrateUsersOAuthColumns();
}

async function migrateUsersOAuthColumns() {
  const cols = await db.prepare('PRAGMA table_info(users)').all();
  const names = new Set(cols.map((c) => c.name));
  if (!names.has('oauth_provider')) {
    try {
      await db.exec('ALTER TABLE users ADD COLUMN oauth_provider TEXT');
    } catch (e) {
      console.warn('users.oauth_provider migration skipped:', e.message);
    }
  }
  if (!names.has('oauth_id')) {
    try {
      await db.exec('ALTER TABLE users ADD COLUMN oauth_id TEXT');
    } catch (e) {
      console.warn('users.oauth_id migration skipped:', e.message);
    }
  }
  const tasteCols = [
    ['onboarding_completed', 'INTEGER NOT NULL DEFAULT 0'],
    ['taste_genres', 'TEXT'],
    ['taste_movies', 'TEXT'],
    ['taste_tv', 'TEXT'],
  ];
  for (const [col, def] of tasteCols) {
    if (!names.has(col)) {
      try {
        await db.exec(`ALTER TABLE users ADD COLUMN ${col} ${def}`);
      } catch (e) {
        console.warn(`users.${col} migration skipped:`, e.message);
      }
    }
  }

  const wpmCols = await db.prepare('PRAGMA table_info(watch_party_members)').all();
  const wpmNames = new Set(wpmCols.map((c) => c.name));
  if (!wpmNames.has('status')) {
    try {
      await db.exec("ALTER TABLE watch_party_members ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
    } catch (e) {
      console.warn('watch_party_members.status migration skipped:', e.message);
    }
  }
}

async function migrateMoviesColumns() {
  const cols = await db.prepare('PRAGMA table_info(movies)').all();
  const names = new Set(cols.map((c) => c.name));
  if (!names.has('media_type')) {
    try {
      await db.exec("ALTER TABLE movies ADD COLUMN media_type TEXT NOT NULL DEFAULT 'movie'");
    } catch (e) {
      console.warn('movies.media_type migration skipped:', e.message);
    }
  }
}

async function migrateCommentsAndWatch() {
  const ccols = await db.prepare('PRAGMA table_info(comments)').all();
  const cnames = new Set(ccols.map((c) => c.name));
  if (!cnames.has('parent_id')) {
    try {
      await db.exec('ALTER TABLE comments ADD COLUMN parent_id INTEGER');
    } catch (e) {
      console.warn('comments.parent_id migration skipped:', e.message);
    }
  }

  const wcols = await db.prepare('PRAGMA table_info(watch_history)').all();
  const wnames = new Set(wcols.map((c) => c.name));
  if (!wnames.has('progress_percent')) {
    try {
      await db.exec('ALTER TABLE watch_history ADD COLUMN progress_percent REAL NOT NULL DEFAULT 0');
    } catch (e) {
      console.warn('watch_history.progress_percent migration skipped:', e.message);
    }
  }
  if (!wnames.has('completed')) {
    try {
      await db.exec('ALTER TABLE watch_history ADD COLUMN completed INTEGER NOT NULL DEFAULT 0');
    } catch (e) {
      console.warn('watch_history.completed migration skipped:', e.message);
    }
  }

  const ncols = await db.prepare('PRAGMA table_info(notifications)').all();
  const nnames = new Set(ncols.map((c) => c.name));
  if (!nnames.has('avatar')) {
    try {
      await db.exec('ALTER TABLE notifications ADD COLUMN avatar TEXT');
    } catch (e) {
      console.warn('notifications.avatar migration skipped:', e.message);
    }
  }
}

export { db };
