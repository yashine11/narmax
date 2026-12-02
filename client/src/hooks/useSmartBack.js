import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const MAX_STACK = 30;
const routeStack = [];

function isPlaybackRoute(path = '') {
  return (
    path.startsWith('/watch/') ||
    path.startsWith('/anime/watch/') ||
    path.startsWith('/manga/read/') ||
    path.startsWith('/kids/watch/')
  );
}

export function recordRoute(fullPath) {
  if (!fullPath) return;
  if (routeStack[routeStack.length - 1] !== fullPath) {
    routeStack.push(fullPath);
    if (routeStack.length > MAX_STACK) {
      routeStack.shift();
    }
  }
}

export function getFallbackRoute(pathname = '/') {
  if (pathname.startsWith('/anime/watch/')) {
    const id = pathname.split('/')[3];
    return id ? `/anime/${id}` : '/anime';
  }
  if (pathname.startsWith('/anime/')) return '/anime';
  if (pathname.startsWith('/manga/read/')) {
    const id = pathname.split('/')[3];
    return id ? `/manga/${id}` : '/manga';
  }
  if (pathname.startsWith('/manga/')) return '/manga';
  if (pathname.startsWith('/movie/')) return '/movies';
  if (pathname.startsWith('/tv/')) return '/tv';
  if (pathname.startsWith('/news/')) return '/news';
  if (pathname.startsWith('/kids/')) return '/kids/browse';
  return '/';
}

/**
 * Smart in-app Back navigation:
 * - Never leaves the user stranded when opening a URL directly (history idx === 0).
 * - Prevents back loops between detail pages and video players / manga readers.
 */
export function useSmartBack() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  return useCallback(() => {
    const currentFull = `${pathname}${search}`;
    const currentIsPlayback = isPlaybackRoute(pathname);
    const fallback = getFallbackRoute(pathname);

    // Search backwards through our recorded in-app stack
    for (let i = routeStack.length - 2; i >= 0; i--) {
      const candidate = routeStack[i];
      if (!candidate || candidate === currentFull) continue;
      if (!currentIsPlayback && isPlaybackRoute(candidate)) {
        // Skip player/reader entries when navigating back from a detail page
        continue;
      }

      const routerIdx = typeof window !== 'undefined' ? window.history.state?.idx : 0;
      if (i === routeStack.length - 2 && typeof routerIdx === 'number' && routerIdx > 0) {
        navigate(-1);
        return;
      }

      navigate(candidate);
      return;
    }

    navigate(fallback);
  }, [navigate, pathname, search]);
}
