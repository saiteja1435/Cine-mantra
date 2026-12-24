import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PLACEHOLDER, formatYear } from '../utils/constants';

export default function OfflinePage() {
  const navigate = useNavigate();
  const [online, setOnline] = useState(() => navigator.onLine);
  const [wlMovies, setWlMovies] = useState([]);
  const [favMovies, setFavMovies] = useState([]);
  const [recentMovies, setRecentMovies] = useState([]);

  useEffect(() => {
    document.title = 'Offline — CineMantra';
    try {
      const wlIds = JSON.parse(localStorage.getItem('cm-watchlist') || '[]');
      const favIds = JSON.parse(localStorage.getItem('cm-favorites') || '[]');
      const histIds = JSON.parse(localStorage.getItem('cm-history') || '[]');
      const cache = JSON.parse(localStorage.getItem('cm-movie-cache') || '{}');
      setWlMovies(wlIds.map((id) => cache[id]).filter(Boolean));
      setFavMovies(favIds.map((id) => cache[id]).filter(Boolean));
      setRecentMovies(histIds.map((id) => cache[id]).filter(Boolean));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      setTimeout(() => navigate('/'), 1500);
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [navigate]);

  const renderSection = (title, items) => {
    if (!items.length) return null;
    return (
      <div style={{ marginBottom: '2rem' }}>
        <p className="offline-section-title">{title}</p>
        <div className="offline-cards-row">
          {items.slice(0, 12).map((m) => (
            <div
              key={m.id || m.movie_id}
              className="offline-movie-card"
              onClick={() => navigate(`/movie/${m.movie_id || m.id}`)}
            >
              <img
                src={m.poster || m.poster_url || PLACEHOLDER}
                alt={m.title || 'Movie'}
                onError={(e) => {
                  e.currentTarget.src = PLACEHOLDER;
                }}
              />
              <div className="offline-card-info">
                <div className="offline-card-title">{m.title || 'Untitled'}</div>
                <div className="offline-card-year">{formatYear(m.release_date)}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="offline-page-wrap">
      <div className="offline-hero">
        <div className="offline-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="1" y1="1" x2="23" y2="23" />
            <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55" />
            <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39" />
            <path d="M10.71 5.05A16 16 0 0 1 22.56 9" />
            <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88" />
            <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
            <line x1="12" y1="20" x2="12.01" y2="20" />
          </svg>
        </div>
        <div className="offline-logo">
          Cine<span>Mantra</span>
        </div>
        <h1>You&apos;re Offline</h1>
        <p className="offline-sub">
          Internet connection లేదు. కానీ మీరు చూసిన movies offline లో చూడవచ్చు!
        </p>
        <button className="offline-retry-btn" onClick={() => window.location.reload()}>
          🔄 Try Again
        </button>
        <button className="offline-home-btn" onClick={() => navigate('/')}>
          🏠 Go Home
        </button>
      </div>

      {renderSection('📋 Your Watchlist (Offline)', wlMovies)}
      {renderSection('❤️ Your Favorites (Offline)', favMovies)}
      {renderSection('🕐 Recently Viewed (Offline)', recentMovies)}

      <div className="offline-status-bar">
        <div className={`offline-status-dot${online ? ' online' : ''}`} />
        <span>{online ? 'Back online! Redirecting...' : 'No internet connection'}</span>
      </div>
    </div>
  );
}
