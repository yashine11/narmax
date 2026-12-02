import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { recordRoute } from '../hooks/useSmartBack.js';

export default function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    recordRoute(`${pathname}${search}`);
    window.scrollTo(0, 0);
  }, [pathname, search]);

  return null;
}
