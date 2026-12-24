import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { fetchJSON } from '../utils/api';
import { PLACEHOLDER, formatDate, formatRating } from '../utils/constants';
import { ShareIcon, StarIcon } from '../components/Icons';

const releaseDateOf = (item) => item.release_date || item.first_air_date || '';

export default function PersonPage() {
  const { personId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useApp();

  const [person, setPerson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bioExpanded, setBioExpanded] = useState(false);

  const [credits, setCredits] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [sort, setSort] = useState('newest');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [personId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setPerson(null);
    setBioExpanded(false);

    fetchJSON(`/api/person/${personId}`)
      .then((data) => {
        if (cancelled) return;
        if (!data.ok || !data.person) {
          setError('Person not found.');
          return;
        }
        setPerson(data.person);
        document.title = `${data.person.name || 'Person'} — CineMantra`;
      })
      .catch(() => {
        if (!cancelled) setError('Could not load person details. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    fetchJSON(`/api/person/${personId}/credits`)
      .then((data) => {
        if (!cancelled && data.ok && data.credits?.length) {
          setCredits(data.credits);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [personId]);

  const buckets = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const b = { all: [], telugu: [], tv: [], upcoming: [] };
    const seen = new Set();

    credits.forEach((item) => {
      const media = item.media_type || 'movie';
      const key = `${item.id}_${media}`;
      if (seen.has(key)) return;
      seen.add(key);

      if (media === 'movie') b.all.push(item);

      const rel = releaseDateOf(item);
      if (rel && rel > today) {
        b.upcoming.push(item);
        return;
      }
      if (media === 'tv') {
        b.tv.push(item);
        return;
      }
      if (item.original_language === 'te') {
        b.telugu.push(item);
      }
    });
    return b;
  }, [credits]);

  useEffect(() => {
    const first = ['all', 'telugu', 'tv', 'upcoming'].find((t) => buckets[t].length > 0);
    if (first && !buckets[activeTab]?.length) {
      setActiveTab(first);
    }
  }, [buckets, activeTab]);

  const displayedCredits = useMemo(() => {
    const copy = [...(buckets[activeTab] || [])];
    if (sort === 'newest') return copy.sort((a, b) => releaseDateOf(b).localeCompare(releaseDateOf(a)));
    if (sort === 'oldest') return copy.sort((a, b) => releaseDateOf(a).localeCompare(releaseDateOf(b)));
    if (sort === 'rating') return copy.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
    if (sort === 'popular') return copy.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    return copy;
  }, [buckets, activeTab, sort]);

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    showToast('Link copied!', 'success');
  };

  return (
    <div id="personPage">
      <div className="pp-backdrop-wrap">
        <div
          className="pp-backdrop-img"
          style={person?.profile_url ? { backgroundImage: `url('${person.profile_url}')` } : undefined}
        />
        <div className="pp-backdrop-overlay" />
      </div>

      <div className="pp-container">
        {loading && (
          <div className="pp-skeleton">
            <div className="pp-sk-header">
              <div className="pp-sk-avatar skeleton" />
              <div className="pp-sk-info">
                <div className="skeleton pp-sk-line pp-sk-name" />
                <div className="skeleton pp-sk-line pp-sk-sub" />
                <div className="skeleton pp-sk-line pp-sk-bio1" />
                <div className="skeleton pp-sk-line pp-sk-bio2" />
              </div>
            </div>
          </div>
        )}

        {error && !loading && (
          <div className="pp-error">
            <p>{error}</p>
            <button onClick={() => window.location.reload()} className="pp-retry-btn">
              Try Again
            </button>
          </div>
        )}

        {person && !loading && (
          <div className="pp-content">
            <div className="pp-hero">
              <div className="pp-profile-wrap">
                <div className="pp-profile-ring">
                  <img
                    className="pp-profile-img"
                    src={person.profile_url || PLACEHOLDER}
                    alt={person.name || ''}
                    onError={(e) => {
                      e.currentTarget.src = PLACEHOLDER;
                    }}
                  />
                </div>
                {person.popularity > 0 && (
                  <div className="pp-popularity-badge">
                    <StarIcon size={12} />
                    <span>{person.popularity}</span>
                  </div>
                )}
              </div>

              <div className="pp-hero-info">
                {person.known_for && (
                  <div className="pp-known-dept">Known for · {person.known_for}</div>
                )}
                <h1 className="pp-name">{person.name || 'Unknown'}</h1>
                {person.also_known_as?.length > 0 && (
                  <div className="pp-also-known">{person.also_known_as.slice(0, 3).join(' · ')}</div>
                )}
                <div className="pp-meta-pills">
                  {person.birthday && (
                    <span className="pp-meta-badge pp-meta-pill">
                      🎂 {formatDate(person.birthday, true)}
                    </span>
                  )}
                  {person.birthplace && (
                    <span className="pp-meta-badge pp-meta-pill">📍 {person.birthplace}</span>
                  )}
                  {person.gender && (
                    <span className="pp-meta-badge pp-meta-pill">👤 {person.gender}</span>
                  )}
                  {person.popularity > 0 && (
                    <span className="pp-meta-badge pp-meta-pill">
                      ⭐ {person.popularity} Popularity
                    </span>
                  )}
                </div>

                <div className="pp-action-btns">
                  <a
                    className="pp-btn pp-btn-secondary"
                    href={`https://www.themoviedb.org/person/${person.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    TMDB
                  </a>
                  <button className="pp-btn pp-btn-icon" title="Share" onClick={handleShare}>
                    <ShareIcon size={16} />
                  </button>
                </div>
              </div>
            </div>

            <section className="pp-section">
              <h2 className="pp-section-title">Biography</h2>
              <div className="pp-bio-wrap">
                <p
                  className="pp-bio"
                  style={
                    !bioExpanded && person.biography?.length > 400
                      ? {
                          display: '-webkit-box',
                          WebkitLineClamp: 5,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }
                      : undefined
                  }
                >
                  {person.biography || 'No biography available.'}
                </p>
                {person.biography?.length > 400 && (
                  <button
                    className="pp-bio-toggle"
                    onClick={() => setBioExpanded((prev) => !prev)}
                  >
                    {bioExpanded ? 'Read Less' : 'Read More'}
                  </button>
                )}
              </div>
            </section>

            {credits.length > 0 && (
              <section className="pp-section">
                <div className="pp-row-header">
                  <div>
                    <h2 className="pp-section-title">Filmography</h2>
                    <p className="pp-section-sub">{buckets.all.length} movies</p>
                  </div>
                  <div className="pp-film-controls">
                    <div className="pp-tabs">
                      {[
                        { id: 'all', label: 'All' },
                        { id: 'telugu', label: 'Telugu' },
                        { id: 'tv', label: 'Web Series' },
                        { id: 'upcoming', label: 'Upcoming' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          className={`pp-tab${activeTab === t.id ? ' active' : ''}`}
                          disabled={!buckets[t.id].length}
                          onClick={() => setActiveTab(t.id)}
                        >
                          {t.label} ({buckets[t.id].length})
                        </button>
                      ))}
                    </div>
                    <select
                      className="pp-sort-select"
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option value="newest">Newest First</option>
                      <option value="oldest">Oldest First</option>
                      <option value="rating">Highest Rated</option>
                      <option value="popular">Most Popular</option>
                    </select>
                  </div>
                </div>

                <div className="pp-film-grid">
                  {!displayedCredits.length ? (
                    <p className="pp-empty">Nothing to show.</p>
                  ) : (
                    displayedCredits.map((item) => {
                      const title = item.title || item.name || 'Untitled';
                      const rel = releaseDateOf(item);
                      const isTV = item.media_type === 'tv';
                      return (
                        <div
                          key={`${item.id}-${item.media_type}`}
                          className="pp-film-card"
                          onClick={() => navigate(isTV ? `/webseries/${item.id}` : `/movie/${item.id}`)}
                        >
                          <div className="pp-film-poster">
                            <img
                              src={item.poster_url || PLACEHOLDER}
                              alt={title}
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.src = PLACEHOLDER;
                              }}
                            />
                            <span className="pp-film-rating">
                              <StarIcon size={11} /> {formatRating(item.vote_average)}
                            </span>
                          </div>
                          <div className="pp-film-info">
                            <div className="pp-film-title">{title}</div>
                            <div className="pp-film-year">{rel ? rel.slice(0, 4) : '—'}</div>
                            {item.character && <div className="pp-film-char">{item.character}</div>}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
