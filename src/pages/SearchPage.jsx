import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { fetchJSON } from '../utils/api';
import { GENRES, LANG_LABELS, PLACEHOLDER, formatRating, formatYear } from '../utils/constants';
import { StarIcon } from '../components/Icons';

const RECENT_KEY = 'cm_recent_searches';
const MAX_RECENT = 8;

const GENRE_CARDS = [
  { q: 'Action movies', icon: '💥', label: 'Action', color: '#E50914' },
  { q: 'Comedy movies', icon: '😂', label: 'Comedy', color: '#F59E0B' },
  { q: 'Drama movies', icon: '🎭', label: 'Drama', color: '#8B5CF6' },
  { q: 'Thriller movies', icon: '🔪', label: 'Thriller', color: '#0EA5E9' },
  { q: 'Romance movies', icon: '💕', label: 'Romance', color: '#EC4899' },
  { q: 'Horror movies', icon: '👻', label: 'Horror', color: '#1F2937' },
  { q: 'Sci-Fi movies', icon: '🚀', label: 'Sci-Fi', color: '#06B6D4' },
  { q: 'Family movies', icon: '👨‍👩‍👧', label: 'Family', color: '#10B981' },
];

const QUICK_TAGS_BY_LANG = {
  te: ['Prabhas', 'Mahesh Babu', 'Allu Arjun', 'NTR', 'Ram Charan'],
  hi: ['SRK', 'Salman Khan', 'Ranbir Kapoor', 'Hrithik Roshan', 'Aamir Khan'],
  ta: ['Vijay', 'Rajinikanth', 'Ajith', 'Suriya', 'Kamal Haasan'],
  ml: ['Mohanlal', 'Mammootty', 'Fahadh Faasil', 'Prithviraj', 'Tovino'],
  kn: ['Yash', 'Rishab Shetty', 'Sudeep', 'Rakshit Shetty', 'Puneeth'],
  en: ['Nolan', 'Avengers', 'Dune', 'Spider-Man', 'Batman'],
  bn: ['Dev', 'Prosenjit', 'Jeet', 'Satyajit Ray', 'Abir'],
  mr: ['Riteish Deshmukh', 'Subodh Bhave', 'Sairat', 'Natsamrat', 'Pawankhind'],
};

const INTENT_LABELS = {
  person: 'Actor / Director movies',
  discover: 'Genre / Discover results',
  search: 'Search results',
};

function isTvItem(m) {
  return m?.media_type === 'tv' || (!m?.title && Boolean(m?.name));
}

function loadRecentSearches() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string' && s.trim()) : [];
  } catch {
    return [];
  }
}

function saveRecentSearches(list) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT)));
  } catch {
    // ignore storage errors
  }
}

function MovieResultCard({ movie, navigate, onSelect }) {
  const title = movie.title || movie.name || 'Untitled';
  const genreList = (movie.genre_ids || [])
    .slice(0, 3)
    .map((id) => GENRES[id])
    .filter(Boolean);
  const isTV = isTvItem(movie);
  const poster =
    movie.poster_url ||
    (movie.poster_path ? `/api/tmdb-img/w342${movie.poster_path}` : PLACEHOLDER);

  return (
    <div
      className="sr-card"
      onClick={() => {
        onSelect?.();
        navigate(isTV ? `/webseries/${movie.id}` : `/movie/${movie.id}`);
      }}
    >
      <div className="sr-card-poster-wrap">
        <img
          src={poster}
          alt={title}
          className="loaded"
          loading="lazy"
          onError={(e) => {
            if (e.currentTarget.dataset.fallback) return;
            e.currentTarget.dataset.fallback = '1';
            e.currentTarget.src = PLACEHOLDER;
          }}
        />
        <span className="sr-card-rating">
          <StarIcon size={10} /> {formatRating(movie.vote_average)}
        </span>
        <span className="sr-card-lang-badge">
          {LANG_LABELS[movie.original_language] || movie.original_language || ''}
        </span>
      </div>
      <div className="sr-card-body">
        <div className="sr-card-title">{title}</div>
        <div className="sr-card-meta">
          <span className="sr-card-year">
            {formatYear(movie.release_date || movie.first_air_date)}
          </span>
          {isTV && <span>• Series</span>}
        </div>
        {genreList.length > 0 && (
          <div className="sr-card-genres">
            {genreList.map((g) => (
              <span key={g} className="sr-card-genre-tag">
                {g}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  const { lang } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const query = (searchParams.get('q') || '').trim();
  const langName = LANG_LABELS[lang] || 'Telugu';

  const [inputVal, setInputVal] = useState(query);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState([]);
  const [intentLabel, setIntentLabel] = useState('');

  // Filter & sort state
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'movie' | 'tv'
  const [sortBy, setSortBy] = useState('relevance'); // 'relevance' | 'rating' | 'latest'

  // Recent searches (persisted in localStorage)
  const [recentSearches, setRecentSearches] = useState(() => loadRecentSearches());

  const [trending, setTrending] = useState([]);
  const [trendingLoading, setTrendingLoading] = useState(true);

  const cacheRef = useRef(new Map());
  const debounceRef = useRef(null);

  const recordRecent = (term) => {
    const clean = String(term || '').trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((s) => s.toLowerCase() !== clean.toLowerCase())].slice(
        0,
        MAX_RECENT
      );
      saveRecentSearches(next);
      return next;
    });
  };

  const removeRecent = (term) => {
    setRecentSearches((prev) => {
      const next = prev.filter((s) => s !== term);
      saveRecentSearches(next);
      return next;
    });
  };

  const clearAllRecent = () => {
    setRecentSearches([]);
    saveRecentSearches([]);
  };

  // Sync input when URL query changes externally (e.g., header search or back button)
  useEffect(() => {
    setInputVal(query);
  }, [query]);

  useEffect(() => {
    document.title = query ? `${query} — Search — CineMantra` : 'Search — CineMantra';
  }, [query]);

  // Reset filter when starting a brand new search query
  useEffect(() => {
    setTypeFilter('all');
  }, [query]);

  // Debounced LIVE search as user types (without spamming browser history)
  const handleInputChange = (e) => {
    const next = e.target.value;
    setInputVal(next);
    clearTimeout(debounceRef.current);
    const trimmed = next.trim();
    if (!trimmed) {
      setSearchParams({}, { replace: true });
      return;
    }
    if (trimmed.length < 2) return;
    debounceRef.current = setTimeout(() => {
      setSearchParams({ q: trimmed }, { replace: true });
    }, 320);
  };

  useEffect(() => () => clearTimeout(debounceRef.current), []);

  // Fetch same-language Trending movies whenever global language changes
  useEffect(() => {
    let cancelled = false;
    setTrendingLoading(true);
    fetchJSON(`/api/movies/trending?lang=${encodeURIComponent(lang)}`)
      .then((data) => {
        if (cancelled) return;
        const list = (data.ok ? data.results || [] : []).filter(
          (m) => m && m.id && (!m.original_language || m.original_language === lang)
        );
        setTrending(list.slice(0, 18));
      })
      .catch(() => {
        if (!cancelled) setTrending([]);
      })
      .finally(() => {
        if (!cancelled) setTrendingLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  useEffect(() => {
    if (!query) {
      setResults([]);
      setError('');
      setIntentLabel('');
      setLoading(false);
      return;
    }

    const cacheKey = `${lang}:${query.toLowerCase()}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached && Date.now() - cached.ts < 300000) {
      setResults(cached.results);
      setIntentLabel(cached.intentLabel);
      setError('');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    const filterAndRankByTitle = (items, rawQuery) => {
      const qLow = rawQuery.toLowerCase();
      const qWords = qLow.split(/\s+/).filter(Boolean);
      const seen = new Set();
      const unique = items.filter((m) => {
        if (!m?.id) return false;
        const k = `${m.media_type || 'm'}_${m.id}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });

      const titlesOf = (m) =>
        [m.title, m.name, m.original_title, m.original_name]
          .filter(Boolean)
          .map((t) => String(t).toLowerCase());

      // Keep ONLY items whose title genuinely matches the query
      const matched = unique.filter((m) => {
        const ts = titlesOf(m);
        return ts.some((t) => t.includes(qLow) || qWords.every((w) => t.includes(w)));
      });

      const scoreOf = (m) => {
        const ts = titlesOf(m);
        if (ts.some((t) => t === qLow)) return 3;
        if (ts.some((t) => t.startsWith(qLow))) return 2;
        if (ts.some((t) => t.includes(qLow))) return 1;
        return 0;
      };

      return matched.sort((a, b) => {
        const diff = scoreOf(b) - scoreOf(a);
        if (diff !== 0) return diff;
        const langBoostA = a.original_language === lang ? 1 : 0;
        const langBoostB = b.original_language === lang ? 1 : 0;
        if (langBoostB !== langBoostA) return langBoostB - langBoostA;
        return (b.popularity || 0) - (a.popularity || 0);
      });
    };

    (async () => {
      try {
        const [directRes, smartRes] = await Promise.all([
          fetchJSON(`/api/search?q=${encodeURIComponent(query)}`).catch(() => ({ ok: false, results: [] })),
          fetchJSON(`/api/smart-search?q=${encodeURIComponent(query)}&lang=${encodeURIComponent(lang)}`).catch(() => ({ ok: false, results: [] })),
        ]);
        if (cancelled) return;

        // 1. Check strict title matches FIRST (never mix unrelated actor movies!)
        const allCandidates = [...(directRes.results || []), ...(smartRes.results || [])];
        const titleMatches = filterAndRankByTitle(allCandidates, query);

        let finalResults = [];
        let finalLabel = 'Search results';

        if (smartRes.ok && smartRes.intent === 'discover' && titleMatches.length === 0) {
          finalResults = smartRes.results || [];
          finalLabel = INTENT_LABELS.discover;
        } else if (titleMatches.length > 0) {
          finalResults = titleMatches;
          const exactMatch = titleMatches.find(
            (m) => (m.title || m.name || '').toLowerCase() === query.toLowerCase()
          );
          finalLabel = exactMatch
            ? `Exact match: "${exactMatch.title || exactMatch.name}"`
            : `Matching titles for "${query}"`;
        } else if (smartRes.ok && smartRes.intent === 'person' && smartRes.results?.length) {
          finalResults = smartRes.results;
          finalLabel = INTENT_LABELS.person;
        }

        cacheRef.current.set(cacheKey, { ts: Date.now(), results: finalResults, intentLabel: finalLabel });
        setResults(finalResults);
        setIntentLabel(finalLabel);
      } catch {
        if (!cancelled) setError('Search failed. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [query, lang]);

  // Derived counts & filtered/sorted results
  const { movieCount, tvCount, displayedResults } = useMemo(() => {
    const movies = results.filter((m) => !isTvItem(m));
    const tvs = results.filter((m) => isTvItem(m));
    let filtered =
      typeFilter === 'movie' ? movies : typeFilter === 'tv' ? tvs : [...results];

    if (sortBy === 'rating') {
      filtered = [...filtered].sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
    } else if (sortBy === 'latest') {
      filtered = [...filtered].sort((a, b) => {
        const da = a.release_date || a.first_air_date || '';
        const db = b.release_date || b.first_air_date || '';
        return db.localeCompare(da);
      });
    }
    return {
      movieCount: movies.length,
      tvCount: tvs.length,
      displayedResults: filtered,
    };
  }, [results, typeFilter, sortBy]);

  const runSearch = (q) => {
    clearTimeout(debounceRef.current);
    const trimmed = q.trim();
    if (!trimmed) {
      setSearchParams({});
      return;
    }
    recordRecent(trimmed);
    setInputVal(trimmed);
    setSearchParams({ q: trimmed });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runSearch(inputVal);
  };

  const quickTags = QUICK_TAGS_BY_LANG[lang] || QUICK_TAGS_BY_LANG.te;

  return (
    <div className="sr-page">
      {/* Live in-page Search bar */}
      <div className="sr-hero sr-page-search-hero">
        <div className="sr-hero-inner">
          <form className="sr-search-bar" onSubmit={handleSubmit}>
            <svg className="sr-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="sr-input"
              placeholder={`Search ${langName} movies, series, cast...`}
              value={inputVal}
              onChange={handleInputChange}
              autoComplete="off"
            />
            {inputVal && (
              <button
                type="button"
                className="sr-clear"
                aria-label="Clear search"
                onClick={() => {
                  clearTimeout(debounceRef.current);
                  setInputVal('');
                  setSearchParams({}, { replace: true });
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
            <button type="submit" className="sr-submit">
              Search
            </button>
          </form>
        </div>
      </div>

      <div className="sr-body">
        {query && (
          <div className="sr-results-wrap" style={{ marginBottom: '2.5rem' }}>
            {intentLabel && !loading && !error && results.length > 0 && (
              <div className="sr-meta" style={{ display: 'flex' }}>
                <span className="sr-intent">🔍 {intentLabel}</span>
              </div>
            )}

            {/* Filter & Sort controls */}
            {!loading && !error && results.length > 0 && (
              <div className="sr-controls-bar">
                <div className="sr-filter-pills" role="tablist" aria-label="Filter results">
                  <button
                    type="button"
                    className={`sr-filter-pill${typeFilter === 'all' ? ' active' : ''}`}
                    onClick={() => setTypeFilter('all')}
                  >
                    All ({results.length})
                  </button>
                  {movieCount > 0 && (
                    <button
                      type="button"
                      className={`sr-filter-pill${typeFilter === 'movie' ? ' active' : ''}`}
                      onClick={() => setTypeFilter('movie')}
                    >
                      Movies ({movieCount})
                    </button>
                  )}
                  {tvCount > 0 && (
                    <button
                      type="button"
                      className={`sr-filter-pill${typeFilter === 'tv' ? ' active' : ''}`}
                      onClick={() => setTypeFilter('tv')}
                    >
                      Web Series ({tvCount})
                    </button>
                  )}
                </div>

                <div className="sr-sort-wrap">
                  <label htmlFor="srSortSelect" className="sr-sort-label">
                    Sort:
                  </label>
                  <select
                    id="srSortSelect"
                    className="sr-sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="relevance">Relevance</option>
                    <option value="rating">Highest Rated</option>
                    <option value="latest">Latest First</option>
                  </select>
                </div>
              </div>
            )}

            {loading && (
              <div className="sr-spinner" style={{ display: 'flex' }}>
                <div className="sr-spinner-ring" />
                <p>Searching for &quot;{query}&quot;...</p>
              </div>
            )}

            {error && !loading && (
              <div className="sr-error" style={{ display: 'flex' }}>
                <p>{error}</p>
              </div>
            )}

            {!loading && !error && !results.length && (
              <div className="sr-empty" style={{ display: 'flex' }}>
                <p>No movies found for &quot;{query}&quot;</p>
                <p className="sr-empty-sub">Explore trending {langName} movies below</p>
              </div>
            )}

            {!loading && !error && results.length > 0 && !displayedResults.length && (
              <div className="sr-empty" style={{ display: 'flex' }}>
                <p>No {typeFilter === 'tv' ? 'web series' : 'movies'} in this filter.</p>
                <button className="sr-chip" onClick={() => setTypeFilter('all')}>
                  Show All ({results.length})
                </button>
              </div>
            )}

            <div className="sr-grid">
              {loading &&
                Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="sr-card sr-card-skel">
                    <div className="sr-skel-poster">
                      <div className="skeleton" />
                    </div>
                    <div className="sr-card-body">
                      <div className="sr-skel-line w80 skeleton" />
                      <div className="sr-skel-line w55 skeleton" />
                    </div>
                  </div>
                ))}

              {!loading &&
                displayedResults.map((movie) => (
                  <MovieResultCard
                    key={`${movie.media_type || 'm'}-${movie.id}`}
                    movie={movie}
                    navigate={navigate}
                    onSelect={() => recordRecent(query)}
                  />
                ))}
            </div>
          </div>
        )}

        {/* Default discovery: Recent Searches + Quick searches + Browse genres */}
        {!query && (
          <div className="sr-default">
            {recentSearches.length > 0 && (
              <section className="sr-section" style={{ marginBottom: '1.5rem' }}>
                <div className="sr-section-header sr-recent-header">
                  <h3>🕒 Recent Searches</h3>
                  <button type="button" className="sr-clear-recent-btn" onClick={clearAllRecent}>
                    Clear All
                  </button>
                </div>
                <div className="sr-recent-chips">
                  {recentSearches.map((term) => (
                    <span key={term} className="sr-recent-chip">
                      <button type="button" className="sr-recent-chip-text" onClick={() => runSearch(term)}>
                        {term}
                      </button>
                      <button
                        type="button"
                        className="sr-recent-chip-x"
                        aria-label={`Remove ${term}`}
                        onClick={() => removeRecent(term)}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </section>
            )}

            <section className="sr-section" style={{ marginBottom: '1.75rem' }}>
              <div className="sr-section-header" style={{ marginBottom: '0.85rem' }}>
                <h3>⚡ Quick Searches ({langName})</h3>
              </div>
              <div className="sr-empty-suggestions" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                {quickTags.map((term) => (
                  <button key={term} className="sr-chip" onClick={() => runSearch(term)}>
                    {term}
                  </button>
                ))}
              </div>
            </section>

            <section className="sr-section" style={{ marginBottom: '2rem' }}>
              <div className="sr-section-header" style={{ marginBottom: '0.85rem' }}>
                <h3>🎬 Browse Genres</h3>
              </div>
              <div className="sr-genre-grid">
                {GENRE_CARDS.map((g) => (
                  <button
                    key={g.label}
                    className="sr-genre-card"
                    style={{ '--gc': g.color }}
                    onClick={() => runSearch(`${langName} ${g.q}`)}
                  >
                    <span className="sr-genre-icon">{g.icon}</span>
                    <span>{g.label}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Always show Trending movies in the user's selected language */}
        <section className="sr-section sr-trending-section">
          <div
            className="sr-section-header"
            style={{
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <h3>🔥 Trending {langName} Movies</h3>
            <span className="sr-trending-lang-pill">{langName}</span>
          </div>

          {trendingLoading ? (
            <div className="sr-grid">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="sr-card sr-card-skel">
                  <div className="sr-skel-poster">
                    <div className="skeleton" />
                  </div>
                  <div className="sr-card-body">
                    <div className="sr-skel-line w80 skeleton" />
                    <div className="sr-skel-line w55 skeleton" />
                  </div>
                </div>
              ))}
            </div>
          ) : trending.length > 0 ? (
            <div className="sr-grid">
              {trending.map((movie) => (
                <MovieResultCard key={`trend-${movie.id}`} movie={movie} navigate={navigate} />
              ))}
            </div>
          ) : (
            <p className="sr-empty-sub">No trending movies available for {langName} right now.</p>
          )}
        </section>
      </div>
    </div>
  );
}
