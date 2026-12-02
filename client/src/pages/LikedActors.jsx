import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function LikedActors() {
  const { user, loading: authLoading } = useAuth();
  const [actors, setActors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    api
      .get('/api/cast/liked')
      .then((r) => setActors(r.data.cast || []))
      .catch(() => toast.error('Could not load liked actors'))
      .finally(() => setLoading(false));
  }, [user]);

  const unfollowActor = async (castId, name) => {
    try {
      await api.post('/api/cast/toggle', { cast_id: castId, name: name || 'Actor' });
      setActors((prev) => prev.filter((c) => c.cast_id !== castId));
      toast.success('Removed from Liked Actors');
    } catch {
      toast.error('Failed to update');
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-narmax-red border-t-transparent" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen bg-black px-4 pb-24 pt-20 sm:px-8 sm:pt-24 tv:px-24">
      <Helmet>
        <title>Liked Actors — NARMAX</title>
        <meta name="description" content="View and manage the actors and creators you follow on NARMAX." />
      </Helmet>

      <div className="mx-auto max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-narmax-cyan">Your Collection</p>
            <h1 className="mt-2 text-2xl font-black text-white sm:text-4xl 3xl:text-5xl">Liked Actors</h1>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] p-1">
            <Link
              to="/my-list"
              className="rounded-full px-4 py-1.5 text-xs font-bold text-zinc-300 transition hover:text-white"
            >
              My List
            </Link>
            <span className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-black shadow">
              Liked Actors ({actors.length})
            </span>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 3xl:grid-cols-8">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center gap-3">
                <div className="aspect-square w-full skeleton rounded-full" />
                <div className="h-3 w-2/3 skeleton rounded" />
              </div>
            ))}
          </div>
        ) : actors.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-white/[0.02] px-6 py-24 text-center">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mb-5 h-14 w-14 text-zinc-600" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <h2 className="mb-2 text-xl font-black text-white">No liked actors yet</h2>
            <p className="max-w-sm text-sm text-zinc-400">
              Open any movie or show, click on a cast member, and tap Follow to see them here.
            </p>
            <Link
              to="/"
              className="mt-8 rounded-full bg-narmax-cyan px-6 py-3 text-sm font-bold text-black transition hover:bg-cyan-300"
            >
              Discover Movies &amp; Cast
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 3xl:grid-cols-8">
            {actors.map((cast) => (
              <div
                key={cast.id || cast.cast_id}
                className="group relative flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.02] p-4 transition hover:border-narmax-cyan/50 hover:bg-white/[0.05]"
              >
                <Link
                  to={`/person/${cast.cast_id}`}
                  className="block aspect-square w-full overflow-hidden rounded-full border-2 border-white/15 bg-zinc-900 transition group-hover:border-narmax-cyan"
                >
                  <img
                    src={cast.profile_path ? `https://image.tmdb.org/t/p/w300${cast.profile_path}` : '/uploads/default-avatar.svg'}
                    alt={cast.name}
                    onError={(e) => {
                      e.currentTarget.src = '/uploads/default-avatar.svg';
                    }}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                </Link>

                <button
                  type="button"
                  onClick={() => unfollowActor(cast.cast_id, cast.name)}
                  title="Unfollow actor"
                  aria-label={`Unfollow ${cast.name}`}
                  className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/75 text-narmax-red transition hover:bg-narmax-red hover:text-white focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                    <path d="m9.653 16.915-.005-.003-.019-.01a20.759 20.759 0 0 1-1.162-.682 22.045 22.045 0 0 1-2.582-1.9c-.405-.351-.878-.833-1.346-1.464C3.959 12.05 3.5 10.96 3.5 9.5 3.5 7.015 5.515 5 8 5c1.115 0 2.13.406 2.913 1.082C11.696 5.406 12.712 5 13.826 5c2.485 0 4.5 2.015 4.5 4.5 0 1.46-.459 2.55-1.038 3.32-.469.632-.94 1.114-1.347 1.465a22.047 22.047 0 0 1-2.582 1.9 20.75 20.75 0 0 1-1.162.683l-.019.01-.005.002a.75.75 0 0 1-.708 0Z" />
                  </svg>
                </button>

                <Link to={`/person/${cast.cast_id}`} className="mt-3 w-full text-center">
                  <p className="truncate text-sm font-bold text-zinc-100 group-hover:text-white">{cast.name}</p>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Actor</p>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
