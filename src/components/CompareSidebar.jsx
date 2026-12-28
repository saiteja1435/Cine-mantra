import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { fetchJSON, postJSON } from '../utils/api';
import { GENRES, PLACEHOLDER, formatYear } from '../utils/constants';
import { CompareIcon, CloseIcon, GeminiIcon } from './Icons';

const MOODS = [
  { id: 'auto', label: '✨ My Taste' },
  { id: 'action', label: '💥 Action' },
  { id: 'romance', label: '💕 Love' },
  { id: 'comedy', label: '😂 Comedy' },
  { id: 'thriller', label: '🔪 Thriller' },
  { id: 'drama', label: '🎭 Drama' },
  { id: 'family', label: '👨‍👩‍👧 Family' },
];

function parseGenreNames(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((g) => (typeof g === 'string' ? g : g?.name || GENRES[g] || ''))
      .filter(Boolean);
  }
  return String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function CompareSidebar() {
  const { compareSlots, compareOpen, setCompareOpen, setCompareSlot, clearCompare } = useApp();
  const { uid } = useAuth();
  const [activeSlot, setActiveSlot] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);

  const [mood, setMood] = useState('auto');
  const [userGenres, setUserGenres] = useState([]); // [{ name, weight }]
  const [tasteLoaded, setTasteLoaded] = useState(false);

  const [comparing, setComparing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const inputRef = useRef(null);
  const timerRef = useRef(null);

  const count = compareSlots.filter(Boolean).length;

  // Build user genre taste profile from Favorites, Watchlist, Watched & Recent history
  useEffect(() => {
    if (!compareOpen) return;
    let cancelled = false;
    (async () => {
      try {
        const [wlRes, rcRes] = await Promise.all([
          fetchJSON('/api/watchlist').catch(() => ({ ok: false, results: [] })),
          fetchJSON('/api/recent').catch(() => ({ ok: false, results: [] })),
        ]);
        const wlItems = wlRes.ok ? wlRes.results || [] : [];
        const rcItems = rcRes.ok ? rcRes.results || [] : [];
        const counts = new Map();

        const addWeight = (names, weight) => {
          for (const name of names) {
            const clean = String(name || '').trim();
            if (!clean) continue;
            counts.set(clean, (counts.get(clean) || 0) + weight);
          }
        };

        // Track movies lacking stored genres so we can fetch up to 5 from TMDB
        const missingIds = [];

        for (const m of wlItems) {
          const w = m.favorite ? 2.5 : m.watched ? 1.8 : 1.0;
          const names = parseGenreNames(m.genres);
          if (names.length) {
            addWeight(names, w);
          } else if (m.movie_id && missingIds.length < 5) {
            missingIds.push({ id: m.movie_id, weight: w });
          }
        }
        for (const m of rcItems.slice(0, 10)) {
          const names = parseGenreNames(m.genres);
          if (names.length) {
            addWeight(names, 0.8);
          } else if (m.movie_id && missingIds.length < 6 && !missingIds.some((x) => x.id === m.movie_id)) {
            missingIds.push({ id: m.movie_id, weight: 0.8 });
          }
        }

        if (missingIds.length) {
          const fetched = await Promise.all(
            missingIds.map((item) =>
              fetchJSON(`/api/movie/${item.id}`)
                .then((d) => ({
                  weight: item.weight,
                  names: (d?.details?.genres || []).map((g) => g.name).filter(Boolean),
                }))
                .catch(() => ({ weight: item.weight, names: [] }))
            )
          );
          for (const f of fetched) addWeight(f.names, f.weight);
        }

        if (cancelled) return;
        const sorted = [...counts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([name, weight]) => ({ name, weight: Math.round(weight * 10) / 10 }));
        setUserGenres(sorted);
      } catch {
        if (!cancelled) setUserGenres([]);
      } finally {
        if (!cancelled) setTasteLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [compareOpen, uid]);

  useEffect(() => {
    if (compareSlots[0] && compareSlots[1]) {
      runCompare(compareSlots[0].id, compareSlots[1].id, mood, userGenres);
    } else {
      setResult(null);
      setError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compareSlots[0]?.id, compareSlots[1]?.id, mood, tasteLoaded]);

  const handleSearchChange = (e) => {
    const q = e.target.value;
    setSearchQuery(q);
    clearTimeout(timerRef.current);
    if (q.trim().length < 2) {
      setSearchResults([]);
      setSearchVisible(false);
      return;
    }
    timerRef.current = setTimeout(async () => {
      setSearching(true);
      setSearchVisible(true);
      try {
        const data = await fetchJSON(`/api/search?q=${encodeURIComponent(q.trim())}`);
        setSearchResults((data.results || []).slice(0, 8));
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
  };

  const handlePick = (movie) => {
    setCompareSlot(activeSlot, movie);
    setActiveSlot(activeSlot === 0 ? 1 : 0);
    setSearchQuery('');
    setSearchResults([]);
    setSearchVisible(false);
  };

  const runCompare = async (id1, id2, activeMood = mood, genres = userGenres) => {
    setComparing(true);
    setError('');
    try {
      const data = await postJSON('/api/movie/compare', {
        movie_id_1: id1,
        movie_id_2: id2,
        mood: activeMood,
        user_genres: genres,
      });
      if (!data.ok) throw new Error(data.error || 'Compare failed');
      setResult(data);
    } catch {
      setError('Failed to compare. Try again.');
      setResult(null);
    } finally {
      setComparing(false);
    }
  };

  const renderResults = () => {
    if (comparing) {
      return (
        <div className="cmp-loading">
          <div className="cmp-spinner" />
          <span>Picking the best movie for your mood...</span>
        </div>
      );
    }
    if (error) {
      return (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', textAlign: 'center', padding: '2rem 0' }}>
          {error}
        </p>
      );
    }
    if (!result) {
      return (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', textAlign: 'center', padding: '2rem 0' }}>
          Pick 2 movies & we&apos;ll recommend the best one for your taste!
        </p>
      );
    }

    const { movie1: m1, movie2: m2, ai, personal_pick: pick } = result;
    const r1 = m1.vote_average || 0;
    const r2 = m2.vote_average || 0;
    const winner = pick ? pick.winner_index : r1 > r2 ? 0 : r2 > r1 ? 1 : -1;
    const match1 = pick?.match1 ?? 0;
    const match2 = pick?.match2 ?? 0;
    const maxVotes = Math.max(m1.vote_count || 1, m2.vote_count || 1);
    const maxPop = Math.max(m1.popularity || 1, m2.popularity || 1);

    const winClass = (v1, v2, idx) => {
      if (v1 === v2) return '';
      return (idx === 0 ? v1 > v2 : v2 > v1) ? 'cmp-val-win' : 'cmp-val-lose';
    };

    const rows = [
      ['Your Match', `${match1}%`, `${match2}%`, match1, match2, 100],
      ['Rating', `⭐ ${r1.toFixed(1)}`, `⭐ ${r2.toFixed(1)}`, r1, r2, null],
      ['Votes', (m1.vote_count || 0).toLocaleString(), (m2.vote_count || 0).toLocaleString(), m1.vote_count || 0, m2.vote_count || 0, maxVotes],
      ['Popularity', (m1.popularity || 0).toFixed(1), (m2.popularity || 0).toFixed(1), m1.popularity || 0, m2.popularity || 0, maxPop],
      ['Runtime', m1.runtime ? `${m1.runtime}m` : '—', m2.runtime ? `${m2.runtime}m` : '—', m1.runtime || 0, m2.runtime || 0, null],
      ['Year', formatYear(m1.release_date), formatYear(m2.release_date), 0, 0, null],
      ['Language', (m1.original_language || '—').toUpperCase(), (m2.original_language || '—').toUpperCase(), 0, 0, null],
      ['Status', m1.status || '—', m2.status || '—', 0, 0, null],
    ];

    return (
      <>
        {pick && (
          <div className="cmp-pick-banner">
            <div className="cmp-pick-badge">👑 BEST PICK FOR YOU</div>
            <div className="cmp-pick-title">{pick.winner_title}</div>
            <div className="cmp-pick-reason">{pick.reason}</div>
            <div className="cmp-match-bars">
              {[
                { label: m1.title, val: match1, win: winner === 0 },
                { label: m2.title, val: match2, win: winner === 1 },
              ].map((row, idx) => (
                <div key={idx} className="cmp-match-row">
                  <span className="cmp-match-name">{row.label}</span>
                  <div className="cmp-match-track">
                    <div
                      className={`cmp-match-fill${row.win ? ' winner' : ''}`}
                      style={{ width: `${row.val}%` }}
                    />
                  </div>
                  <span className={`cmp-match-pct${row.win ? ' winner' : ''}`}>{row.val}%</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="cmp-posters-row">
          {[m1, m2].map((m, idx) => (
            <div key={m.id} className="cmp-poster-wrap">
              <img
                src={m.poster_url || PLACEHOLDER}
                alt={m.title}
                onError={(e) => {
                  e.currentTarget.src = PLACEHOLDER;
                }}
              />
              <div className="cmp-poster-label">{m.title}</div>
              {winner === idx && <div className="cmp-winner-crown">👑</div>}
            </div>
          ))}
        </div>

        {ai && (
          <div className="cmp-ai-section">
            <div className="cmp-ai-label">
              <GeminiIcon size={12} /> AI Pick · Personalized For You
            </div>
            <div className="cmp-ai-text">{ai.analysis || ''}</div>
            {ai.verdict && <div className="cmp-verdict">🏆 {ai.verdict}</div>}
          </div>
        )}

        <table className="cmp-table">
          <thead>
            <tr>
              <td />
              <td style={{ textAlign: 'center', fontWeight: 700, fontSize: '0.72rem', color: 'var(--text)' }}>
                {m1.title.slice(0, 18)}{m1.title.length > 18 ? '…' : ''}
              </td>
              <td style={{ textAlign: 'center', fontWeight: 700, fontSize: '0.72rem', color: 'var(--text)' }}>
                {m2.title.slice(0, 18)}{m2.title.length > 18 ? '…' : ''}
              </td>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, v1, v2, n1, n2, maxN]) => {
              const c1 = n1 !== 0 || n2 !== 0 ? winClass(n1, n2, 0) : '';
              const c2 = n1 !== 0 || n2 !== 0 ? winClass(n1, n2, 1) : '';
              return (
                <tr key={label}>
                  <td>{label}</td>
                  <td>
                    {maxN ? (
                      <div className="cmp-bar-wrap">
                        <div className="cmp-bar" style={{ width: `${Math.round((n1 / maxN) * 100)}%` }} />
                        <span className={c1}>{v1}</span>
                      </div>
                    ) : (
                      <span className={c1}>{v1}</span>
                    )}
                  </td>
                  <td>
                    {maxN ? (
                      <div className="cmp-bar-wrap">
                        <div className="cmp-bar" style={{ width: `${Math.round((n2 / maxN) * 100)}%` }} />
                        <span className={c2}>{v2}</span>
                      </div>
                    ) : (
                      <span className={c2}>{v2}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
          {[m1, m2].map((m) => (
            <Link
              key={m.id}
              to={`/movie/${m.id}`}
              onClick={() => setCompareOpen(false)}
              style={{
                flex: 1,
                textAlign: 'center',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                padding: '0.5rem',
                fontSize: '0.78rem',
                fontWeight: 600,
                color: 'var(--text)',
              }}
            >
              View {m.title.slice(0, 12)}…
            </Link>
          ))}
        </div>
      </>
    );
  };

  return (
    <>
      <div id="cmpSidebar" className={`cmp-sidebar${compareOpen ? ' open' : ''}`}>
        <div className="cmp-sidebar-header">
          <div className="cmp-sidebar-title">
            <CompareIcon size={18} />
            Compare Movies
          </div>
          <button className="cmp-close-btn" onClick={() => setCompareOpen(false)} aria-label="Close">
            <CloseIcon size={16} />
          </button>
        </div>

        {/* User Taste Summary from Watchlist / Favorites / Recent */}
        {userGenres.length > 0 && (
          <div className="cmp-taste-bar">
            <span className="cmp-taste-label">Your Taste:</span>
            {userGenres.slice(0, 3).map((g) => (
              <span key={g.name} className="cmp-taste-pill">
                {g.name}
              </span>
            ))}
          </div>
        )}

        {/* Mood Picker Chips */}
        <div className="cmp-mood-row" role="tablist" aria-label="Choose your mood">
          {MOODS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`cmp-mood-chip${mood === m.id ? ' active' : ''}`}
              onClick={() => setMood(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="cmp-search-wrap">
          <input
            ref={inputRef}
            className="cmp-search-input"
            placeholder="Search a movie to add..."
            autoComplete="off"
            value={searchQuery}
            onChange={handleSearchChange}
            onBlur={() => setTimeout(() => setSearchVisible(false), 200)}
          />
          <div className={`cmp-search-results${searchVisible ? ' visible' : ''}`}>
            {searching && (
              <div style={{ padding: '0.5rem 0.75rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Searching...
              </div>
            )}
            {!searching && searchVisible && !searchResults.length && (
              <div style={{ padding: '0.5rem 0.75rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                No results
              </div>
            )}
            {!searching &&
              searchResults.map((m) => (
                <div key={m.id} className="cmp-search-item" onMouseDown={() => handlePick(m)}>
                  <img
                    className="cmp-search-thumb"
                    src={m.poster_url || PLACEHOLDER}
                    alt={m.title || m.name}
                    onError={(e) => {
                      e.currentTarget.src = PLACEHOLDER;
                    }}
                  />
                  <div className="cmp-search-info">
                    <div className="cmp-search-name">{m.title || m.name || 'Untitled'}</div>
                    <div className="cmp-search-year">{formatYear(m.release_date || m.first_air_date)}</div>
                  </div>
                  <span className="cmp-search-add">+ Slot {activeSlot + 1}</span>
                </div>
              ))}
          </div>
        </div>

        <div className="cmp-slots">
          {[0, 1].map((i) => {
            const m = compareSlots[i];
            return (
              <div
                key={i}
                className={`cmp-slot-card${m ? ' filled' : ''}`}
                onClick={() => {
                  setActiveSlot(i);
                  inputRef.current?.focus();
                }}
              >
                {!m ? (
                  <div className="cmp-slot-empty">Movie {i + 1}</div>
                ) : (
                  <>
                    <img
                      className="cmp-slot-thumb"
                      src={m.poster_url || PLACEHOLDER}
                      alt={m.title || m.name}
                      onError={(e) => {
                        e.currentTarget.src = PLACEHOLDER;
                      }}
                    />
                    <div className="cmp-slot-info">
                      <div className="cmp-slot-name">{m.title || m.name || 'Untitled'}</div>
                      <div className="cmp-slot-year">{formatYear(m.release_date || m.first_air_date)}</div>
                    </div>
                    <button
                      className="cmp-slot-remove"
                      title="Remove"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCompareSlot(i, null);
                      }}
                    >
                      &times;
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className="cmp-action-row">
          <button
            className="cmp-go-btn"
            disabled={!(compareSlots[0] && compareSlots[1])}
            onClick={() => runCompare(compareSlots[0].id, compareSlots[1].id, mood, userGenres)}
          >
            Pick For Me
          </button>
          <button className="cmp-clear-btn" onClick={clearCompare}>
            Clear
          </button>
        </div>

        <div className="cmp-results">{renderResults()}</div>
      </div>

      <button
        id="cmpFab"
        className="cmp-fab"
        title="Compare Movies"
        onClick={() => setCompareOpen(true)}
      >
        <CompareIcon size={20} />
        <span className={`cmp-fab-badge${count > 0 ? ' visible' : ''}`}>{count}</span>
      </button>
    </>
  );
}
