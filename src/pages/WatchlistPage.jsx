import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { fetchJSON, postJSON } from '../utils/api';
import { LANG_LABELS, PLACEHOLDER, formatYear } from '../utils/constants';
import { HeartIcon, PlayIcon, StarIcon } from '../components/Icons';

function getRecCategories(lang) {
  const langName = LANG_LABELS[lang] || 'Telugu';
  return [
    { key: 'because_you_liked', label: '🎬 Because You Liked...' },
    { key: 'hidden_gems', label: '💎 Hidden Gems' },
    { key: 'underrated_telugu', label: `🌟 Top ${langName} Picks` },
    { key: 'trending_for_you', label: '🔥 Trending For You' },
    { key: 'weekend_picks', label: '🍿 Weekend Picks' },
  ];
}

export default function WatchlistPage() {
  const { uid } = useAuth();
  const { lang } = useApp();
  const REC_CATEGORIES = useMemo(() => getRecCategories(lang), [lang]);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(
    ['all', 'favorites', 'watching', 'completed'].includes(initialTab) ? initialTab : 'all'
  );
  const [sort, setSort] = useState('recent');
  const [query, setQuery] = useState('');

  // Modals
  const [rateTarget, setRateTarget] = useState(null);
  const [rateVal, setRateVal] = useState(0);
  const [notesTarget, setNotesTarget] = useState(null);
  const [notesVal, setNotesVal] = useState('');
  const [removeTarget, setRemoveTarget] = useState(null);

  // AI sections
  const [taste, setTaste] = useState(null);
  const [tasteLoading, setTasteLoading] = useState(false);
  const [recs, setRecs] = useState(null);
  const [recsLoading, setRecsLoading] = useState(false);

  useEffect(() => {
    document.title = 'My Watchlist — CineMantra';
  }, []);

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && ['all', 'favorites', 'watching', 'completed'].includes(tab)) {
      setFilter(tab);
    }
  }, [searchParams]);

  const loadTaste = useCallback(async () => {
    setTasteLoading(true);
    try {
      const data = await fetchJSON('/api/watchlist/summary');
      setTaste(data.ok && data.result ? data.result : null);
    } catch {
      setTaste(null);
    } finally {
      setTasteLoading(false);
    }
  }, []);

  const loadRecs = useCallback(async () => {
    setRecsLoading(true);
    try {
      const data = await fetchJSON(`/api/watchlist/recommendations?lang=${encodeURIComponent(lang)}`);
      setRecs(data.ok && data.result ? data.result : null);
    } catch {
      setRecs(null);
    } finally {
      setRecsLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchJSON('/api/watchlist')
      .then((data) => {
        if (cancelled) return;
        const list = data.ok ? data.results || [] : [];
        setItems(list);
        if (list.length >= 3) {
          loadTaste();
          loadRecs();
        }
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [uid, loadTaste, loadRecs]);

  const filtered = useMemo(() => {
    let list = [...items];
    if (filter === 'favorites') list = list.filter((m) => m.favorite);
    else if (filter === 'watching') list = list.filter((m) => !m.watched);
    else if (filter === 'completed') list = list.filter((m) => m.watched);

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((m) => (m.title || '').toLowerCase().includes(q));
    }

    if (sort === 'user_rating') list.sort((a, b) => (b.user_rating || 0) - (a.user_rating || 0));
    else if (sort === 'rating') list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (sort === 'release')
      list.sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));
    else if (sort === 'title') list.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    return list;
  }, [items, filter, query, sort]);

  const replaceItem = (updated) => {
    if (!updated) return;
    setItems((prev) => prev.map((m) => (m.movie_id === updated.movie_id ? updated : m)));
  };

  const handleWatched = async (movieId) => {
    const res = await postJSON('/api/watchlist/watched', { movie_id: movieId });
    if (res.ok && res.item) replaceItem(res.item);
  };

  const handleFavorite = async (movieId) => {
    const res = await postJSON('/api/watchlist/favorite', { movie_id: movieId });
    if (res.ok && res.item) replaceItem(res.item);
  };

  const handleSaveRating = async () => {
    if (rateTarget && rateVal) {
      const res = await postJSON('/api/watchlist/rate', {
        movie_id: rateTarget.movie_id,
        user_rating: rateVal,
      });
      if (res.ok && res.item) replaceItem(res.item);
    }
    setRateTarget(null);
  };

  const handleSaveNotes = async () => {
    if (notesTarget) {
      const res = await postJSON('/api/watchlist/notes', {
        movie_id: notesTarget.movie_id,
        notes: notesVal.trim(),
      });
      if (res.ok && res.item) replaceItem(res.item);
    }
    setNotesTarget(null);
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    const id = removeTarget.movie_id;
    await postJSON('/api/watchlist/remove', { movie_id: id });
    setItems((prev) => prev.filter((m) => m.movie_id !== id));
    setRemoveTarget(null);
  };

  const selectFilter = (f) => {
    setFilter(f);
    setSearchParams(f === 'all' ? {} : { tab: f });
  };

  const isFiltered = filter !== 'all' || query.trim().length > 0;
  const hasRecs = recs && REC_CATEGORIES.some((c) => recs[c.key]?.length > 0);

  return (
    <div className="wl-page">
      <div className="wl-header">
        <div className="wl-header-left">
          <h1 className="wl-title">My Watchlist</h1>
          <p className="wl-subtitle">
            {loading ? 'Loading...' : `${items.length} movie${items.length !== 1 ? 's' : ''} saved`}
          </p>
        </div>
        <Link to="/watchlist" className="wl-manage-btn" onClick={() => selectFilter('all')}>
          Manage
        </Link>
      </div>

      <div className="wl-controls">
        <div className="wl-search-wrap">
          <input
            type="text"
            placeholder="Search your watchlist..."
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="wl-filters">
          {[
            { id: 'all', label: 'All' },
            { id: 'watching', label: 'Watching' },
            { id: 'completed', label: 'Completed' },
          ].map((b) => (
            <button
              key={b.id}
              className={`wl-filter${filter === b.id ? ' active' : ''}`}
              onClick={() => selectFilter(b.id)}
            >
              {b.label}
            </button>
          ))}
          <button
            className={`wl-filter${filter === 'favorites' ? ' active' : ''}`}
            onClick={() => selectFilter('favorites')}
          >
            <HeartIcon filled size={12} /> Favorites
          </button>
        </div>
        <select className="wl-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="recent">Recently Added</option>
          <option value="user_rating">My Rating</option>
          <option value="rating">TMDB Rating</option>
          <option value="release">Release Date</option>
          <option value="title">Title A–Z</option>
        </select>
      </div>

      <div className="wl-grid">
        {loading &&
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="wl-card wl-card-skel">
              <div className="wl-card-poster skeleton" />
              <div className="wl-card-body">
                <div className="wl-skel-line w70 skeleton" />
                <div className="wl-skel-line w45 skeleton" />
              </div>
            </div>
          ))}

        {!loading &&
          filtered.map((m) => {
            const status = m.favorite ? 'favorite' : m.watched ? 'completed' : 'watching';
            const statusLabel = m.favorite ? '❤ Favorite' : m.watched ? '✓ Completed' : '▶ Watching';
            const rating = m.rating ? Number(m.rating).toFixed(1) : '—';
            const userRating = m.user_rating ? Number(m.user_rating).toFixed(1) : null;
            const hasNotes = m.notes && m.notes.trim().length > 0;

            return (
              <div
                key={m.movie_id}
                className="wl-card"
                onClick={() => navigate(`/movie/${m.movie_id}`)}
              >
                <div className="wl-card-poster">
                  <img
                    src={m.poster || PLACEHOLDER}
                    alt={m.title}
                    className="loaded"
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = PLACEHOLDER;
                    }}
                  />
                  <span className={`wl-status-badge ${status}`}>{statusLabel}</span>
                  <span className="wl-rating-badge">
                    <StarIcon size={9} /> {rating}
                  </span>
                  {userRating && <span className="wl-user-rating">★ {userRating}</span>}
                  {hasNotes && <span className="wl-notes-dot" title="Has notes" />}
                  <div className="wl-card-overlay">
                    <button
                      className={`wl-ov-btn${m.watched ? ' active' : ''}`}
                      title={m.watched ? 'Mark Unwatched' : 'Mark Watched'}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleWatched(m.movie_id);
                      }}
                    >
                      ✓
                    </button>
                    <button
                      className="wl-ov-btn"
                      title="View Details"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/movie/${m.movie_id}`);
                      }}
                    >
                      <PlayIcon />
                    </button>
                    <button
                      className={`wl-ov-btn${m.favorite ? ' fav-active' : ''}`}
                      title={m.favorite ? 'Remove Favorite' : 'Add Favorite'}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleFavorite(m.movie_id);
                      }}
                    >
                      <HeartIcon filled={Boolean(m.favorite)} size={14} />
                    </button>
                    <button
                      className="wl-ov-btn rate-btn"
                      title="Rate"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRateTarget(m);
                        setRateVal(m.user_rating || 0);
                      }}
                    >
                      ★
                    </button>
                    <button
                      className="wl-ov-btn"
                      title="Notes"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNotesTarget(m);
                        setNotesVal(m.notes || '');
                      }}
                    >
                      ✎
                    </button>
                    <button
                      className="wl-ov-btn danger"
                      title="Remove"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRemoveTarget(m);
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </div>
                <div className="wl-card-body">
                  <div className="wl-card-title">{m.title}</div>
                  <div className="wl-card-meta">
                    <span>{formatYear(m.release_date)}</span>
                    <span className="wl-card-meta-dot">•</span>
                    <span>
                      <StarIcon size={9} /> {rating}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      {!loading && !filtered.length && (
        <div className="wl-empty">
          <h2 className="wl-empty-title">
            {isFiltered ? 'No movies match your filter' : 'Your Watchlist is Empty'}
          </h2>
          <p className="wl-empty-sub">
            {isFiltered
              ? 'Try a different filter or search term.'
              : 'Start adding movies to keep track of what you want to watch.'}
          </p>
          <Link to="/" className="btn-primary wl-empty-btn">
            <PlayIcon /> Discover Movies
          </Link>
        </div>
      )}

      {/* AI Taste Profile */}
      {(tasteLoading || taste) && (
        <section className="wl-ai-section">
          <div className="wl-section-header">
            <h2 className="wl-section-title">✨ Your AI Taste Profile</h2>
            <button
              className={`wl-refresh-btn${tasteLoading ? ' spinning' : ''}`}
              title="Refresh analysis"
              onClick={loadTaste}
            >
              ↻
            </button>
          </div>
          <div className="wl-taste-card">
            {tasteLoading ? (
              <div className="wl-taste-skel">
                <div className="wl-skel-line w90 skeleton" />
                <div className="wl-skel-line w75 skeleton" />
                <div className="wl-skel-line w60 skeleton" />
              </div>
            ) : (
              taste && (
                <>
                  {taste.mood && <div className="wl-taste-mood">🎭 {taste.mood}</div>}
                  <p className="wl-taste-summary">{taste.taste_summary || ''}</p>
                  <div className="wl-taste-grid">
                    {taste.favorite_genres?.length > 0 && (
                      <div className="wl-taste-stat">
                        <div className="wl-taste-stat-label">Favorite Genres</div>
                        <div className="wl-taste-chips">
                          {taste.favorite_genres.map((v) => (
                            <span key={v} className="wl-taste-chip">
                              {v}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {taste.favorite_actors?.length > 0 && (
                      <div className="wl-taste-stat">
                        <div className="wl-taste-stat-label">Favorite Actors</div>
                        <div className="wl-taste-chips">
                          {taste.favorite_actors.map((v) => (
                            <span key={v} className="wl-taste-chip">
                              {v}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {taste.favorite_directors?.length > 0 && (
                      <div className="wl-taste-stat">
                        <div className="wl-taste-stat-label">Favorite Directors</div>
                        <div className="wl-taste-chips">
                          {taste.favorite_directors.map((v) => (
                            <span key={v} className="wl-taste-chip">
                              {v}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {taste.preferred_runtime && (
                      <div className="wl-taste-stat">
                        <div className="wl-taste-stat-label">Preferred Runtime</div>
                        <div className="wl-taste-value">{taste.preferred_runtime}</div>
                      </div>
                    )}
                    {taste.preferred_years && (
                      <div className="wl-taste-stat">
                        <div className="wl-taste-stat-label">Preferred Years</div>
                        <div className="wl-taste-value">{taste.preferred_years}</div>
                      </div>
                    )}
                  </div>
                  <p style={{ fontSize: '0.65rem', color: 'var(--text-dim)', marginTop: '1rem', textAlign: 'right' }}>
                    Generated by Gemini based on your watchlist.
                  </p>
                </>
              )
            )}
          </div>
        </section>
      )}

      {/* AI Personalized Recs */}
      {(recsLoading || hasRecs) && (
        <section className="wl-ai-section">
          <div className="wl-section-header">
            <h2 className="wl-section-title">⭐ Recommended For You</h2>
          </div>
          {recsLoading
            ? REC_CATEGORIES.map((cat) => (
                <div key={cat.key} className="wl-rec-row">
                  <div className="wl-rec-row-title">{cat.label}</div>
                  <div className="wl-rec-scroll">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="wl-rec-card wl-rec-skel">
                        <div className="wl-rec-skel-poster skeleton" />
                      </div>
                    ))}
                  </div>
                </div>
              ))
            : REC_CATEGORIES.map((cat) => {
                const list = recs?.[cat.key];
                if (!list?.length) return null;
                return (
                  <div key={cat.key} className="wl-rec-row">
                    <div className="wl-rec-row-title">{cat.label}</div>
                    <div className="wl-rec-scroll">
                      {list.map((m, i) => (
                        <div
                          key={m.movie_id || i}
                          className="wl-rec-card"
                          onClick={() => m.movie_id && navigate(`/movie/${m.movie_id}`)}
                        >
                          <div className="wl-rec-poster-wrap">
                            <img
                              src={m.poster_url || PLACEHOLDER}
                              alt={m.title}
                              className="loaded"
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.src = PLACEHOLDER;
                              }}
                            />
                          </div>
                          <div className="wl-rec-body">
                            <div className="wl-rec-title">
                              {m.title}
                              {m.release_date ? ` (${m.release_date.slice(0, 4)})` : ''}
                            </div>
                            {m.reason && <div className="wl-rec-reason">{m.reason}</div>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
        </section>
      )}

      {/* Rate Modal */}
      <div
        className={`wl-modal${rateTarget ? ' open' : ''}`}
        onClick={(e) => e.target === e.currentTarget && setRateTarget(null)}
      >
        <div className="wl-modal-box">
          <h3>Rate this Movie</h3>
          <p style={{ fontWeight: 700, color: 'var(--text)', marginBottom: '1rem' }}>
            {rateTarget?.title}
          </p>
          <div className="wl-star-row">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
              <button
                key={v}
                className={`wl-star-btn${v <= rateVal ? ' selected' : ''}`}
                onClick={() => setRateVal(v)}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="wl-modal-actions" style={{ marginTop: '1.25rem' }}>
            <button className="wl-modal-cancel" onClick={() => setRateTarget(null)}>
              Cancel
            </button>
            <button className="wl-modal-confirm" onClick={handleSaveRating}>
              Save Rating
            </button>
          </div>
        </div>
      </div>

      {/* Notes Modal */}
      <div
        className={`wl-modal${notesTarget ? ' open' : ''}`}
        onClick={(e) => e.target === e.currentTarget && setNotesTarget(null)}
      >
        <div className="wl-modal-box">
          <h3>Personal Notes</h3>
          <p style={{ fontWeight: 700, color: 'var(--text)', marginBottom: '0.75rem' }}>
            {notesTarget?.title}
          </p>
          <textarea
            className="wl-notes-input"
            placeholder="Write your thoughts about this movie..."
            rows={4}
            value={notesVal}
            onChange={(e) => setNotesVal(e.target.value)}
          />
          <div className="wl-modal-actions" style={{ marginTop: '1rem' }}>
            <button className="wl-modal-cancel" onClick={() => setNotesTarget(null)}>
              Cancel
            </button>
            <button className="wl-modal-confirm" onClick={handleSaveNotes}>
              Save Notes
            </button>
          </div>
        </div>
      </div>

      {/* Remove Confirm Modal */}
      <div
        className={`wl-modal${removeTarget ? ' open' : ''}`}
        onClick={(e) => e.target === e.currentTarget && setRemoveTarget(null)}
      >
        <div className="wl-modal-box">
          <h3>Remove from Watchlist?</h3>
          <p>&quot;{removeTarget?.title}&quot; will be removed from your watchlist.</p>
          <div className="wl-modal-actions">
            <button className="wl-modal-cancel" onClick={() => setRemoveTarget(null)}>
              Cancel
            </button>
            <button className="wl-modal-confirm" onClick={handleConfirmRemove}>
              Remove
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
