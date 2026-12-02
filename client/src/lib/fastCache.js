const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function readFastCache(key, ttlMs = DEFAULT_TTL_MS) {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.ts !== 'number') return null;
    if (Date.now() - parsed.ts > ttlMs) return null;
    return parsed.data ?? null;
  } catch {
    return null;
  }
}

export function writeFastCache(key, data) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore quota / privacy mode errors
  }
}
