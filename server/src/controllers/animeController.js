import * as animeSdkService from '../services/animeSdkService.js';

function resolveProxyBase(req) {
  if (process.env.BACKEND_URL) {
    return `${process.env.BACKEND_URL.replace(/\/+$/, '')}/api/anime/proxy`;
  }
  const scheme = req.headers['x-forwarded-proto']?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return `${scheme}://${host}/api/anime/proxy`;
}

export async function hub(_req, res) {
  try {
    const data = await animeSdkService.getAnimeHub();
    res.set('Cache-Control', 'public, max-age=120, s-maxage=300, stale-while-revalidate=600');
    return res.json(data);
  } catch (err) {
    console.error('anime hub error:', err.message);
    return res.status(502).json({ message: 'Failed to load anime hub', error: err.message });
  }
}

export async function browse(req, res) {
  try {
    const { kind, q, page, perPage, season, year, format } = req.query;
    const data = await animeSdkService.browseAnime({
      kind,
      q,
      page,
      perPage,
      season,
      year,
      format,
    });
    res.set('Cache-Control', 'public, max-age=120, s-maxage=300, stale-while-revalidate=600');
    return res.json(data);
  } catch (err) {
    console.error('anime browse error:', err.message);
    return res.status(502).json({ message: 'Failed to load anime catalog', error: err.message });
  }
}

export async function info(req, res) {
  try {
    const { id } = req.params;
    const data = await animeSdkService.getAnimeInfo(id);
    res.set('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1200');
    return res.json(data);
  } catch (err) {
    console.error('anime info error:', err.message);
    return res.status(502).json({ message: 'Failed to load anime details', error: err.message });
  }
}

export async function episodes(req, res) {
  try {
    const { id } = req.params;
    const { provider } = req.query;
    const data = await animeSdkService.getAnimeEpisodes(id, provider);
    return res.json(data);
  } catch (err) {
    console.error('anime episodes error:', err.message);
    return res.status(502).json({ message: 'Failed to load episodes', error: err.message });
  }
}

export async function stream(req, res) {
  try {
    const { id, episode = 1, provider = 'auto', language = 'sub' } = req.query;
    if (!id) {
      return res.status(400).json({ message: 'Missing anime id' });
    }
    const proxyBase = resolveProxyBase(req);
    const data = await animeSdkService.resolveAnimeStream({
      id,
      episode,
      providerId: provider,
      language,
      proxyBase,
    });
    return res.json(data);
  } catch (err) {
    console.error('anime stream error:', err.message);
    return res.status(502).json({ message: err.message || 'Could not resolve anime stream' });
  }
}

export async function proxy(req, res) {
  return animeSdkService.handleAnimeProxy(req, res);
}
