import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { fetchJSON } from '../utils/api';
import { LANG_OPTIONS, PLACEHOLDER, formatRating, formatYear } from '../utils/constants';
import { StarIcon } from '../components/Icons';

function MiniPosterRow({ title, count, linkTo, linkText, items, navigate }) {
  if (!items.length) return null;
  return (
    <section className="pf-section">
      <div className="pf-section-head">
        <h3>
          {title} <span className="pf-section-count">{count ?? items.length}</span>
        </h3>
        {linkTo && (
          <Link to={linkTo} className="pf-see-all">
            {linkText || 'View All →'}
          </Link>
        )}
      </div>
      <div className="pf-strip">
        {items.slice(0, 10).map((m) => {
          const isTV = m.media_type === 'tv' || (!m.title && m.name);
          const id = m.movie_id || m.id;
          const poster =
            m.poster ||
            m.poster_url ||
            (m.poster_path ? `/api/tmdb-img/w342${m.poster_path}` : PLACEHOLDER);
          return (
            <button
              key={`${id}-${m.title || m.name || ''}`}
              type="button"
              className="pf-mini-card"
              onClick={() => navigate(isTV ? `/webseries/${id}` : `/movie/${id}`)}
            >
              <div className="pf-mini-poster">
                <img
                  src={poster}
                  alt={m.title || m.name || 'Movie'}
                  loading="lazy"
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallback) return;
                    e.currentTarget.dataset.fallback = '1';
                    e.currentTarget.src = PLACEHOLDER;
                  }}
                />
                {(m.rating || m.vote_average) > 0 && (
                  <span className="pf-mini-rating">
                    <StarIcon size={9} /> {formatRating(m.rating ?? m.vote_average)}
                  </span>
                )}
              </div>
              <div className="pf-mini-title">{m.title || m.name || 'Untitled'}</div>
              <div className="pf-mini-year">
                {formatYear(m.release_date || m.first_air_date || m.year)}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default function ProfilePage() {
  const { theme, toggleTheme, lang, setLang, openAuthModal, showToast } = useApp();
  const { user, uid, logout } = useAuth();
  const navigate = useNavigate();

  const [watchlist, setWatchlist] = useState([]);
  const [recent, setRecent] = useState([]);
  const [bookingsCount, setBookingsCount] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = user ? 'My Profile — CineMantra' : 'Sign In — CineMantra';
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetchJSON('/api/watchlist').catch(() => ({ ok: false, results: [] })),
      fetchJSON('/api/recent').catch(() => ({ ok: false, results: [] })),
      fetchJSON('/api/bookings').catch(() => ({ ok: false, results: [] })),
    ])
      .then(([wlRes, rcRes, bkRes]) => {
        if (cancelled) return;
        setWatchlist(wlRes.ok ? wlRes.results || [] : []);
        setRecent(rcRes.ok ? rcRes.results || [] : []);
        setBookingsCount(bkRes.ok ? (bkRes.results || bkRes.bookings || []).length : 0);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const favorites = useMemo(() => watchlist.filter((m) => m.favorite), [watchlist]);

  const initials = user?.displayName
    ? user.displayName
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : user?.email?.[0]?.toUpperCase() || 'U';

  const handleSignOut = async () => {
    await logout();
    showToast('Signed out', 'info');
  };

  return (
    <div className="pf-page">
      {/* Top Hero / Account Card */}
      <div className="pf-card pf-hero-card">
        {!user ? (
          <div className="pf-guest-box">
            <img
              src="/static/images/icon-192.png"
              alt="CineMantra"
              className="pf-guest-logo"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <h1 className="pf-guest-title">Welcome to CineMantra</h1>
            <p className="pf-guest-sub">
              Sign in to sync your Favorites, Watchlist, Reviews, Bookings & personalized AI picks.
            </p>
            <div className="pf-guest-actions">
              <button type="button" className="pf-btn-primary" onClick={openAuthModal}>
                Sign In
              </button>
              <button type="button" className="pf-btn-secondary" onClick={openAuthModal}>
                Create Account
              </button>
            </div>
          </div>
        ) : (
          <div className="pf-user-row">
            <div
              className="pf-avatar"
              style={
                user.photoURL
                  ? { backgroundImage: `url(${user.photoURL})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                  : undefined
              }
            >
              {user.photoURL ? '' : initials}
            </div>
            <div className="pf-user-info">
              <h1 className="pf-user-name">{user.displayName || user.email?.split('@')[0] || 'User'}</h1>
              <p className="pf-user-email">{user.email}</p>
              <span className="pf-member-badge">✨ CineMantra Member</span>
            </div>
            <button type="button" className="pf-btn-signout" onClick={handleSignOut}>
              Sign Out
            </button>
          </div>
        )}
      </div>

      {/* Stats Grid */}
      <div className="pf-stats-grid">
        <Link to="/watchlist?tab=favorites" className="pf-stat-card">
          <span className="pf-stat-icon">❤️</span>
          <span className="pf-stat-num">{loading ? '—' : favorites.length}</span>
          <span className="pf-stat-label">Favorites</span>
        </Link>
        <Link to="/watchlist" className="pf-stat-card">
          <span className="pf-stat-icon">📋</span>
          <span className="pf-stat-num">{loading ? '—' : watchlist.length}</span>
          <span className="pf-stat-label">Watchlist</span>
        </Link>
        <Link to="/history" className="pf-stat-card">
          <span className="pf-stat-icon">🕒</span>
          <span className="pf-stat-num">{loading ? '—' : recent.length}</span>
          <span className="pf-stat-label">Recent</span>
        </Link>
        <Link to="/my-bookings" className="pf-stat-card">
          <span className="pf-stat-icon">🎟</span>
          <span className="pf-stat-num">{loading ? '—' : bookingsCount}</span>
          <span className="pf-stat-label">Bookings</span>
        </Link>
      </div>

      {/* Preferences Card */}
      <div className="pf-card pf-prefs-card">
        <h2 className="pf-card-heading">Preferences</h2>
        <div className="pf-pref-row">
          <div className="pf-pref-info">
            <span className="pf-pref-icon">🌐</span>
            <div>
              <div className="pf-pref-title">App Language</div>
              <div className="pf-pref-sub">Updates Home, Search, Trending & Series</div>
            </div>
          </div>
          <select
            className="pf-lang-select"
            aria-label="Preferred language"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            {LANG_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="pf-pref-divider" />

        <div className="pf-pref-row">
          <div className="pf-pref-info">
            <span className="pf-pref-icon">{theme === 'dark' ? '🌙' : '☀️'}</span>
            <div>
              <div className="pf-pref-title">Appearance</div>
              <div className="pf-pref-sub">{theme === 'dark' ? 'Dark Cinema Mode' : 'Light Mode'}</div>
            </div>
          </div>
          <button type="button" className="pf-theme-btn" onClick={toggleTheme}>
            Switch to {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </div>
      </div>

      {/* Favorites Preview */}
      <MiniPosterRow
        title="❤️ Favorites"
        count={favorites.length}
        linkTo="/watchlist?tab=favorites"
        items={favorites}
        navigate={navigate}
      />

      {/* Watchlist Preview */}
      <MiniPosterRow
        title="📋 My Watchlist"
        count={watchlist.length}
        linkTo="/watchlist"
        items={watchlist}
        navigate={navigate}
      />

      {/* Recently Viewed Preview */}
      <MiniPosterRow
        title="🕒 Recently Viewed"
        count={recent.length}
        linkTo="/history"
        items={recent}
        navigate={navigate}
      />

      {/* Quick Navigation Menu */}
      <div className="pf-card pf-menu-card">
        <h2 className="pf-card-heading">Explore More</h2>
        <div className="pf-menu-list">
          <Link to="/watchlist?tab=favorites" className="pf-menu-item">
            <span>❤️ My Favorites</span>
            <span className="pf-menu-arrow">›</span>
          </Link>
          <Link to="/watchlist" className="pf-menu-item">
            <span>📋 Watchlist & History</span>
            <span className="pf-menu-arrow">›</span>
          </Link>
          <Link to="/my-bookings" className="pf-menu-item">
            <span>🎟 My Bookings</span>
            <span className="pf-menu-arrow">›</span>
          </Link>
          <Link to="/webseries" className="pf-menu-item">
            <span>📺 Web Series</span>
            <span className="pf-menu-arrow">›</span>
          </Link>
          <Link to="/celebrities" className="pf-menu-item">
            <span>🌟 Celebrities</span>
            <span className="pf-menu-arrow">›</span>
          </Link>
          <Link to="/calendar" className="pf-menu-item">
            <span>📅 Release Calendar</span>
            <span className="pf-menu-arrow">›</span>
          </Link>
          <Link to="/ott" className="pf-menu-item">
            <span>✨ OTT Trending</span>
            <span className="pf-menu-arrow">›</span>
          </Link>
          <button
            type="button"
            className="pf-menu-item"
            onClick={() => window.dispatchEvent(new CustomEvent('cm:show-install'))}
          >
            <span>📱 Install CineMantra App</span>
            <span className="pf-menu-arrow">›</span>
          </button>
        </div>
      </div>
    </div>
  );
}
