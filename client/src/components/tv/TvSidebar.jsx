import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { setTvModePreference } from '../../lib/tvMode.js';
import Logo from '../Logo.jsx';

const RAIL_ITEMS = [
  {
    to: '/search',
    label: 'Search',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="h-5 w-5" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
      </svg>
    ),
  },
  {
    to: '/',
    end: true,
    label: 'Home',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="h-5 w-5" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9.5Z" />
      </svg>
    ),
  },
  {
    to: '/movies',
    label: 'Movies',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="h-5 w-5" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path strokeLinecap="round" d="M7 5v14M17 5v14M3 12h4M17 12h4" />
      </svg>
    ),
  },
  {
    to: '/tv',
    label: 'Shows',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="h-5 w-5" aria-hidden="true">
        <rect x="2" y="4" width="20" height="14" rx="2" />
        <path strokeLinecap="round" d="M8 21h8M12 18v3" />
      </svg>
    ),
  },
  {
    to: '/anime',
    label: 'Anime',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
        <path d="M8 5v14l11-7-11-7Z" />
      </svg>
    ),
  },
  {
    to: '/watch-together',
    label: 'Party',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="h-5 w-5" aria-hidden="true">
        <circle cx="9" cy="8" r="3.5" />
        <path strokeLinecap="round" d="M2.5 19c0-3 2.9-5 6.5-5s6.5 2 6.5 5" />
        <circle cx="17.5" cy="9" r="2.5" />
        <path strokeLinecap="round" d="M17.5 14c2.4 0 4.5 1.3 4.5 4" />
      </svg>
    ),
  },
  {
    to: '/my-list',
    label: 'My List',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" className="h-5 w-5" aria-hidden="true">
        <path strokeLinecap="round" d="M12 5v14M5 12h14" />
      </svg>
    ),
  },
  {
    to: '/kids',
    label: 'Kids',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
        <path d="m12 3 2.6 5.4 6 .9-4.3 4.2 1 6-5.3-2.8-5.3 2.8 1-6-4.3-4.2 6-.9L12 3Z" />
      </svg>
    ),
  },
];

export default function TvSidebar() {
  const { user } = useAuth();

  return (
    <aside
      aria-label="TV Navigation"
      className="fixed top-0 bottom-0 left-0 z-50 flex w-[68px] flex-col items-center justify-between border-r border-white/10 py-3"
      style={{ backgroundColor: 'rgba(5, 7, 12, 0.97)' }}
    >
      {/* Top Brand Logo */}
      <Link
        to="/"
        title="NARMAX Home"
        className="flex h-10 w-10 items-center justify-center rounded-xl"
      >
        <Logo className="h-8 w-8 rounded-lg" />
      </Link>

      {/* Main Netflix-style Vertical Icon Rail */}
      <nav className="flex flex-1 flex-col items-center justify-center overflow-y-auto no-scrollbar py-2">
        {RAIL_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            title={item.label}
            aria-label={item.label}
            className={({ isActive }) =>
              `relative flex w-14 flex-col items-center justify-center rounded-xl py-2 text-center ${
                isActive ? 'text-white' : 'text-zinc-400 hover:text-white'
              }`
            }
            style={{ marginBottom: '4px' }}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-[#e50914]"
                    style={{ backgroundColor: '#e50914' }}
                  />
                )}
                {item.icon}
                <span className="mt-0.5 text-[9px] font-bold tracking-wide">
                  {item.label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom: Account & Exit TV Mode */}
      <div className="flex flex-col items-center">
        <Link
          to={user ? '/profile' : '/login'}
          title={user ? user.username : 'Sign In'}
          aria-label={user ? 'Profile' : 'Sign In'}
          className="flex w-14 flex-col items-center justify-center rounded-xl py-1.5 text-zinc-300 hover:text-white"
          style={{ marginBottom: '6px' }}
        >
          {user?.avatar ? (
            <img
              src={user.avatar}
              alt={user.username || 'User'}
              className="h-6 w-6 rounded-full border border-white/30 object-cover"
            />
          ) : (
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
              <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4 0-7 2-7 4.5V20h14v-1.5c0-2.5-3-4.5-7-4.5Z" />
            </svg>
          )}
          <span className="mt-0.5 max-w-[52px] truncate text-[9px] font-bold">
            {user ? user.username : 'Sign In'}
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setTvModePreference(false)}
          title="Switch to PC / Mobile View"
          aria-label="Exit TV Mode"
          className="flex w-14 flex-col items-center justify-center rounded-xl border border-white/15 bg-white/5 py-1.5 text-[9px] font-bold text-[#56cfe1] hover:bg-white/15"
          style={{ color: '#56cfe1' }}
        >
          Exit TV
        </button>
      </div>
    </aside>
  );
}
