import MovieGridCard from './MovieGridCard.jsx';
import ScrollArrows from './ScrollArrows.jsx';
import { useHorizontalScroll } from '../hooks/useHorizontalScroll.js';
import { useProgress } from '../context/ProgressContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useTvMode } from '../lib/tvMode.js';

export default function Row({ title, movies, kind = 'movie' }) {
  const { getProgress } = useProgress();
  const { cardStyle } = usePreferences() || {};
  const tvMode = useTvMode();
  const isLandscape = cardStyle === 'backdrops';
  const visibleMovies = tvMode ? (movies || []).slice(0, 12) : movies;
  const { railRef, canScrollLeft, canScrollRight, scroll, handleFocusCapture } = useHorizontalScroll([visibleMovies, isLandscape]);

  if (!visibleMovies?.length) return null;

  return (
    <section className={tvMode ? 'mb-6' : 'mb-8 sm:mb-12'}>
      <div className="mx-auto mb-3 sm:mb-4 flex max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] items-center justify-between gap-4 px-4 sm:px-10 md:px-16 tv:px-24">
        <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl 3xl:text-2xl">{title}</h2>
        <ScrollArrows
          size="sm"
          canScrollLeft={canScrollLeft}
          canScrollRight={canScrollRight}
          onScroll={(dir) => scroll(dir, isLandscape ? 900 : 700)}
        />
      </div>

      <div
        ref={railRef}
        onFocusCapture={handleFocusCapture}
        className="premium-row-scroll row-scroll mx-auto flex max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] gap-3 sm:gap-4 overflow-x-auto px-4 sm:px-10 md:px-16 tv:px-24"
        style={
          tvMode
            ? {
                paddingTop: '0.5rem',
                paddingBottom: '0.75rem',
                overflowY: 'visible',
              }
            : {
                paddingTop: isLandscape ? '6.5rem' : '5rem',
                paddingBottom: isLandscape ? '7rem' : '5rem',
                marginTop: isLandscape ? '-6.5rem' : '-5rem',
                marginBottom: isLandscape ? '-7rem' : '-5rem',
                overflowY: 'visible',
              }
        }
      >
        {visibleMovies.map((movie, index) => {
          const mediaType =
            movie?.media_type === 'tv'
              ? 'tv'
              : movie?.media_type === 'movie'
                ? 'movie'
                : kind === 'tv'
                  ? 'tv'
                  : 'movie';
          const progress = getProgress(movie.id, mediaType);
          const baseBadges = [];
          if (/trending/i.test(title) && index < 10) baseBadges.push(`Top ${index + 1}`);
          if (/upcoming|release/i.test(title) && index < 8) baseBadges.push('Recently Added');
          if (/watched/i.test(title)) baseBadges.push('Watch Now');
          if (kind === 'tv' && index % 5 === 0) baseBadges.push('New Episode');
          if (baseBadges.length === 0) baseBadges.push(index < 6 ? 'Trending' : 'Watch Now');
          const cardMovie =
            Array.isArray(movie?.badges) && movie.badges.length > 0
              ? movie
              : { ...movie, rank: index + 1, badges: baseBadges.slice(0, 2) };
          return (
            <div
              key={`${movie.id}-${title}`}
              className={`group/item relative z-[1] shrink-0 snap-start ${
                tvMode ? '' : 'transition-all hover:z-[99] focus-within:z-[99]'
              } ${
                isLandscape
                  ? tvMode
                    ? 'w-[250px] sm:w-[290px]'
                    : 'w-[250px] sm:w-[340px] md:w-[380px] lg:w-[420px] 3xl:w-[480px] tv:w-[540px]'
                  : tvMode
                    ? 'w-[155px] sm:w-[178px] md:w-[195px]'
                    : 'w-[140px] sm:w-[176px] md:w-[192px] 3xl:w-[230px] tv:w-[260px]'
              }`}
            >
              <MovieGridCard
                movie={cardMovie}
                kind={mediaType}
                progress={progress?.progress_percent}
                completed={progress?.completed}
                enablePreview={!tvMode}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
