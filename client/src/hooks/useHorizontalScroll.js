import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Shared horizontal rail scroll state, smooth scrolling, and TV/keyboard focus auto-centering.
 */
export function useHorizontalScroll(deps = []) {
  const railRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
  }, []);

  useEffect(() => {
    checkScroll();
    const el = railRef.current;
    if (!el) return undefined;
    el.addEventListener('scroll', checkScroll, { passive: true });
    window.addEventListener('resize', checkScroll);
    return () => {
      el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkScroll, ...deps]);

  const scroll = useCallback((direction, fallbackDistance = 720) => {
    const el = railRef.current;
    if (!el) return;
    const distance = el.clientWidth ? Math.max(320, Math.round(el.clientWidth * 0.8)) : fallbackDistance;
    const offset = direction * distance;
    try {
      el.scrollBy({ left: offset, behavior: 'smooth' });
    } catch {
      el.scrollLeft += offset;
    }
  }, []);

  const handleFocusCapture = useCallback((event) => {
    const target = event.target;
    if (!target || typeof target.scrollIntoView !== 'function') return;
    try {
      target.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    } catch {
      // Fallback for older Smart TV browsers that reject scrollIntoView options object
      try {
        target.scrollIntoView(false);
      } catch {
        // Ignore if unsupported
      }
    }
  }, []);

  return {
    railRef,
    canScrollLeft,
    canScrollRight,
    scroll,
    handleFocusCapture,
  };
}
