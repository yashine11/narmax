import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import Layout from './components/Layout.jsx';
import KidsShell from './components/kids/KidsShell.jsx';
import AnimeShell from './components/anime/AnimeShell.jsx';
import Home from './pages/Home.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';
import Snowfall from './components/Snowfall.jsx';
import IntroProfileGate from './components/IntroProfileGate.jsx';
import TvRemoteManager from './components/TvRemoteManager.jsx';
import TasteOnboardingModal from './components/TasteOnboardingModal.jsx';

const MovieDetail = lazy(() => import('./pages/MovieDetail.jsx'));
const TvDetail = lazy(() => import('./pages/TvDetail.jsx'));
const Person = lazy(() => import('./pages/Person.jsx'));
const Search = lazy(() => import('./pages/Search.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const AuthCallback = lazy(() => import('./pages/AuthCallback.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const MyList = lazy(() => import('./pages/MyList.jsx'));
const LikedActors = lazy(() => import('./pages/LikedActors.jsx'));
const TVShowsPage = lazy(() => import('./pages/TVShowsPage.jsx'));
const MoviesBrowsePage = lazy(() => import('./pages/MoviesBrowsePage.jsx'));
const AnimeBrowsePage = lazy(() => import('./pages/AnimeBrowsePage.jsx'));
const AnimeDetail = lazy(() => import('./pages/AnimeDetail.jsx'));
const AnimeWatch = lazy(() => import('./pages/AnimeWatch.jsx'));
const MangaBrowsePage = lazy(() => import('./pages/MangaBrowsePage.jsx'));
const MangaDetail = lazy(() => import('./pages/MangaDetail.jsx'));
const MangaRead = lazy(() => import('./pages/MangaRead.jsx'));
const NewsPage = lazy(() => import('./pages/NewsPage.jsx'));
const NewsArticle = lazy(() => import('./pages/NewsArticle.jsx'));
const KidsGate = lazy(() => import('./pages/KidsGate.jsx'));
const KidsBrowse = lazy(() => import('./pages/KidsBrowse.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));
const Messages = lazy(() => import('./pages/Messages.jsx'));
const Watch = lazy(() => import('./pages/Watch.jsx'));
const WatchTogetherPage = lazy(() => import('./pages/WatchTogetherPage.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-black/40">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-narmax-red" />
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">Loading</span>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <TvRemoteManager />
      <IntroProfileGate />
      <TasteOnboardingModal />
      <Snowfall />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/movie/:id" element={<MovieDetail />} />
            <Route path="/tv/:id" element={<TvDetail />} />
            <Route path="/person/:id" element={<Person />} />
            <Route path="/search" element={<Search />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/my-list" element={<MyList />} />
            <Route path="/liked-actors" element={<LikedActors />} />
            <Route path="/tv" element={<TVShowsPage />} />
            <Route path="/movies" element={<MoviesBrowsePage />} />
            <Route path="/popular" element={<Navigate to="/manga" replace />} />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/news/:id" element={<NewsArticle />} />
            <Route path="/new" element={<Navigate to="/manga" replace />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/watch-together" element={<WatchTogetherPage />} />
            <Route path="/watch-party/:code" element={<WatchTogetherPage />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<NotFound />} />
          </Route>

          {/* Dedicated Anime & Manga UI (Only Anime and Manga) */}
          <Route path="/anime" element={<AnimeShell />}>
            <Route index element={<AnimeBrowsePage />} />
            <Route path=":id" element={<AnimeDetail />} />
          </Route>
          <Route path="/manga" element={<AnimeShell />}>
            <Route index element={<MangaBrowsePage />} />
            <Route path=":id" element={<MangaDetail />} />
          </Route>

          <Route path="/kids/*" element={<KidsShell />}>
            <Route index element={<KidsGate />} />
            <Route path="browse" element={<KidsBrowse />} />
            <Route path="movie/:id" element={<MovieDetail />} />
            <Route path="watch/:id" element={<Watch />} />
          </Route>

          <Route path="/watch/:id" element={<Watch />} />
          <Route path="/anime/watch/:id" element={<AnimeWatch />} />
          <Route path="/manga/read/:id" element={<MangaRead />} />
        </Routes>
      </Suspense>
      <Analytics />
    </>
  );
}
