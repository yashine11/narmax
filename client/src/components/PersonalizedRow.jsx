import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Row from './Row.jsx';

export default function PersonalizedRow({ kind = 'movie', title = 'Picked For You' }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);

  const load = useCallback(() => {
    if (!user?.onboarding_completed) {
      setItems([]);
      return;
    }
    api
      .get('/api/user/recommendations')
      .then((res) => {
        const list = kind === 'tv' ? res.data?.tv : res.data?.movies;
        setItems(Array.isArray(list) ? list : []);
      })
      .catch(() => {});
  }, [kind, user?.onboarding_completed]);

  useEffect(() => {
    load();
    window.addEventListener('narmax:taste-updated', load);
    return () => window.removeEventListener('narmax:taste-updated', load);
  }, [load]);

  if (!items.length) return null;

  return <Row title={title} movies={items} kind={kind} />;
}
