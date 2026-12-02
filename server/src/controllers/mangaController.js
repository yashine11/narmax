import * as mangaSdkService from '../services/mangaSdkService.js';

function resolveProxyBase(req) {
  if (process.env.BACKEND_URL) {
    return `${process.env.BACKEND_URL.replace(/\/+$/, '')}/api/anime/proxy`;
  }
  const scheme = req.headers['x-forwarded-proto']?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return `${scheme}://${host}/api/anime/proxy`;
}

export async function browse(req, res) {
  try {
    const { kind, q, page, perPage, year, format } = req.query;
    const data = await mangaSdkService.browseManga({
      kind,
      q,
      page,
      perPage,
      year,
      format,
    });
    res.set('Cache-Control', 'public, max-age=120, s-maxage=300, stale-while-revalidate=600');
    return res.json(data);
  } catch (err) {
    console.error('manga browse error:', err.message);
    return res.status(502).json({ message: 'Failed to load manga catalog', error: err.message });
  }
}

export async function info(req, res) {
  try {
    const { id } = req.params;
    const data = await mangaSdkService.getMangaInfo(id);
    res.set('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1200');
    return res.json(data);
  } catch (err) {
    console.error('manga info error:', err.message);
    return res.status(502).json({ message: 'Failed to load manga details', error: err.message });
  }
}

export async function chapters(req, res) {
  try {
    const { id } = req.params;
    const { provider = 'auto' } = req.query;
    const data = await mangaSdkService.getMangaChapters(id, provider);
    return res.json(data);
  } catch (err) {
    console.error('manga chapters error:', err.message);
    return res.status(502).json({ message: err.message || 'Failed to load chapters' });
  }
}

export async function read(req, res) {
  try {
    const { id, chapter = 1, unitId = '', provider = 'auto' } = req.query;
    if (!id) {
      return res.status(400).json({ message: 'Missing manga id' });
    }
    const proxyBase = resolveProxyBase(req);
    const data = await mangaSdkService.resolveMangaChapter({
      id,
      chapter,
      unitId,
      providerId: provider,
      proxyBase,
    });
    return res.json(data);
  } catch (err) {
    console.error('manga read error:', err.message);
    return res.status(502).json({ message: err.message || 'Could not resolve manga chapter' });
  }
}
