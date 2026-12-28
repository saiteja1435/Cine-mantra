import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { fetchJSON } from '../utils/api';
import { LANG_OPTIONS, PLACEHOLDER, formatYear, formatRating } from '../utils/constants';
import { PlayIcon, StarIcon } from './Icons';

const TRENDING_TAGS_BY_LANG = {
  te: ['#Prabhas', '#OG', '#Kalki', '#Pushpa2', '#Rajamouli'],
  hi: ['#SRK', '#Salman', '#Ranbir', '#Jawan', '#Animal'],
  ta: ['#Vijay', '#Rajinikanth', '#Ajith', '#Leo', '#Jailer'],
  ml: ['#Mohanlal', '#Mammootty', '#Fahadh', '#Manjummel', '#Aavesham'],
  kn: ['#Yash', '#KGF', '#Kantara', '#Rishab', '#Sudeep'],
  en: ['#Nolan', '#Dune', '#Avengers', '#Interstellar', '#Batman'],
  bn: ['#Dev', '#Prosenjit', '#Satyajit', '#Feluda', '#Byomkesh'],
  mr: ['#Sairat', '#Natsamrat', '#Riteish', '#Subodh', '#Pawankhind'],
};

export default function Header() {
  const { theme, lang, setLang, toggleTheme, toggleSidebar, openAuthModal, showToast } = useApp();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [dropdownMsg, setDropdownMsg] = useState('');
  const [listening, setListening] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const searchInputRef = useRef(null);
  const searchWrapRef = useRef(null);
  const profileWrapRef = useRef(null);
  const searchTimerRef = useRef(null);
  const recognitionRef = useRef(null);

  // Sync search input with URL query param on /search
  useEffect(() => {
    if (location.pathname === '/search') {
      const q = new URLSearchParams(location.search).get('q') || '';
      setQuery(q);
    }
  }, [location.pathname, location.search]);

  const speechSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onClick = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
      if (profileWrapRef.current && !profileWrapRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  const runLiveSearch = (q) => {
    clearTimeout(searchTimerRef.current);
    const trimmed = q.trim();
    if (!trimmed) {
      setResults([]);
      setDropdownMsg('');
      setDropdownOpen(false);
      return;
    }
    searchTimerRef.current = setTimeout(async () => {
      try {
        const data = await fetchJSON(`/api/search?q=${encodeURIComponent(trimmed)}`);
        if (data.ok && data.results?.length) {
          const qLow = trimmed.toLowerCase();
          const titleOf = (m) => (m.title || m.name || '').toLowerCase();
          const matched = data.results.filter((m) => titleOf(m).includes(qLow));
          const list = matched.length ? matched : data.results;
          list.sort((a, b) => {
            const ta = titleOf(a);
            const tb = titleOf(b);
            const sa = ta === qLow ? 3 : ta.startsWith(qLow) ? 2 : ta.includes(qLow) ? 1 : 0;
            const sb = tb === qLow ? 3 : tb.startsWith(qLow) ? 2 : tb.includes(qLow) ? 1 : 0;
            if (sb !== sa) return sb - sa;
            return (b.popularity || 0) - (a.popularity || 0);
          });
          setResults(list);
          setDropdownMsg('');
          setDropdownOpen(true);
          return;
        }
      } catch {
        // ignore
      }
      setResults([]);
      setDropdownMsg('No results found.');
      setDropdownOpen(true);
    }, 260);
  };

  const navigateToItem = (movie) => {
    setDropdownOpen(false);
    const isTV = movie.media_type === 'tv' || (!movie.title && movie.name);
    navigate(isTV ? `/webseries/${movie.id}` : `/movie/${movie.id}`);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setDropdownOpen(false);
      searchInputRef.current?.blur();
    }
    if (e.key === 'Enter') {
      clearTimeout(searchTimerRef.current);
      const q = query.trim();
      if (!q) return;
      setDropdownOpen(false);
      navigate(`/search?q=${encodeURIComponent(q)}`);
    }
  };

  const handleVoiceSearch = () => {
    if (!speechSupported) return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SR();
    recognition.lang = 'te-IN';
    recognition.interimResults = false;
    recognitionRef.current = recognition;
    recognition.onresult = (e) => {
      const transcript = e.results[0][0].transcript.trim();
      setListening(false);
      setQuery(transcript);
      navigate(`/search?q=${encodeURIComponent(transcript)}`);
      showToast(`🎤 "${transcript}"`, 'success');
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
    setListening(true);
    showToast('🎤 మాట్లాడండి...', 'info');
  };

  const initials = user?.displayName
    ? user.displayName.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
    : 'U';

  return (
    <header className="top-header ref-header" id="topHeader">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
        <button
          className="sidebar-toggle"
          id="sidebarToggle"
          aria-label="Toggle sidebar"
          onClick={toggleSidebar}
          style={{ display: 'flex' }}
        >
          <span />
          <span />
          <span />
        </button>
        <Link to="/" className="ref-brand">
          <div className="ref-brand-icon">
            <PlayIcon />
          </div>
          <div className="ref-brand-text">
            <span className="ref-brand-title">
              CINE<span>MANTRA</span>
            </span>
            <span className="ref-brand-sub">YOUR WORLD OF CINEMA</span>
          </div>
        </Link>
      </div>

      <div className="ref-header-center">
        <div className="search-wrap" ref={searchWrapRef}>
          <div className="ref-search-bar">
            <input
              ref={searchInputRef}
              type="text"
              id="searchInput"
              placeholder="Search movies, web series, cast, genres..."
              autoComplete="off"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                runLiveSearch(e.target.value);
              }}
              onKeyDown={handleKeyDown}
            />
            <div className="ref-search-actions">
              {speechSupported && (
                <button
                  className={`ref-icon-action${listening ? ' listening' : ''}`}
                  aria-label="Voice search"
                  onClick={handleVoiceSearch}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="9" y="2" width="6" height="11" rx="3" />
                    <path d="M19 10a7 7 0 0 1-14 0" />
                    <line x1="12" y1="17" x2="12" y2="21" />
                  </svg>
                </button>
              )}
              <button
                className="ref-icon-action"
                aria-label="Search"
                onClick={() => query.trim() && navigate(`/search?q=${encodeURIComponent(query.trim())}`)}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
            </div>
          </div>

          <div className={`search-dropdown${dropdownOpen ? ' open' : ''}`} id="searchDropdown">
            {dropdownMsg && <div className="search-dropdown-msg">{dropdownMsg}</div>}
            {!dropdownMsg &&
              results.slice(0, 8).map((movie) => (
                <div
                  key={`${movie.media_type || 'm'}-${movie.id}`}
                  className="search-result-item"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    navigateToItem(movie);
                  }}
                >
                  <img
                    className="search-result-poster"
                    src={movie.poster_url || PLACEHOLDER}
                    alt={movie.title || movie.name}
                    onError={(e) => {
                      e.currentTarget.src = PLACEHOLDER;
                    }}
                  />
                  <div className="search-result-info">
                    <div className="search-result-title">{movie.title || movie.name || 'Untitled'}</div>
                    <div className="search-result-meta">
                      <span>{formatYear(movie.release_date || movie.first_air_date)}</span>
                      <span>•</span>
                      <span className="search-result-rating">
                        <StarIcon size={11} /> {formatRating(movie.vote_average)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>

        <div className="ref-trends-strip">
          <span className="ref-trends-label">🔥 TRENDS:</span>
          {(TRENDING_TAGS_BY_LANG[lang] || TRENDING_TAGS_BY_LANG.te).map((tag) => (
            <span
              key={tag}
              className="ref-trend-tag"
              onClick={() => navigate(`/search?q=${encodeURIComponent(tag.slice(1))}`)}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="ref-header-right">
        <div className="ref-lang-pill">
          <span>🌐</span>
          <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)}>
            {LANG_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <button
          className="ref-install-pill"
          onClick={() => window.dispatchEvent(new CustomEvent('cm:show-install'))}
        >
          📱 Install App
        </button>

        <button
          className="ref-bell-btn"
          aria-label="Upcoming Releases"
          title="Upcoming Releases"
          onClick={() => navigate('/calendar')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        </button>

        {!user ? (
          <>
            <button className="ref-btn-signin" onClick={openAuthModal}>
              Sign In
            </button>
            <button className="ref-btn-register" onClick={openAuthModal}>
              Register
            </button>
          </>
        ) : (
          <div ref={profileWrapRef} style={{ position: 'relative' }}>
            <div
              className="user-profile auth-clickable"
              onClick={(e) => {
                e.stopPropagation();
                setUserMenuOpen((prev) => !prev);
              }}
            >
              <div
                className="avatar"
                style={
                  user.photoURL
                    ? { backgroundImage: `url(${user.photoURL})`, backgroundSize: 'cover' }
                    : undefined
                }
              >
                {user.photoURL ? '' : initials}
              </div>
              <span className="username">
                {user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'User'}
              </span>
            </div>
            <div id="userDropdown" className={userMenuOpen ? 'open' : ''}>
              <div className="ud-info">
                <span className="ud-name">{user.displayName || user.email?.split('@')[0]}</span>
                <span className="ud-email">{user.email}</span>
              </div>
              <div className="ud-divider" />
              <Link className="ud-item" to="/profile" onClick={() => setUserMenuOpen(false)}>
                👤 My Profile
              </Link>
              <Link className="ud-item" to="/watchlist" onClick={() => setUserMenuOpen(false)}>
                📋 My Watchlist
              </Link>
              <div className="ud-divider" />
              <button
                className="ud-item ud-signout"
                onClick={async () => {
                  setUserMenuOpen(false);
                  await logout();
                  showToast('Signed out', 'info');
                }}
              >
                Sign Out
              </button>
            </div>
          </div>
        )}

        <button className="ref-theme-pill" onClick={toggleTheme} aria-label="Toggle theme">
          <span>{theme === 'dark' ? '🌙' : '☀️'}</span>
          <span>{theme === 'dark' ? 'Dark' : 'Light'}</span>
        </button>
      </div>
    </header>
  );
}
