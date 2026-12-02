import {
  MangadexProvider,
  MangapillProvider,
  WeebcentralProvider,
} from 'anime-sdk';
import {
  anilistMeta,
  buildProxyUrl,
  cached,
  http,
  numericAnilistId,
  stripHtml,
  toMetaUrn,
} from './animeSdkService.js';

const MANGA_PROVIDERS = [
  { id: 'weebcentral', label: 'WeebCentral', instance: new WeebcentralProvider(http) },
  { id: 'mangapill', label: 'MangaPill', instance: new MangapillProvider(http) },
  { id: 'mangadex', label: 'MangaDex', instance: new MangadexProvider(http) },
];

const PROVIDER_MAP = new Map(MANGA_PROVIDERS.map((p) => [p.id, p]));

export const MANGA_PROVIDERS_LIST = MANGA_PROVIDERS.map(({ id, label }) => ({ id, label }));

function mapMangaCard(item) {
  const titleObj = item?.title || {};
  const title =
    titleObj.english || titleObj.romaji || titleObj.userPreferred || titleObj.native || 'Untitled Manga';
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
    format: item?.format || 'MANGA',
    vote_average: voteAverage,
    score: rawScore || null,
    color: item?.cover?.color || null,
    media_type: 'manga',
  };
}

function normalizeUnits(units, providerId) {
  if (!Array.isArray(units)) return [];

  let filtered = units;
  if (providerId === 'mangadex') {
    const enOnly = units.filter(
      (u) =>
        !Array.isArray(u.availableLanguages) ||
        u.availableLanguages.length === 0 ||
        u.availableLanguages.includes('en') ||
        u.availableLanguages.includes('sub')
    );
    if (enOnly.length > 0) filtered = enOnly;
  }

  // Deduplicate by chapter number keeping first clean match and sort ascending
  const seen = new Set();
  const out = [];
  for (const u of filtered) {
    const num = Number(u.number);
    const key = Number.isFinite(num) ? `n:${num}` : `id:${u.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: u.id,
      number: Number.isFinite(num) ? num : out.length + 1,
      title: u.title || `Chapter ${Number.isFinite(num) ? num : out.length + 1}`,
      airDate: u.airDate || null,
    });
  }

  out.sort((a, b) => a.number - b.number);
  return out;
}

export async function browseManga({
  kind = 'trending',
  q = '',
  page = 1,
  perPage = 24,
  year,
  format,
} = {}) {
  const query = String(q || '').trim();
  if (query) {
    const items = await cached(`meta:search:anilist:${query.toLowerCase()}`, () =>
      anilistMeta.search(query)
    );
    const filtered = (items || [])
      .filter((item) => item.catalogType === 'MANGA')
      .filter((item) => !item.isAdult)
      .filter((item) => (!year ? true : Number(item.year) === Number(year)))
      .filter((item) => (!format ? true : String(item.format || '').toUpperCase() === String(format).toUpperCase()));

    const start = (Math.max(1, Number(page)) - 1) * Number(perPage);
    const paged = filtered.slice(start, start + Number(perPage));
    return {
      results: paged.map(mapMangaCard),
      page: Number(page),
      total_pages: Math.max(1, Math.ceil(filtered.length / Number(perPage))),
      total_results: filtered.length,
    };
  }

  const validKinds = ['trending', 'popular', 'top'];
  const safeKind = validKinds.includes(kind) ? kind : 'trending';
  const safePage = Math.max(1, Number(page) || 1);
  const safePerPage = Math.min(40, Math.max(6, Number(perPage) || 24));
  const safeYear = year ? Number(year) : undefined;
  const safeFormat = format ? String(format).toUpperCase() : undefined;

  const key = `meta:browse:anilist:MANGA:${safeKind}:${safePage}:${safePerPage}:${safeYear || ''}:${safeFormat || ''}`;
  const items = await cached(key, () =>
    anilistMeta.browse(safeKind, {
      catalogType: 'MANGA',
      page: safePage,
      perPage: safePerPage,
      year: safeYear,
      format: safeFormat,
    })
  );

  const mapped = (items || []).filter((item) => !item.isAdult).map(mapMangaCard);
  const hasMore = mapped.length >= safePerPage;

  return {
    results: mapped,
    page: safePage,
    total_pages: hasMore ? safePage + 5 : safePage,
    total_results: hasMore ? (safePage + 1) * safePerPage : (safePage - 1) * safePerPage + mapped.length,
  };
}

export async function getMangaInfo(id) {
  const urn = toMetaUrn(id);
  const info = await cached(`meta:info:${urn}`, () => anilistMeta.fetchMediaInfo(urn));

  const titleObj = info?.title || {};
  const title =
    titleObj.english || titleObj.romaji || titleObj.userPreferred || titleObj.native || 'Untitled Manga';
  const cover = info?.cover?.large || info?.cover?.medium || null;
  const rawScore = Number(info?.score);
  const voteAverage = Number.isFinite(rawScore) && rawScore > 0 ? Number((rawScore / 10).toFixed(1)) : null;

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
    format: info?.format || 'MANGA',
    chapterCount: info?.chapterCount || null,
    genres: info?.genres || [],
    year: info?.year || null,
    vote_average: voteAverage,
    score: rawScore || null,
    characters: (info?.characters || []).slice(0, 12),
    recommendations: (info?.recommendations || [])
      .filter((r) => !r.catalogType || r.catalogType === 'MANGA')
      .slice(0, 12)
      .map((r) => ({
        id: numericAnilistId(r.id),
        urn: r.id,
        title: r.title?.english || r.title?.romaji || r.title?.userPreferred || 'Untitled',
        poster_path: r.cover?.large || r.cover?.medium || null,
        backdrop_path: r.cover?.large || null,
        year: r.year || null,
        format: r.format || 'MANGA',
        vote_average: r.score ? Number((r.score / 10).toFixed(1)) : null,
        media_type: 'manga',
      })),
    providers: MANGA_PROVIDERS_LIST,
  };
}

async function fetchUnitsFromProvider(urn, providerEntry) {
  const rawUnits = await cached(`meta:content:${urn}:${providerEntry.id}`, () =>
    anilistMeta.fetchContentUnits(urn, providerEntry.instance)
  );
  const chapters = normalizeUnits(rawUnits, providerEntry.id);
  if (chapters.length === 0) {
    throw new Error(`No chapters found on ${providerEntry.id}`);
  }
  return {
    provider: providerEntry.id,
    providerLabel: providerEntry.label,
    chapters,
  };
}

export async function getMangaChapters(id, providerId = 'auto') {
  const urn = toMetaUrn(id);

  if (providerId && providerId !== 'auto' && PROVIDER_MAP.has(providerId)) {
    return fetchUnitsFromProvider(urn, PROVIDER_MAP.get(providerId));
  }

  try {
    return await Promise.any(
      MANGA_PROVIDERS.slice(0, 2).map((entry) => fetchUnitsFromProvider(urn, entry))
    );
  } catch {
    return fetchUnitsFromProvider(urn, MANGA_PROVIDERS[2]);
  }
}

function proxifyMangaPages(pages, proxyBase) {
  const headers = pages?.headers;
  const hParam =
    headers && Object.keys(headers).length > 0
      ? Buffer.from(JSON.stringify(headers)).toString('base64')
      : undefined;

  return (pages?.imageUrls || []).map((url) => buildProxyUrl(proxyBase, url, hParam));
}

async function resolveFromProvider(urn, chNum, unitId, providerEntry) {
  let raw;
  if (unitId) {
    raw = await cached(`manga:pages:${providerEntry.id}:${unitId}`, () =>
      providerEntry.instance.resolveStream(unitId)
    );
  } else {
    raw = await cached(`manga:pages:${urn}:${providerEntry.id}:${chNum}`, () =>
      anilistMeta.resolveStream(urn, chNum, providerEntry.instance)
    );
  }

  if (!raw || raw.type !== 'manga' || !Array.isArray(raw.pages?.imageUrls) || raw.pages.imageUrls.length === 0) {
    throw new Error(`No manga pages returned by ${providerEntry.id}`);
  }

  return {
    provider: providerEntry.id,
    providerLabel: providerEntry.label,
    pages: raw.pages,
  };
}

export async function resolveMangaChapter({
  id,
  chapter = 1,
  unitId = '',
  providerId = 'auto',
  proxyBase,
}) {
  const urn = toMetaUrn(id);
  const chNum = Math.max(0, parseFloat(chapter) || 1);

  let resolved = null;
  if (providerId && providerId !== 'auto' && PROVIDER_MAP.has(providerId)) {
    resolved = await resolveFromProvider(urn, chNum, unitId, PROVIDER_MAP.get(providerId));
  } else {
    try {
      resolved = await Promise.any(
        MANGA_PROVIDERS.slice(0, 2).map((entry) => resolveFromProvider(urn, chNum, '', entry))
      );
    } catch {
      resolved = await resolveFromProvider(urn, chNum, '', MANGA_PROVIDERS[2]);
    }
  }

  return {
    provider: resolved.provider,
    providerLabel: resolved.providerLabel,
    chapter: chNum,
    imageUrls: proxifyMangaPages(resolved.pages, proxyBase),
    providers: MANGA_PROVIDERS_LIST,
  };
}
