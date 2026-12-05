import { useState } from 'react';
import { Link } from 'react-router-dom';

export default function TvMediaCard({ item, kind = 'movie', progress = 0, completed = false }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!item?.id) return null;

  const mediaType =
    item?.media_type === 'tv'
      ? 'tv'
      : item?.media_type === 'anime'
        ? 'anime'
        : item?.media_type === 'movie'
          ? 'movie'
          : kind === 'tv'
            ? 'tv'
            : kind === 'anime'
              ? 'anime'
              : 'movie';

  const watchHref =
    mediaType === 'anime'
      ? `/anime/watch/${item.id}?ep=1`
      : mediaType === 'tv'
        ? `/watch/${item.id}?type=tv&season=1&episode=1`
        : `/watch/${item.id}`;

  const title = item.title || item.name || 'Untitled';
  const imgSrc = item.backdrop_path || item.poster_path || '';
  const year = String(item.release_date || item.first_air_date || '').slice(0, 4);
  const rating = Number.isFinite(Number(item.vote_average)) && Number(item.vote_average) > 0
    ? Number(item.vote_average).toFixed(1)
    : null;
  const pct = Math.max(0, Math.min(100, Math.round(Number(progress || 0))));

  return (
    <Link
      to={watchHref}
      className="group block w-full overflow-hidden rounded-xl border border-white/15 bg-zinc-900 text-left focus:outline-none"
      style={{ display: 'block', width: '100%', backgroundColor: '#12141c', textDecoration: 'none' }}
    >
      {/* Universal 16:9 ratio wrapper (works on all Smart TVs including Chrome 47) */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: 0,
          paddingBottom: '56.25%',
          overflow: 'hidden',
          backgroundColor: '#18181b',
        }}
      >
        {imgSrc && !imgFailed ? (
          <img
            src={imgSrc}
            alt={title}
            onError={() => setImgFailed(true)}
            loading="lazy"
            decoding="async"
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
        ) : (
          <div
            className="flex items-center justify-center p-2 text-center text-xs font-bold text-zinc-400"
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              width: '100%',
              height: '100%',
            }}
          >
            {title}
          </div>
        )}

        {/* Top badges */}
        <div
          className="pointer-events-none flex items-center justify-between p-2"
          style={{ position: 'absolute', top: 0, right: 0, left: 0 }}
        >
          <span
            className="rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white"
            style={{ backgroundColor: 'rgba(0,0,0,0.78)', color: '#ffffff' }}
          >
            {mediaType === 'tv' ? 'SERIES' : mediaType === 'anime' ? 'ANIME' : 'FILM'}
          </span>
          {rating && (
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: 'rgba(0,0,0,0.78)', color: '#56cfe1' }}
            >
              ★ {rating}
            </span>
          )}
        </div>

        {/* Bottom Play indicator & progress */}
        <div
          className="pointer-events-none flex items-end justify-between p-2"
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            left: 0,
            background: 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, transparent 100%)',
          }}
        >
          <span
            className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-black"
            style={{ backgroundColor: '#e50914', color: '#ffffff' }}
          >
            ▶ Play
          </span>
          {year && (
            <span className="text-[10px] font-semibold" style={{ color: '#d4d4d8' }}>
              {year}
            </span>
          )}
        </div>

        {!completed && pct > 0 && (
          <div
            style={{
              position: 'absolute',
              right: 0,
              bottom: 0,
              left: 0,
              height: '3px',
              backgroundColor: 'rgba(255,255,255,0.2)',
            }}
          >
            <div style={{ width: `${pct}%`, height: '100%', backgroundColor: '#e50914' }} />
          </div>
        )}
      </div>

      {/* Crisp Title Bar Below Image */}
      <div className="px-2.5 py-2" style={{ backgroundColor: '#12141c' }}>
        <p
          className="line-clamp-1 text-xs font-extrabold text-white"
          style={{ color: '#ffffff' }}
        >
          {title}
        </p>
      </div>
    </Link>
  );
}
