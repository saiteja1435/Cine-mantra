import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { fetchJSON } from '../utils/api';
import { GENRES, LANG_LABELS, PLACEHOLDER, formatRating, formatYear } from '../utils/constants';
import { StarIcon } from '../components/Icons';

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

const INTENT_LABELS = {
  person: 'Actor / Director movies',
  discover: 'Genre / Discover results',
  search: 'Search results',
};

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const query = (searchParams.get('q') || '').trim();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState([]);
  const [intentLabel, setIntentLabel] = useState('');
  const cacheRef = useRef(new Map());

  useEffect(() => {
    document.title = query ? `${query} — Search — CineMantra` : 'Search — CineMantra';
  }, [query]);

  useEffect(() => {
    if (!query) {
      setResults([]);
      setError('');
      setIntentLabel('');
      setLoading(false);
      return;
    }

    const cacheKey = query.toLowerCase();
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
    setResults([]);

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
        return (b.popularity || 0) - (a.popularity || 0);
      });
    };

    (async () => {
      try {
        const [directRes, smartRes] = await Promise.all([
          fetchJSON(`/api/search?q=${encodeURIComponent(query)}`).catch(() => ({ ok: false, results: [] })),
          fetchJSON(`/api/smart-search?q=${encodeURIComponent(query)}`).catch(() => ({ ok: false, results: [] })),
        ]);
        if (cancelled) return;

        // 1. Check strict title matches FIRST (never mix unrelated actor movies!)
        const allCandidates = [...(directRes.results || []), ...(smartRes.results || [])];
        const titleMatches = filterAndRankByTitle(allCandidates, query);

        let finalResults = [];
        let finalLabel = 'Search results';

        if (smartRes.ok && smartRes.intent === 'discover' && titleMatches.length === 0) {
          // Explicit genre/discover query like "action movies" or "trending"
          finalResults = smartRes.results || [];
          finalLabel = INTENT_LABELS.discover;
        } else if (titleMatches.length > 0) {
          // Strictly ONLY movies matching the searched name — NO extra movies!
          finalResults = titleMatches;
          const exactMatch = titleMatches.find(
            (m) => (m.title || m.name || '').toLowerCase() === query.toLowerCase()
          );
          finalLabel = exactMatch
            ? `Exact match: "${exactMatch.title || exactMatch.name}"`
            : `Matching titles for "${query}"`;
        } else if (smartRes.ok && smartRes.intent === 'person' && smartRes.results?.length) {
          // Fallback to actor/director movies ONLY when NO movie title matches (e.g. "Prabhas")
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
  }, [query]);

  const runSearch = (q) => setSearchParams({ q });

  return (
    <div className="sr-page">
      <div className="sr-body">
        {!query ? (
          <div className="sr-default">
            <section className="sr-section" style={{ marginBottom: '2rem' }}>
              <div className="sr-section-header" style={{ marginBottom: '1rem' }}>
                <h3>🎬 Browse Genres</h3>
              </div>
              <div className="sr-genre-grid">
                {GENRE_CARDS.map((g) => (
                  <button
                    key={g.label}
                    className="sr-genre-card"
                    style={{ '--gc': g.color }}
                    onClick={() => runSearch(g.q)}
                  >
                    <span className="sr-genre-icon">{g.icon}</span>
                    <span>{g.label}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="sr-section">
              <div className="sr-section-header" style={{ marginBottom: '1rem' }}>
                <h3>🔥 Quick Searches</h3>
              </div>
              <div className="sr-empty-suggestions" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                {['Trending movies', 'Popular movies', 'Top rated movies', 'Prabhas', 'Mahesh Babu', 'Allu Arjun'].map(
                  (term) => (
                    <button key={term} className="sr-chip" onClick={() => runSearch(term)}>
                      {term}
                    </button>
                  )
                )}
              </div>
            </section>
          </div>
        ) : (
          <div className="sr-results-wrap">
            {intentLabel && !loading && !error && results.length > 0 && (
              <div className="sr-meta" style={{ display: 'flex' }}>
                <span className="sr-intent">🔍 {intentLabel}</span>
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
                <p className="sr-empty-sub">Try an actor name, genre, or browse trending below</p>
                <div className="sr-empty-suggestions" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'center' }}>
                  <button className="sr-chip" onClick={() => runSearch('Trending movies')}>
                    Trending Movies
                  </button>
                  <button className="sr-chip" onClick={() => runSearch('Popular movies')}>
                    Popular Movies
                  </button>
                  <button className="sr-chip" onClick={() => runSearch('Top rated movies')}>
                    Top Rated
                  </button>
                </div>
              </div>
            )}

            {!loading && !error && results.length > 0 && (
              <div className="sr-results-header" style={{ display: 'flex' }}>
                <p className="sr-count">
                  {results.length} result{results.length !== 1 ? 's' : ''} found for &quot;{query}&quot;
                </p>
              </div>
            )}

            <div className="sr-grid">
              {loading &&
                Array.from({ length: 12 }).map((_, i) => (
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
                results.map((movie) => {
                  const title = movie.title || movie.name || 'Untitled';
                  const genreList = (movie.genre_ids || [])
                    .slice(0, 3)
                    .map((id) => GENRES[id])
                    .filter(Boolean);
                  const isTV = movie.media_type === 'tv' || (!movie.title && movie.name);
                  const poster =
                    movie.poster_url ||
                    (movie.poster_path ? `/api/tmdb-img/w342${movie.poster_path}` : PLACEHOLDER);
                  return (
                    <div
                      key={`${movie.media_type || 'm'}-${movie.id}`}
                      className="sr-card"
                      onClick={() => navigate(isTV ? `/webseries/${movie.id}` : `/movie/${movie.id}`)}
                    >
                      <div className="sr-card-poster-wrap">
                        <img
                          src={poster}
                          alt={title}
                          className="loaded"
                          loading="lazy"
                          onError={(e) => {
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
                })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
