import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function MobileBottomNav() {
  const { user } = useAuth();
  const { pathname } = useLocation();

  const initials = user?.displayName
    ? user.displayName
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : user?.email?.[0]?.toUpperCase() || 'U';

  const accountLabel = user
    ? user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'Profile'
    : 'Sign In';

  const isHomeActive = pathname === '/';
  const isSearchActive = pathname === '/search';
  const isProfileActive = pathname === '/profile' || pathname === '/watchlist' || pathname === '/my-bookings';

  return (
    <nav className="cm-bottom-nav" aria-label="Mobile navigation">
      <NavLink to="/" className={`cm-bnav-item${isHomeActive ? ' active' : ''}`}>
        <svg viewBox="0 0 24 24" fill={isHomeActive ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5" />
        </svg>
        <span>Home</span>
      </NavLink>

      <NavLink to="/search" className={`cm-bnav-item${isSearchActive ? ' active' : ''}`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={isSearchActive ? '2.5' : '2'} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7.5" />
          <line x1="21" y1="21" x2="16.4" y2="16.4" />
        </svg>
        <span>Search</span>
      </NavLink>

      <NavLink to="/profile" className={`cm-bnav-item${isProfileActive ? ' active' : ''}`}>
        {user ? (
          <span
            className="cm-bnav-avatar"
            style={
              user.photoURL
                ? { backgroundImage: `url(${user.photoURL})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                : undefined
            }
          >
            {user.photoURL ? '' : initials}
          </span>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={isProfileActive ? '2.4' : '2'} strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        )}
        <span className="cm-bnav-label">{accountLabel}</span>
      </NavLink>
    </nav>
  );
}
