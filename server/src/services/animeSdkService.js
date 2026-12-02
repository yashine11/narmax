import NodeCache from 'node-cache';
import { Readable } from 'node:stream';
import {
  AllmangaProvider,
  AnikotoProvider,
  AnilistMeta,
  AnimeParadiseProvider,
  GogoanimeProvider,
  GoyabuProvider,
  HttpClient,
  MegaPlayProvider,
  proxifySubtitleUrl,
} from 'anime-sdk';

const animeCache = new NodeCache({ stdTTL: 600, checkperiod: 120 });

const sdkCache = {
  get(key) {
    return animeCache.get(key);
  },
  set(key, value) {
    const ttl = key.startsWith('stream:') ? 300 : 900;
    animeCache.set(key, value, ttl);
  },
};

export const http = new HttpClient({ timeoutMs: 12000 });
export const anilistMeta = new AnilistMeta(http);

const VIDEO_PROVIDERS = [
  { id: 'animeparadise', label: 'AnimeParadise', instance: new AnimeParadiseProvider(http) },
  { id: 'allmanga', label: 'AllManga', instance: new AllmangaProvider(http) },
  { id: 'anikoto', label: 'Anikoto', instance: new AnikotoProvider(http) },
  { id: 'megaplay', label: 'MegaPlay', instance: new MegaPlayProvider(http) },
  { id: 'gogoanime', label: 'Gogoanime', instance: new GogoanimeProvider(http) },
  { id: 'goyabu', label: 'Goyabu', instance: new GoyabuProvider(http) },
];

const PROVIDER_MAP = new Map(VIDEO_PROVIDERS.map((p) => [p.id, p]));

export const ANIME_PROVIDERS_LIST = VIDEO_PROVIDERS.map(({ id, label }) => ({ id, label }));

export function stripHtml(text = '') {
  return String(text)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .trim();
}

export function numericAnilistId(urnOrId) {
  const s = String(urnOrId || '');
  return s.includes(':') ? s.split(':').pop() : s;
}

export function toMetaUrn(id) {
  const clean = numericAnilistId(id);
  return `anilist:${clean}`;
}

function mapAnimeCard(item) {
  const titleObj = item?.title || {};
  const title = titleObj.english || titleObj.romaji || titleObj.userPreferred || titleObj.native || 'Untitled Anime';
  const cover = item?.cover?.large || item?.cover?.medium || null;
  const rawScore = Number(item?.score);
  const voteAverage = Number.isFinite(rawScore) && rawScore > 0 ? Number((rawScore / 10).toFixed(1)) : null;

  return {
    id: numericAnilistId(item.id),
    urn: item.id,
    title,
    romaji_title: titleObj.romaji || null,
    english_title: titleObj.english || null,
    poster_path: cover,
    backdrop_path: item?.banner || cover,
    year: item?.year || null,
    release_date: item?.year ? `${item.year}-01-01` : null,
    format: item?.format || 'TV',
    vote_average: voteAverage,
    score: rawScore || null,
    color: item?.cover?.color || null,
    media_type: 'anime',
  };
}

export async function cached(key, compute) {
  const hit = sdkCache.get(key);
  if (hit !== undefined) return hit;
  const value = await compute();
  sdkCache.set(key, value);
  return value;
}

function getCurrentAnimeSeason(date = new Date()) {
  const month = date.getMonth() + 1;
  if (month <= 3) return 'WINTER';
  if (month <= 6) return 'SPRING';
  if (month <= 9) return 'SUMMER';
  return 'FALL';
}

export async function browseAnime({
  kind = 'trending',
  q = '',
  page = 1,
  perPage = 24,
  season,
  year,
  format,
} = {}) {
  const query = String(q || '').trim();
  if (query) {
    const items = await cached(`meta:search:anilist:${query.toLowerCase()}`, () =>
      anilistMeta.search(query)
    );
    const filtered = (items || [])
      .filter((item) => !item.catalogType || item.catalogType === 'ANIME')
      .filter((item) => !item.isAdult)
      .filter((item) => (!year ? true : Number(item.year) === Number(year)))
      .filter((item) => (!format ? true : String(item.format || '').toUpperCase() === String(format).toUpperCase()));

    const start = (Math.max(1, Number(page)) - 1) * Number(perPage);
    const paged = filtered.slice(start, start + Number(perPage));
    return {
      results: paged.map(mapAnimeCard),
      page: Number(page),
      total_pages: Math.max(1, Math.ceil(filtered.length / Number(perPage))),
      total_results: filtered.length,
    };
  }

  const validKinds = ['trending', 'popular', 'seasonal', 'top'];
  const safeKind = validKinds.includes(kind) ? kind : 'trending';
  const safePage = Math.max(1, Number(page) || 1);
  const safePerPage = Math.min(40, Math.max(6, Number(perPage) || 24));
  const safeYear = year ? Number(year) : safeKind === 'seasonal' ? new Date().getFullYear() : undefined;
  const safeFormat = format ? String(format).toUpperCase() : undefined;
  const safeSeason = season
    ? String(season).toUpperCase()
    : safeKind === 'seasonal'
      ? getCurrentAnimeSeason()
      : undefined;

  const key = `meta:browse:anilist:${safeKind}:${safePage}:${safePerPage}:${safeSeason || ''}:${safeYear || ''}:${safeFormat || ''}`;
  const items = await cached(key, () =>
    anilistMeta.browse(safeKind, {
      catalogType: 'ANIME',
      page: safePage,
      perPage: safePerPage,
      season: safeSeason,
      year: safeYear,
      format: safeFormat,
    })
  );

  const mapped = (items || []).filter((item) => !item.isAdult).map(mapAnimeCard);
  const hasMore = mapped.length >= safePerPage;

  return {
    results: mapped,
    page: safePage,
    total_pages: hasMore ? safePage + 5 : safePage,
    total_results: hasMore ? (safePage + 1) * safePerPage : (safePage - 1) * safePerPage + mapped.length,
  };
}

export async function getAnimeHub() {
  return cached('anime:hub:v1', async () => {
    const currentYear = new Date().getFullYear();
    const currentSeason = getCurrentAnimeSeason();

    const [trendingRes, seasonalRes, popularRes, topRes] = await Promise.allSettled([
      browseAnime({ kind: 'trending', page: 1, perPage: 16 }),
      browseAnime({ kind: 'seasonal', season: currentSeason, year: currentYear, page: 1, perPage: 16 }),
      browseAnime({ kind: 'popular', page: 1, perPage: 16 }),
      browseAnime({ kind: 'top', page: 1, perPage: 16 }),
    ]);

    const trending = trendingRes.status === 'fulfilled' ? trendingRes.value.results : [];
    const seasonal = seasonalRes.status === 'fulfilled' ? seasonalRes.value.results : [];
    const popular = popularRes.status === 'fulfilled' ? popularRes.value.results : [];
    const top = topRes.status === 'fulfilled' ? topRes.value.results : [];

    // Enrich top 5 spotlight slides with full banner, synopsis, and genres
    const spotlightRaw = trending.slice(0, 5);
    const spotlight = await Promise.all(
      spotlightRaw.map(async (item) => {
        try {
          const full = await getAnimeInfo(item.id);
          return {
            ...item,
            backdrop_path: full.backdrop_path || item.poster_path,
            description: full.description || '',
            genres: full.genres || [],
            episodeCount: full.episodeCount || null,
            studios: full.studios || [],
          };
        } catch {
          return item;
        }
      })
    );

    return {
      seasonLabel: `${currentSeason.charAt(0) + currentSeason.slice(1).toLowerCase()} ${currentYear}`,
      spotlight,
      trending,
      seasonal,
      popular,
      top,
    };
  });
}

export async function getAnimeInfo(id) {
  const urn = toMetaUrn(id);
  const info = await cached(`meta:info:${urn}`, () => anilistMeta.fetchMediaInfo(urn));

  const titleObj = info?.title || {};
  const title = titleObj.english || titleObj.romaji || titleObj.userPreferred || titleObj.native || 'Untitled Anime';
  const cover = info?.cover?.large || info?.cover?.medium || null;
  const rawScore = Number(info?.score);
  const voteAverage = Number.isFinite(rawScore) && rawScore > 0 ? Number((rawScore / 10).toFixed(1)) : null;

  const streamingEps = Array.isArray(info?.streamingEpisodes) ? info.streamingEpisodes : [];
  const episodeCount = Number(info?.episodeCount) || streamingEps.length || 1;
  const episodes = Array.from({ length: episodeCount }, (_, idx) => {
    const epNum = idx + 1;
    const match = streamingEps.find((s) => {
      const m = String(s.title || '').match(/Episode\s+(\d+)/i);
      return m && Number(m[1]) === epNum;
    }) || streamingEps[idx];

    return {
      number: epNum,
      title: match?.title || `Episode ${epNum}`,
      thumbnailUrl: match?.thumbnail || info?.banner || cover,
    };
  });

  return {
    id: numericAnilistId(info.id),
    urn: info.id,
    title,
    romaji_title: titleObj.romaji || null,
    english_title: titleObj.english || null,
    native_title: titleObj.native || null,
    description: stripHtml(info?.description || ''),
    poster_path: cover,
    backdrop_path: info?.banner || cover,
    status: info?.status || null,
    format: info?.format || 'TV',
    episodeCount,
    durationMinutes: info?.durationMinutes || 24,
    genres: info?.genres || [],
    studios: info?.studios || [],
    year: info?.year || null,
    season: info?.season || null,
    vote_average: voteAverage,
    score: rawScore || null,
    trailer: info?.trailer || null,
    characters: (info?.characters || []).slice(0, 12),
    recommendations: (info?.recommendations || []).slice(0, 12).map((r) => ({
      id: numericAnilistId(r.id),
      urn: r.id,
      title: r.title?.english || r.title?.romaji || r.title?.userPreferred || 'Untitled',
      poster_path: r.cover?.large || r.cover?.medium || null,
      backdrop_path: r.cover?.large || null,
      year: r.year || null,
      format: r.format || 'TV',
      vote_average: r.score ? Number((r.score / 10).toFixed(1)) : null,
      media_type: 'anime',
    })),
    episodes,
    providers: ANIME_PROVIDERS_LIST,
  };
}

export async function getAnimeEpisodes(id, providerId = 'animeparadise') {
  const urn = toMetaUrn(id);
  const providerEntry = PROVIDER_MAP.get(providerId) || VIDEO_PROVIDERS[0];

  const [info, units] = await Promise.all([
    cached(`meta:info:${urn}`, () => anilistMeta.fetchMediaInfo(urn)).catch(() => null),
    cached(`meta:content:${urn}:${providerEntry.id}`, () =>
      anilistMeta.fetchContentUnits(urn, providerEntry.instance)
    ).catch(() => []),
  ]);

  const streamingEps = Array.isArray(info?.streamingEpisodes) ? info.streamingEpisodes : [];

  if (Array.isArray(units) && units.length > 0) {
    return {
      provider: providerEntry.id,
      episodes: units.map((u, idx) => {
        const epNum = Number(u.number) || idx + 1;
        const fallbackMeta = streamingEps[epNum - 1];
        return {
          id: u.id,
          number: epNum,
          title: u.title || fallbackMeta?.title || `Episode ${epNum}`,
          thumbnailUrl: u.thumbnailUrl || fallbackMeta?.thumbnail || info?.banner || info?.cover?.large || null,
          description: u.description || '',
          isFiller: Boolean(u.isFiller),
          isRecap: Boolean(u.isRecap),
          availableLanguages: u.availableLanguages || ['sub'],
        };
      }),
    };
  }

  const count = Number(info?.episodeCount) || streamingEps.length || 1;
  return {
    provider: providerEntry.id,
    episodes: Array.from({ length: count }, (_, idx) => ({
      id: `${urn}:ep:${idx + 1}`,
      number: idx + 1,
      title: streamingEps[idx]?.title || `Episode ${idx + 1}`,
      thumbnailUrl: streamingEps[idx]?.thumbnail || info?.banner || info?.cover?.large || null,
      description: '',
      isFiller: false,
      isRecap: false,
      availableLanguages: ['sub'],
    })),
  };
}

export function buildProxyUrl(proxyBase, targetUrl, hParam) {
  const parts = [`url=${encodeURIComponent(targetUrl)}`];
  if (hParam) parts.push(`h=${encodeURIComponent(hParam)}`);
  return `${proxyBase}?${parts.join('&')}`;
}

function rewriteHlsManifest(manifest, baseUrl, proxyBase, hParam) {
  const h = hParam ? `&h=${encodeURIComponent(hParam)}` : '';
  const wrap = (uri) => {
    try {
      const abs = new URL(uri, baseUrl).href;
      return `${proxyBase}?url=${encodeURIComponent(abs)}${h}`;
    } catch {
      return uri;
    }
  };

  return manifest
    .split(/\r?\n/)
    .map((line) => {
      const t = line.trim();
      if (!t) return line;
      if (t.startsWith('#')) {
        return t.replace(/URI=(["'])(.*?)\1/g, (_, q, u) => `URI=${q}${wrap(u)}${q}`);
      }
      return wrap(t);
    })
    .join('\n');
}

function proxifyResolvedStream(stream, proxyBase) {
  if (!stream || stream.type !== 'video') return stream;
  return {
    type: 'video',
    streams: (stream.streams || []).map((s) => {
      const hParam =
        s.headers && Object.keys(s.headers).length > 0
          ? Buffer.from(JSON.stringify(s.headers)).toString('base64')
          : undefined;

      const subtitles = (s.subtitles || []).map((t) => ({
        ...t,
        url: proxifySubtitleUrl(proxyBase, t, { headers: s.headers }),
      }));

      return {
        ...s,
        sourceUrl: buildProxyUrl(proxyBase, s.sourceUrl, hParam),
        ...(subtitles.length ? { subtitles } : {}),
      };
    }),
  };
}

async function resolveWithProvider(urn, epNum, providerEntry, language) {
  const cacheKey = `stream:${urn}:${providerEntry.id}:${epNum}:${language}`;
  const raw = await cached(cacheKey, () =>
    anilistMeta.resolveStream(urn, epNum, providerEntry.instance, language)
  );
  if (!raw || raw.type !== 'video' || !Array.isArray(raw.streams) || raw.streams.length === 0) {
    throw new Error(`No video streams returned by ${providerEntry.id}`);
  }
  return { provider: providerEntry.id, label: providerEntry.label, raw };
}

export async function resolveAnimeStream({
  id,
  episode = 1,
  providerId = 'auto',
  language = 'sub',
  proxyBase,
}) {
  const urn = toMetaUrn(id);
  const epNum = Math.max(1, parseFloat(episode) || 1);
  const lang = language === 'dub' || language === 'raw' ? language : 'sub';

  let resolved = null;

  if (providerId && providerId !== 'auto' && PROVIDER_MAP.has(providerId)) {
    const entry = PROVIDER_MAP.get(providerId);
    resolved = await resolveWithProvider(urn, epNum, entry, lang);
  } else {
    // Race the primary providers first so the user gets the fastest working stream
    const primary = VIDEO_PROVIDERS.slice(0, 4);
    try {
      resolved = await Promise.any(
        primary.map((entry) => resolveWithProvider(urn, epNum, entry, lang))
      );
    } catch {
      // Fallback to remaining providers
      for (const entry of VIDEO_PROVIDERS.slice(4)) {
        try {
          resolved = await resolveWithProvider(urn, epNum, entry, lang);
          break;
        } catch {
          // continue trying next provider
        }
      }
    }
  }

  if (!resolved) {
    throw new Error('Could not resolve an anime stream from any provider for this episode.');
  }

  const proxied = proxifyResolvedStream(resolved.raw, proxyBase);
  return {
    provider: resolved.provider,
    providerLabel: resolved.label,
    episode: epNum,
    language: lang,
    streams: proxied.streams || [],
    providers: ANIME_PROVIDERS_LIST,
  };
}

export async function handleAnimeProxy(req, res) {
  const targetUrl = String(req.query.url || '').trim();
  if (!targetUrl) {
    return res.status(400).json({ error: 'Missing param: url' });
  }

  let parsedTarget;
  try {
    parsedTarget = new URL(targetUrl);
    if (!['http:', 'https:'].includes(parsedTarget.protocol)) {
      return res.status(400).json({ error: 'Invalid protocol' });
    }
  } catch {
    return res.status(400).json({ error: 'Invalid url' });
  }

  const hParam = req.query.h ? String(req.query.h) : undefined;
  const upstreamHeaders = {
    Accept: '*/*',
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
    'Accept-Language': 'en-US,en;q=0.9',
    'Accept-Encoding': 'identity',
  };

  if (hParam) {
    try {
      const parsedHeaders = JSON.parse(Buffer.from(hParam, 'base64').toString('utf8'));
      for (const [k, v] of Object.entries(parsedHeaders || {})) {
        const lower = k.toLowerCase();
        if (lower === 'host' || lower === 'connection' || lower === 'content-length' || lower === 'accept-encoding') {
          continue;
        }
        upstreamHeaders[k] = v;
      }
    } catch {
      // Ignore invalid base64 headers
    }
  }

  if (req.headers.range) {
    upstreamHeaders.Range = req.headers.range;
  }

  const abortCtrl = new AbortController();
  req.on('close', () => abortCtrl.abort());

  let upstream;
  try {
    upstream = await fetch(targetUrl, {
      headers: upstreamHeaders,
      redirect: 'follow',
      signal: abortCtrl.signal,
    });
  } catch (err) {
    return res.status(502).json({ error: `Upstream fetch failed: ${err.message}` });
  }

  if (!upstream.ok) {
    const errBody = await upstream.text().catch(() => '');
    return res
      .status(upstream.status === 404 ? 404 : 502)
      .json({ error: `Upstream returned ${upstream.status}: ${errBody.slice(0, 120)}` });
  }

  const ct = upstream.headers.get('content-type') || '';
  const cleanPath = parsedTarget.pathname.toLowerCase();
  const looksLikeHls = ct.toLowerCase().includes('mpegurl') || cleanPath.endsWith('.m3u8');

  const scheme = req.headers['x-forwarded-proto']?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proxyBase = process.env.BACKEND_URL
    ? `${process.env.BACKEND_URL.replace(/\/+$/, '')}/api/anime/proxy`
    : `${scheme}://${host}/api/anime/proxy`;

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (looksLikeHls) {
    const text = await upstream.text();
    if (text.trim().startsWith('#EXTM3U') || looksLikeHls) {
      const rewritten = rewriteHlsManifest(text, targetUrl, proxyBase, hParam);
      res.status(upstream.status);
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.setHeader('Cache-Control', 'no-cache');
      return res.send(rewritten);
    }
  }

  const ctOverride = req.query.ct ? String(req.query.ct) : '';
  if (ctOverride === 'text/vtt' || cleanPath.endsWith('.vtt') || cleanPath.endsWith('.srt')) {
    let subText = await upstream.text();
    if (!subText.trimStart().startsWith('WEBVTT')) {
      subText =
        'WEBVTT\n\n' +
        subText
          .replace(/\r\n/g, '\n')
          .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    }
    res.status(upstream.status);
    res.setHeader('Content-Type', 'text/vtt; charset=utf-8');
    return res.send(subText);
  }

  let contentType = ctOverride || ct || 'application/octet-stream';
  if (!ctOverride && cleanPath.endsWith('.ts') && (ct.startsWith('image/') || (ct.startsWith('text/') && !ct.includes('html')))) {
    contentType = 'video/mp2t';
  }
  if (contentType === 'application/octet-stream' && cleanPath.endsWith('.mp4')) {
    contentType = 'video/mp4';
  }

  res.status(upstream.status);
  res.setHeader('Content-Type', contentType);
  const cl = upstream.headers.get('content-length');
  if (cl) res.setHeader('Content-Length', cl);
  const cr = upstream.headers.get('content-range');
  if (cr) res.setHeader('Content-Range', cr);
  res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');

  if (upstream.body) {
    const readable = Readable.fromWeb(upstream.body);
    readable.on('error', () => {});
    res.on('close', () => readable.destroy());
    readable.pipe(res);
  } else {
    res.end();
  }
}
