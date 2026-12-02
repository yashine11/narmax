import { useEffect, useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import AdSlot from './AdSlot.jsx';
import RouteLoadingBar from './RouteLoadingBar.jsx';
import Logo from './Logo.jsx';

export default function Layout() {
  const [showTopBtn, setShowTopBtn] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTopBtn(window.scrollY > 650);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = () => {
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      window.scrollTo(0, 0);
    }
  };

  return (
    <div className="min-h-screen bg-black">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[9999] focus:rounded-full focus:bg-narmax-cyan focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-black"
      >
        Skip to content
      </a>
      <RouteLoadingBar />
      <Navbar />
      <main id="main-content" className="pt-16 sm:pt-20">
        <Outlet />
      </main>
      <footer className="mt-16 border-t border-white/10 bg-black/85 relative z-10">
        <div className="mx-auto max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] px-4 pt-10 sm:px-8 tv:px-12">
          <AdSlot format="footer" slotId="global-footer-1" />
        </div>
        <div className="mx-auto grid max-w-[1920px] 2xl:max-w-[2200px] 3xl:max-w-[2560px] 4xl:max-w-[3400px] grid-cols-1 gap-6 px-4 py-10 sm:grid-cols-2 sm:px-8 lg:grid-cols-4 tv:gap-12 tv:px-12 pb-24 sm:pb-10">
          <div>
            <div className="flex items-center gap-2.5">
              <Logo className="h-7 w-7 tv:h-9 tv:w-9 rounded-md drop-shadow-[0_0_10px_rgba(224,182,83,0.3)]" />
              <p className="text-sm tv:text-lg font-black tracking-[0.2em] text-narmax-red">NARMAX</p>
            </div>
            <p className="mt-3 text-sm tv:text-base text-zinc-400">Streaming-first cinematic interface inspired by modern OTT platforms.</p>
          </div>
          <div>
            <p className="text-xs tv:text-sm font-bold uppercase tracking-[0.22em] text-zinc-500">Browse</p>
            <div className="mt-3 flex flex-col gap-2 text-sm tv:text-base text-zinc-300">
              <Link to="/" className="transition hover:text-white">Home</Link>
              <Link to="/tv" className="transition hover:text-white">TV Shows</Link>
              <Link to="/movies" className="transition hover:text-white">Movies</Link>
              <Link to="/anime" className="transition hover:text-white">Anime</Link>
            </div>
          </div>
          <div>
            <p className="text-xs tv:text-sm font-bold uppercase tracking-[0.22em] text-zinc-500">Discover</p>
            <div className="mt-3 flex flex-col gap-2 text-sm tv:text-base text-zinc-300">
              <Link to="/popular" className="transition hover:text-white">Popular</Link>
              <Link to="/news" className="transition hover:text-white">News</Link>
              <Link to="/my-list" className="transition hover:text-white">My List</Link>
              <Link to="/liked-actors" className="transition hover:text-white">Liked Actors</Link>
              <Link to="/kids" className="transition hover:text-white">Kids Mode</Link>
            </div>
          </div>
          <div>
            <p className="text-xs tv:text-sm font-semibold uppercase tracking-[0.2em] text-zinc-500">Legal &amp; About</p>
            <div className="mt-3 flex flex-col gap-2 text-sm tv:text-base text-zinc-300">
              <span className="text-zinc-400">Terms of Service</span>
              <span className="text-zinc-400">Privacy Policy</span>
              <p className="mt-2 text-xs tv:text-sm text-zinc-500">© 2026 NARMAX. Built by riablo &amp; Sphinx.</p>
            </div>
          </div>
        </div>
      </footer>

      {/* Back to Top Button */}
      {showTopBtn && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Back to top"
          title="Back to top"
          className="fixed bottom-24 right-4 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/80 text-white shadow-xl backdrop-blur-md transition-all duration-200 hover:border-narmax-cyan hover:bg-zinc-900 hover:scale-105 active:scale-95 sm:bottom-6 sm:right-6 tv:h-14 tv:w-14"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
          </svg>
        </button>
      )}
      
      {/* Mobile Sticky Ad */}
      <div className="fixed bottom-0 left-0 right-0 z-50 flex justify-center bg-black/90 p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] backdrop-blur-md sm:hidden border-t border-white/10">
        <AdSlot format="mobileSticky" slotId="global-mobile-sticky" />
      </div>
    </div>
  );
}
