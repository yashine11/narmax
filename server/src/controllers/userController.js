import bcrypt from 'bcryptjs';
import {
  findUserById,
  saveUserOnboarding,
  serializeUser,
  updateProfile,
  updateUserPassword,
} from '../models/userModel.js';
import { ensureMovieFromTmdb, getMovieByTmdbId } from '../models/movieModel.js';
import * as favorites from '../models/favoriteModel.js';
import * as history from '../models/watchHistoryModel.js';
import {
  discoverMovies,
  discoverTv,
  getMovieRecommendations,
  getPopularMovies,
  getTrendingTv,
  getTvRecommendations,
  searchMovies,
  searchTv,
} from '../services/tmdbService.js';

const IMG_W342 = process.env.IMG_W342 || 'https://image.tmdb.org/t/p/w342';
const IMG_W1280 = process.env.IMG_W1280 || 'https://image.tmdb.org/t/p/w1280';

const CURATED_TASTE_GENRES = [
  { id: 28, tvGenreId: 10759, name: 'Action' },
  { id: 12, tvGenreId: 10759, name: 'Adventure' },
  { id: 35, tvGenreId: 35, name: 'Comedy' },
  { id: 18, tvGenreId: 18, name: 'Drama' },
  { id: 878, tvGenreId: 10765, name: 'Sci-Fi' },
  { id: 14, tvGenreId: 10765, name: 'Fantasy' },
  { id: 53, tvGenreId: 80, name: 'Thriller' },
  { id: 27, tvGenreId: 9648, name: 'Horror' },
  { id: 80, tvGenreId: 80, name: 'Crime' },
  { id: 10749, tvGenreId: 18, name: 'Romance' },
  { id: 16, tvGenreId: 16, name: 'Animation' },
  { id: 9648, tvGenreId: 9648, name: 'Mystery' },
  { id: 10751, tvGenreId: 10751, name: 'Family' },
  { id: 99, tvGenreId: 99, name: 'Documentary' },
];

const MOVIE_TO_TV_GENRE = new Map(CURATED_TASTE_GENRES.map((g) => [g.id, g.tvGenreId]));

function mapTasteItem(item, mediaType) {
  const isTv = mediaType === 'tv';
  return {
    id: item.id,
    title: isTv ? item.name || item.title : item.title || item.name,
    overview: item.overview || '',
    poster_path: item.poster_path ? `${IMG_W342}${item.poster_path}` : null,
    backdrop_path: item.backdrop_path ? `${IMG_W1280}${item.backdrop_path}` : null,
    vote_average: item.vote_average ?? null,
    genre_ids: item.genre_ids || [],
    release_date: isTv ? item.first_air_date || null : item.release_date || null,
    media_type: isTv ? 'tv' : 'movie',
  };
}

function dedupeById(list) {
  const seen = new Set();
  return list.filter((item) => {
    if (!item?.id || !item?.poster_path) return false;
    const key = `${item.media_type}:${item.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function me(req, res) {
  const user = await findUserById(req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  return res.json(serializeUser(user));
}

export async function updateMe(req, res) {
  try {
    const { username } = req.body;
    let avatar = undefined;
    if (req.file) {
      avatar = `/uploads/${req.file.filename}`;
    }
    const user = await updateProfile(req.user.id, { username, avatar });
    return res.json(serializeUser(user));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: 'Profile update failed' });
  }
}

export async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new passwords are required' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters' });
    }

    const user = await findUserById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const valid = await bcrypt.compare(String(currentPassword), user.password);
    if (!valid) return res.status(401).json({ message: 'Current password is incorrect' });

    const nextHash = await bcrypt.hash(String(newPassword), 12);
    await updateUserPassword(req.user.id, nextHash);
    return res.json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: 'Password update failed' });
  }
}

export async function listFavorites(req, res) {
  const rows = await favorites.listFavorites(req.user.id);
  return res.json({ favorites: rows });
}

export async function addFavorite(req, res) {
  const tmdbId = Number(req.body.tmdbId);
  if (!tmdbId) return res.status(400).json({ message: 'tmdbId required' });

  const body = req.body;
  const mediaType = body.media_type === 'tv' ? 'tv' : 'movie';
  const movie = await ensureMovieFromTmdb({
    tmdb_id: tmdbId,
    title: body.title || `TMDB ${tmdbId}`,
    description: body.overview || '',
    category: body.category || '',
    image: body.poster_path || '',
    rating: body.vote_average ?? 0,
    media_type: mediaType,
  });

  await favorites.addFavorite(req.user.id, movie.id);
  return res.json({ ok: true, movieId: movie.id });
}

export async function removeFavorite(req, res) {
  const movieId = Number(req.params.movieId);
  if (!movieId) return res.status(400).json({ message: 'Invalid movie id' });
  await favorites.removeFavorite(req.user.id, movieId);
  return res.json({ ok: true });
}

export async function favoriteStatus(req, res) {
  const tmdbId = Number(req.query.tmdbId);
  if (!tmdbId) return res.status(400).json({ message: 'tmdbId required' });
  const mediaType = req.query.type === 'tv' ? 'tv' : 'movie';
  const m = await getMovieByTmdbId(tmdbId, mediaType);
  if (!m) return res.json({ inList: false, movieId: null });
  const inList = await favorites.isFavorite(req.user.id, m.id);
  return res.json({
    inList,
    movieId: m.id,
  });
}

export async function onboardingOptions(req, res) {
  try {
    const step = String(req.query.step || 'genres').toLowerCase();
    if (step === 'genres') {
      return res.json({ genres: CURATED_TASTE_GENRES });
    }

    const q = String(req.query.q || '').trim();
    const rawGenres = String(req.query.genres || '')
      .split(',')
      .map((v) => Number(v.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);

    if (step === 'movies') {
      const pages = q
        ? await Promise.all([searchMovies(q, 1), searchMovies(q, 2)])
        : await Promise.all([
            discoverMovies({ genreIds: rawGenres, genrePipe: true, voteCountGte: 250, page: 1 }),
            rawGenres.length
              ? discoverMovies({ genreIds: rawGenres, genrePipe: true, voteCountGte: 250, page: 2 })
              : getPopularMovies(1),
            discoverMovies({ genreIds: rawGenres, genrePipe: true, voteCountGte: 250, page: 3 }),
          ]);
      const items = dedupeById(
        pages.flatMap((p) => (p.results || []).map((m) => mapTasteItem(m, 'movie')))
      ).slice(0, 36);
      return res.json({ items });
    }

    if (step === 'tv') {
      const tvGenreIds = Array.from(
        new Set(rawGenres.map((id) => MOVIE_TO_TV_GENRE.get(id) || id).filter(Boolean))
      );
      const pages = q
        ? await Promise.all([searchTv(q, 1), searchTv(q, 2)])
        : await Promise.all([
            discoverTv({ genreIds: tvGenreIds, genrePipe: true, voteCountGte: 120, page: 1 }),
            tvGenreIds.length
              ? discoverTv({ genreIds: tvGenreIds, genrePipe: true, voteCountGte: 120, page: 2 })
              : getTrendingTv(1),
            discoverTv({ genreIds: tvGenreIds, genrePipe: true, voteCountGte: 120, page: 3 }),
          ]);
      const items = dedupeById(
        pages.flatMap((p) => (p.results || []).map((t) => mapTasteItem(t, 'tv')))
      ).slice(0, 36);
      return res.json({ items });
    }

    return res.status(400).json({ message: 'Invalid onboarding step' });
  } catch (e) {
    console.error('onboardingOptions error:', e);
    return res.status(502).json({ message: e.message || 'Failed to load onboarding options' });
  }
}

export async function submitOnboarding(req, res) {
  try {
    const cleanIds = (arr) =>
      Array.from(
        new Set(
          (Array.isArray(arr) ? arr : [])
            .map((v) => Number(v))
            .filter((n) => Number.isFinite(n) && n > 0)
        )
      );

    const genres = cleanIds(req.body?.genres);
    const movieIds = cleanIds(req.body?.movieIds);
    const tvIds = cleanIds(req.body?.tvIds);

    if (genres.length < 4 || movieIds.length < 4 || tvIds.length < 4) {
      return res.status(400).json({
        message: 'Please choose 4 categories, 4 movies, and 4 TV shows.',
      });
    }

    const updated = await saveUserOnboarding(req.user.id, {
      genres: genres.slice(0, 4),
      movieIds: movieIds.slice(0, 4),
      tvIds: tvIds.slice(0, 4),
    });

    return res.json({ ok: true, user: serializeUser(updated) });
  } catch (e) {
    console.error('submitOnboarding error:', e);
    return res.status(500).json({ message: 'Could not save your preferences' });
  }
}

export async function buildPersonalizedRecommendations(dbUser) {
  const serialized = serializeUser(dbUser);
  const { genres, movieIds, tvIds } = serialized?.taste_profile || {};
  if (!genres?.length && !movieIds?.length && !tvIds?.length) {
    return { movies: [], tv: [], mixed: [], preferredGenreIds: [] };
  }

  const pickedMovieSet = new Set(movieIds);
  const pickedTvSet = new Set(tvIds);
  const tvGenreIds = Array.from(
    new Set(genres.map((id) => MOVIE_TO_TV_GENRE.get(id) || id).filter(Boolean))
  );

  const [movieRecsRaw, tvRecsRaw, genreMoviesRaw, genreTvRaw] = await Promise.all([
    Promise.all(
      movieIds.slice(0, 4).map((id) => getMovieRecommendations(id, 1).catch(() => ({ results: [] })))
    ),
    Promise.all(
      tvIds.slice(0, 4).map((id) => getTvRecommendations(id, 1).catch(() => ({ results: [] })))
    ),
    genres.length
      ? discoverMovies({ genreIds: genres, genrePipe: true, voteCountGte: 200, page: 1 }).catch(() => ({ results: [] }))
      : Promise.resolve({ results: [] }),
    tvGenreIds.length
      ? discoverTv({ genreIds: tvGenreIds, genrePipe: true, voteCountGte: 100, page: 1 }).catch(() => ({ results: [] }))
      : Promise.resolve({ results: [] }),
  ]);

  const movies = dedupeById([
    ...movieRecsRaw.flatMap((r) => (r.results || []).slice(0, 6).map((m) => mapTasteItem(m, 'movie'))),
    ...(genreMoviesRaw.results || []).map((m) => mapTasteItem(m, 'movie')),
  ]).filter((m) => !pickedMovieSet.has(m.id)).slice(0, 24);

  const tv = dedupeById([
    ...tvRecsRaw.flatMap((r) => (r.results || []).slice(0, 6).map((t) => mapTasteItem(t, 'tv'))),
    ...(genreTvRaw.results || []).map((t) => mapTasteItem(t, 'tv')),
  ]).filter((t) => !pickedTvSet.has(t.id)).slice(0, 24);

  const mixed = [];
  const maxLen = Math.max(movies.length, tv.length);
  for (let i = 0; i < maxLen && mixed.length < 24; i += 1) {
    if (movies[i]) mixed.push(movies[i]);
    if (tv[i] && mixed.length < 24) mixed.push(tv[i]);
  }

  return { movies, tv, mixed, preferredGenreIds: genres };
}

export async function recommendations(req, res) {
  try {
    const dbUser = await findUserById(req.user.id);
    if (!dbUser) return res.status(404).json({ message: 'User not found' });
    const data = await buildPersonalizedRecommendations(dbUser);
    return res.json(data);
  } catch (e) {
    console.error('recommendations error:', e);
    return res.status(502).json({ message: 'Failed to load recommendations' });
  }
}

