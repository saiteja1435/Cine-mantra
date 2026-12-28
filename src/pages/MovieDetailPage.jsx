import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { fetchJSON, postJSON } from '../utils/api';
import {
  IMG_ORIG,
  IMG_W185,
  IMG_W342,
  PLACEHOLDER,
  formatDate,
  formatRuntime,
} from '../utils/constants';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  GeminiIcon,
  HeartIcon,
  PlayIcon,
  PlusIcon,
  ShareIcon,
  StarIcon,
  YouTubeIcon,
} from '../components/Icons';
import MovieCard, { MovieCardSkeleton } from '../components/MovieCard';
import VideoModal from '../components/VideoModal';
import Lightbox from '../components/Lightbox';
import ShareSheet from '../components/ShareSheet';

const VG_TABS = [
  { id: 'behind', label: 'Behind The Scenes', url: (q) => `/api/youtube/behind?q=${q}` },
  { id: 'featurettes', label: 'Featurettes', url: (q) => `/api/youtube/featurettes?q=${q}` },
  { id: 'interviews', label: 'Cast Interviews', url: (q) => `/api/youtube/interviews?q=${q}` },
  { id: 'deleted', label: 'Deleted Scenes', url: (q) => `/api/youtube/deleted?q=${q}` },
  { id: 'songs', label: 'Movie Songs', url: (q) => `/api/youtube/songs?q=${q}` },
];

function starString(score) {
  const full = Math.round((score || 0) / 2);
  return '★'.repeat(Math.max(0, full)) + '☆'.repeat(Math.max(0, 5 - full));
}

function ScrollCarousel({ children, className }) {
  const ref = useRef(null);
  return (
    <div className="md-scroll-wrap">
      <button
        className="scroll-btn scroll-left"
        aria-label="Scroll left"
        onClick={() => ref.current?.scrollBy({ left: -400, behavior: 'smooth' })}
      >
        <ChevronLeftIcon />
      </button>
      <div className={className} ref={ref}>
        {children}
      </div>
      <button
        className="scroll-btn scroll-right"
        aria-label="Scroll right"
        onClick={() => ref.current?.scrollBy({ left: 400, behavior: 'smooth' })}
      >
        <ChevronRightIcon />
      </button>
    </div>
  );
}

export default function MovieDetailPage() {
  const { movieId } = useParams();
  const numericId = parseInt(movieId, 10);
  const navigate = useNavigate();
  const { showToast, openAuthModal } = useApp();
  const { uid, displayName, isLoggedIn } = useAuth();

  const [details, setDetails] = useState(null);
  const [credits, setCredits] = useState({ cast: [], crew: [] });
  const [images, setImages] = useState({ backdrops: [] });
  const [loadError, setLoadError] = useState('');

  // Watchlist / fav state
  const [wlItem, setWlItem] = useState(null);

  // Trailer & video gallery
  const [trailer, setTrailer] = useState(undefined); // undefined = loading, null = unavailable
  const [vgData, setVgData] = useState({});
  const [vgActive, setVgActive] = useState(null);
  const [vgLoading, setVgLoading] = useState(false);

  // AI Review Summary
  const [aiReviewState, setAiReviewState] = useState({ status: 'loading', data: null });

  // Latest News
  const [newsItems, setNewsItems] = useState([]);
  const [newsLoading, setNewsLoading] = useState(false);

  // OTT Providers
  const [ottState, setOttState] = useState({ status: 'loading', data: null });

  // Grouped recommendations
  const [recTabs, setRecTabs] = useState([]);
  const [recActive, setRecActive] = useState(null);
  const [recLoading, setRecLoading] = useState(true);

  // AI Recommendations
  const [aiRecState, setAiRecState] = useState({ status: 'loading', reason: '', recs: [] });

  // User Reviews
  const [reviews, setReviews] = useState([]);
  const [reviewStats, setReviewStats] = useState({ avg: 0, count: 0 });
  const [myReview, setMyReview] = useState(null);
  const [userRating, setUserRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [postingReview, setPostingReview] = useState(false);

  // Modals
  const [videoModal, setVideoModal] = useState(null);
  const [lightboxSrc, setLightboxSrc] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);

  // Scroll to top when movieId changes
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [movieId]);

  // Main fetch
  useEffect(() => {
    let cancelled = false;
    setDetails(null);
    setLoadError('');
    setTrailer(undefined);
    setVgData({});
    setVgActive(null);
    setAiReviewState({ status: 'loading', data: null });
    setNewsItems([]);
    setOttState({ status: 'loading', data: null });
    setRecTabs([]);
    setRecActive(null);
    setRecLoading(true);
    setAiRecState({ status: 'loading', reason: '', recs: [] });

    fetchJSON(`/api/movie/${movieId}`)
      .then((data) => {
        if (cancelled) return;
        if (!data.ok || !data.details) {
          setLoadError('Failed to load movie.');
          return;
        }
        const det = data.details;
        setDetails(det);
        setCredits(data.credits || { cast: [], crew: [] });
        setImages(data.images || { backdrops: [] });
        document.title = `${det.title || 'Movie'} — CineMantra`;

        const movieName = det.title || det.original_title || '';

        // Track recent
        postJSON('/api/recent/add', {
          movie_id: numericId,
          title: det.title || '',
          poster: det.poster_url || '',
          backdrop: det.backdrop_url || '',
          rating: det.vote_average || 0,
          release_date: det.release_date || '',
        }).catch(() => {});

        // Videos / Trailer
        fetchJSON(`/api/movie/${movieId}/videos`)
          .then((v) => {
            if (!cancelled) setTrailer(v.ok && v.trailer?.key ? v.trailer : null);
          })
          .catch(() => {
            if (!cancelled) setTrailer(null);
          });

        // OTT
        fetchJSON(`/api/movie/${movieId}/streaming`)
          .then((s) => {
            if (!cancelled) setOttState({ status: 'done', data: s });
          })
          .catch(() => {
            if (!cancelled) setOttState({ status: 'done', data: null });
          });

        // Grouped Recommendations
        fetchJSON(`/api/movie/${movieId}/recommendations`)
          .then((r) => {
            if (cancelled) return;
            if (!r.ok) {
              setRecTabs([]);
              return;
            }
            const tabs = [
              { id: 'recommended', icon: '⭐', data: r.recommended },
              { id: 'genre', icon: '🎭', data: r.genre },
              { id: 'actor', icon: '🏆', data: r.actor },
              { id: 'director', icon: '🎬', data: r.director },
            ].filter((t) => t.data?.movies?.length);
            setRecTabs(tabs);
            if (tabs.length) setRecActive(tabs[0].id);
          })
          .catch(() => {
            if (!cancelled) setRecTabs([]);
          })
          .finally(() => {
            if (!cancelled) setRecLoading(false);
          });

        // AI Recommendations
        postJSON('/api/ai/recommend', { movie_id: numericId })
          .then((res) => {
            if (cancelled) return;
            if (res.ok && res.result?.recommendations?.length) {
              setAiRecState({
                status: 'ready',
                reason: res.result.reason || '',
                recs: res.result.recommendations,
              });
            } else {
              setAiRecState({ status: 'empty', reason: '', recs: [] });
            }
          })
          .catch(() => {
            if (!cancelled) setAiRecState({ status: 'empty', reason: '', recs: [] });
          });

        if (movieName) {
          const enc = encodeURIComponent(movieName);

          // Video Gallery Tabs
          setVgLoading(true);
          Promise.all(
            VG_TABS.map((tab) =>
              fetchJSON(tab.url(enc))
                .then((d) => ({ id: tab.id, videos: d.ok ? d.results || [] : [] }))
                .catch(() => ({ id: tab.id, videos: [] }))
            )
          ).then((results) => {
            if (cancelled) return;
            const map = {};
            let first = null;
            results.forEach(({ id, videos }) => {
              map[id] = videos;
              if (!first && videos.length) first = id;
            });
            setVgData(map);
            setVgActive(first);
            setVgLoading(false);
          });

          // AI Review Summary
          const params = new URLSearchParams();
          if (det.release_date) params.set('release_date', det.release_date);
          if (det.status) params.set('status', det.status);
          if (det.vote_average) params.set('tmdb_rating', String(det.vote_average));
          fetchJSON(`/api/aireview/${enc}${params.toString() ? `?${params}` : ''}`)
            .then((res) => {
              if (cancelled) return;
              if (res.unreleased) {
                setAiReviewState({ status: 'unreleased', data: null });
              } else if (res.ok && res.result) {
                setAiReviewState({ status: 'ready', data: res.result });
              } else {
                setAiReviewState({ status: 'empty', data: null });
              }
            })
            .catch(() => {
              if (!cancelled) setAiReviewState({ status: 'empty', data: null });
            });

          // Latest News
          setNewsLoading(true);
          fetchJSON(`/api/latestnews/${enc}`)
            .then((res) => {
              if (!cancelled && res.ok) setNewsItems(res.results || []);
            })
            .catch(() => {})
            .finally(() => {
              if (!cancelled) setNewsLoading(false);
            });
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError('Failed to load movie.');
      });

    return () => {
      cancelled = true;
    };
  }, [movieId, numericId]);

  // Watchlist status & user reviews (re-sync on auth UID change)
  useEffect(() => {
    fetchJSON(`/api/watchlist/status/${numericId}`)
      .then((res) => setWlItem(res.item || null))
      .catch(() => {});

    fetchJSON(`/api/movie/${movieId}/reviews`)
      .then((data) => {
        if (data.ok) {
          setReviews(data.reviews || []);
          setReviewStats(data.stats || { avg: 0, count: 0 });
          setMyReview(data.my_review || null);
          if (data.my_review) {
            setUserRating(data.my_review.rating);
            setReviewText(data.my_review.review_text || '');
          }
        }
      })
      .catch(() => {});
  }, [movieId, numericId, uid]);

  const moviePayload = () => ({
    movie_id: numericId,
    title: details?.title || '',
    poster: details?.poster_url || '',
    backdrop: details?.backdrop_url || '',
    rating: details?.vote_average || 0,
    release_date: details?.release_date || '',
  });

  const handleToggleWatchlist = async () => {
    try {
      if (wlItem) {
        await postJSON('/api/watchlist/remove', { movie_id: numericId });
        setWlItem(null);
        showToast('Removed from Watchlist', 'info');
      } else {
        const res = await postJSON('/api/watchlist/add', moviePayload());
        setWlItem(res.item || null);
        showToast('Added to Watchlist', 'success');
      }
    } catch {
      showToast('Failed to update Watchlist', 'error');
    }
  };

  const handleToggleFavorite = async () => {
    try {
      const res = await postJSON('/api/watchlist/favorite', moviePayload());
      setWlItem(res.item || null);
      showToast(
        res.favorite ? '♥ Added to Favorites' : 'Removed from Favorites',
        res.favorite ? 'success' : 'info'
      );
    } catch {
      showToast('Failed to update Favorites', 'error');
    }
  };

  const handleShare = () => {
    const title = details?.title || document.title;
    const url = window.location.href;
    if (navigator.share) {
      navigator.share({ title, url }).catch(() => setShareOpen(true));
    } else {
      setShareOpen(true);
    }
  };

  const handleSubmitReview = async () => {
    if (!userRating) {
      showToast('Please select a rating', 'error');
      return;
    }
    setPostingReview(true);
    try {
      const res = await postJSON(`/api/movie/${movieId}/reviews`, {
        rating: userRating,
        review_text: reviewText.trim(),
        display_name: displayName || 'User',
      });
      if (res.ok) {
        showToast('Review posted!', 'success');
        setReviews(res.reviews || []);
        setReviewStats(res.stats || { avg: 0, count: 0 });
        setMyReview(res.my_review || null);
      } else {
        showToast(res.error || 'Failed to post review', 'error');
      }
    } catch {
      showToast('Network error', 'error');
    } finally {
      setPostingReview(false);
    }
  };

  // Extract key crew roles
  const crewRoles = [];
  const seenRoles = new Set();
  const roleLabelMap = {
    Director: 'Director',
    Producer: 'Producer',
    Writer: 'Writer',
    Screenplay: 'Writer',
    'Original Music Composer': 'Music',
  };
  (credits.crew || []).forEach((p) => {
    const label = roleLabelMap[p.job];
    if (label && !seenRoles.has(label)) {
      seenRoles.add(label);
      crewRoles.push({ label, name: p.name });
    }
  });

  const renderOttCard = (provider, actionClass, actionLabel, isYt = false) => (
    <a
      key={`${provider.id}-${actionLabel}`}
      className={`ott-card${isYt ? ' ott-youtube' : ''}`}
      href={provider.url || '#'}
      target="_blank"
      rel="noopener noreferrer"
      title={`Open ${details?.title || 'movie'} on ${provider.name}`}
    >
      <div className="ott-logo-wrap">
        {isYt ? (
          <YouTubeIcon size={28} />
        ) : provider.logo ? (
          <img
            src={provider.logo}
            alt={provider.name}
            loading="lazy"
            className="loaded"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : (
          <div className="ott-logo-placeholder">{(provider.name || '').slice(0, 2).toUpperCase()}</div>
        )}
      </div>
      <div className="ott-card-name">{provider.name}</div>
      <div className={`ott-card-action ${actionClass}`}>
        {actionLabel} ↗
      </div>
    </a>
  );

  const ottData = ottState.data;
  const hasAnyOtt =
    ottData &&
    ((ottData.stream?.length || 0) +
      (ottData.rent?.length || 0) +
      (ottData.buy?.length || 0) >
      0 ||
      Boolean(ottData.youtube_provider));

  const activeRecTab = recTabs.find((t) => t.id === recActive);

  return (
    <div id="moviePage">
      <div className="md-back-bar">
        <button
          className="md-back-btn"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
        >
          <ChevronLeftIcon size={18} />
          Back
        </button>
      </div>

      {/* Backdrop */}
      <div className="md-backdrop-wrap">
        <div
          className={`md-backdrop-img${!details ? ' skeleton' : ''}`}
          style={
            details
              ? details.backdrop_url
                ? { backgroundImage: `url('${details.backdrop_url}')` }
                : { background: 'linear-gradient(135deg, #0D1B2A 0%, #1A2A4A 100%)' }
              : undefined
          }
        />
        <div className="md-backdrop-overlay" />
      </div>

      <div className="md-container">
        {/* Top Poster + Info */}
        <div className="md-top">
          <div className="md-poster-wrap">
            {!details ? (
              <div className="md-poster skeleton" />
            ) : (
              <img
                className="md-poster loaded"
                src={details.poster_url || PLACEHOLDER}
                alt={details.title || ''}
                onError={(e) => {
                  e.currentTarget.src = PLACEHOLDER;
                }}
              />
            )}
          </div>

          <div className="md-info">
            {loadError ? (
              <h1 className="md-title">{loadError}</h1>
            ) : !details ? (
              <>
                <div className="md-title-skel skeleton" />
                <div className="md-tagline-skel skeleton" />
                <div className="md-meta-row">
                  <span className="md-meta-skel skeleton" />
                  <span className="md-meta-skel skeleton" />
                  <span className="md-meta-skel skeleton" />
                </div>
              </>
            ) : (
              <>
                <h1 className="md-title">{details.title || 'Untitled'}</h1>
                <div className="md-tagline">{details.tagline || ''}</div>

                <div className="md-meta-row">
                  <span className="md-badge rating">
                    <StarIcon size={13} />{' '}
                    {details.vote_average ? details.vote_average.toFixed(1) : '—'}{' '}
                    <span style={{ color: 'var(--text-dim)', fontWeight: 400 }}>
                      ({(details.vote_count || 0).toLocaleString()})
                    </span>
                  </span>
                  <span className="md-badge">{formatDate(details.release_date)}</span>
                  <span className="md-badge">{formatRuntime(details.runtime)}</span>
                  <span
                    className={`md-badge ${
                      (details.status || '').toLowerCase() === 'released'
                        ? 'status-released'
                        : 'status-upcoming'
                    }`}
                  >
                    {details.status || '—'}
                  </span>
                </div>

                <div className="md-genres">
                  {(details.genres || []).map((g) => (
                    <span key={g.id || g.name} className="genre-tag">
                      {g.name}
                    </span>
                  ))}
                </div>
              </>
            )}

            <div className="md-actions">
              {trailer?.key && (
                <button
                  className="btn-primary"
                  onClick={() => setVideoModal({ key: trailer.key, title: trailer.name })}
                >
                  <PlayIcon />
                  Watch Trailer
                </button>
              )}
              <button
                className={`btn-icon${wlItem?.favorite ? ' btn-active' : ''}`}
                aria-label="Favorites"
                title="Add to Favorites"
                onClick={handleToggleFavorite}
              >
                <HeartIcon filled={Boolean(wlItem?.favorite)} />
              </button>
              <button
                className={`btn-secondary${wlItem ? ' btn-active' : ''}`}
                onClick={handleToggleWatchlist}
              >
                <PlusIcon />
                <span className="btn-label">{wlItem ? '✓ In Watchlist' : 'Watchlist'}</span>
              </button>
              <Link
                className="btn-secondary"
                to={`/book/${movieId}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '.4rem', textDecoration: 'none' }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                  <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                  <line x1="1" y1="10" x2="23" y2="10" />
                </svg>
                Book Tickets
              </Link>
              <button className="btn-icon" aria-label="Share" onClick={handleShare}>
                <ShareIcon />
              </button>
            </div>

            {details && (
              <>
                <p className="md-overview">{details.overview || 'No overview available.'}</p>
                <div className="md-stats">
                  <div className="md-stat">
                    <div className="md-stat-label">Original Title</div>
                    <div className="md-stat-value">{details.original_title || '—'}</div>
                  </div>
                  <div className="md-stat">
                    <div className="md-stat-label">Language</div>
                    <div className="md-stat-value">{(details.original_language || '—').toUpperCase()}</div>
                  </div>
                </div>
                <div className="md-companies">
                  {(details.production_companies || []).slice(0, 5).map((c) => (
                    <span key={c.id || c.name} className="md-company">
                      {c.name}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Embedded Trailer */}
        <section className="md-trailer-section md-section">
          <h2 className="md-section-title">Main Trailer</h2>
          {trailer === null && <p className="md-empty">Trailer not available.</p>}
          {trailer?.key && (
            <>
              <div className="md-trailer-embed">
                <iframe
                  src={`https://www.youtube.com/embed/${trailer.key}?autoplay=0&rel=0&modestbranding=1`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  frameBorder="0"
                  title={trailer.name || 'Main Trailer'}
                />
              </div>
              <div className="md-trailer-meta">
                <span className="md-trailer-title">{trailer.name || 'Main Trailer'}</span>
              </div>
            </>
          )}
        </section>

        {/* Video Gallery */}
        {(vgLoading || vgActive) && (
          <section className="md-section">
            <h2 className="md-section-title">Videos</h2>
            <div className="vg-tabs">
              {!vgLoading &&
                VG_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    className={`vg-tab${vgActive === tab.id ? ' active' : ''}`}
                    disabled={!(vgData[tab.id]?.length)}
                    onClick={() => setVgActive(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
            </div>
            <ScrollCarousel className="yt-row">
              {vgLoading
                ? Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="vg-skel-card">
                      <div className="vg-skel-thumb skeleton" />
                      <div className="vg-skel-line w80 skeleton" />
                      <div className="vg-skel-line w55 skeleton" />
                    </div>
                  ))
                : (vgData[vgActive] || []).map((v) => (
                    <div
                      key={v.videoId}
                      className="yt-card"
                      onClick={() => setVideoModal({ key: v.videoId, title: v.title })}
                    >
                      <div className="yt-thumb-wrap">
                        <img
                          src={v.thumbnail || PLACEHOLDER}
                          alt={v.title}
                          className="loaded"
                          loading="lazy"
                          onError={(e) => {
                            if (e.currentTarget.dataset.fallback) return;
                            e.currentTarget.dataset.fallback = '1';
                            e.currentTarget.src = PLACEHOLDER;
                          }}
                        />
                        <div className="yt-play-overlay">
                          <div className="yt-play-btn">
                            <PlayIcon />
                          </div>
                        </div>
                        {v.duration && <span className="yt-duration">{v.duration}</span>}
                      </div>
                      <div className="yt-info">
                        <div className="yt-title">{v.title}</div>
                        <div className="yt-meta">
                          <span>{v.channel}</span>
                          {v.publishedAt && (
                            <>
                              <span className="yt-meta-dot">•</span>
                              <span>{v.publishedAt}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
            </ScrollCarousel>
          </section>
        )}

        {/* AI Review Summary */}
        {aiReviewState.status !== 'empty' && (
          <section className="md-section">
            <h2 className="md-section-title">⭐ AI Review Summary</h2>
            <div className="air-card">
              {aiReviewState.status === 'loading' && (
                <>
                  <div className="air-skel-header">
                    <div className="air-skel-score skeleton" />
                    <div className="air-skel-sentiment skeleton" />
                  </div>
                  <div className="air-skel-line w90 skeleton" />
                  <div className="air-skel-line w80 skeleton" />
                  <div className="air-skel-line w70 skeleton" />
                </>
              )}
              {aiReviewState.status === 'unreleased' && (
                <p className="air-unreleased">🎬 AI Review will be available after movie release.</p>
              )}
              {aiReviewState.status === 'ready' && (() => {
                const r = aiReviewState.data;
                const sentiment = (r.overall_sentiment || '').toLowerCase();
                const sentClass =
                  sentiment === 'positive'
                    ? 'very-positive'
                    : sentiment === 'negative'
                      ? 'negative'
                      : 'mixed';
                return (
                  <>
                    <div className="air-block-label">Summary</div>
                    <p className="air-summary-text">{r.summary}</p>
                    <div className="air-divider" />
                    <div className="air-header">
                      <span className={`air-sentiment ${sentClass}`}>{r.overall_sentiment}</span>
                      <span className="air-score-badge">
                        <span className="air-stars">{starString(r.rating_estimate)}</span>
                        {r.rating_estimate} / 10
                      </span>
                      <span className="air-gemini-badge">
                        <GeminiIcon size={12} /> Gemini
                      </span>
                    </div>
                    <div className="air-divider" />
                    <div className="air-pc-grid">
                      <div>
                        <div className="air-block-label">✅ Pros</div>
                        <ul className="air-list air-pros">
                          {(r.pros || []).map((p, i) => (
                            <li key={i}>
                              <span className="air-icon">✓</span>
                              {p}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <div className="air-block-label">❌ Cons</div>
                        <ul className="air-list air-cons">
                          {(r.cons || []).map((c, i) => (
                            <li key={i}>
                              <span className="air-icon">✗</span>
                              {c}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <div className="air-divider" />
                    <div className="air-block-label">✨ Highlights</div>
                    <div className="air-highlights">
                      {(r.highlights || []).map((h, i) => (
                        <span key={i} className="air-highlight-chip">
                          {h}
                        </span>
                      ))}
                    </div>
                    {r.audience_verdict && (
                      <>
                        <div className="air-divider" />
                        <div className="air-block-label">💬 Audience Verdict</div>
                        <p className="air-summary-text" style={{ fontStyle: 'italic' }}>
                          {r.audience_verdict}
                        </p>
                      </>
                    )}
                    <div className="air-divider" />
                    <div className="air-block-label">🎯 Recommended For</div>
                    <div className="air-chips">
                      {(r.recommended_for || []).map((a, i) => (
                        <span key={i} className="air-chip">
                          {a}
                        </span>
                      ))}
                    </div>
                    <p className="air-footer">Generated by Gemini after analyzing IMDb user reviews.</p>
                  </>
                );
              })()}
            </div>
          </section>
        )}

        {/* Latest Reviews & News */}
        {(newsLoading || newsItems.length > 0) && (
          <section className="md-section">
            <h2 className="md-section-title">Latest Reviews &amp; News</h2>
            <ScrollCarousel className="lnews-row">
              {newsLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="lnews-card is-skeleton">
                      <div className="lnews-img-wrap skeleton" />
                      <div className="lnews-body">
                        <div className="lnews-skel-line w40 skeleton" />
                        <div className="lnews-skel-line w90 skeleton" />
                        <div className="lnews-skel-line w70 skeleton" />
                      </div>
                    </div>
                  ))
                : newsItems.map((item, i) => (
                    <div key={i} className="lnews-card">
                      <div className="lnews-img-wrap">
                        <img
                          src={item.image || details?.backdrop_url || PLACEHOLDER}
                          alt={item.title}
                          className="loaded"
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src = PLACEHOLDER;
                          }}
                        />
                      </div>
                      <div className="lnews-body">
                        <span className="lnews-source">{item.source || ''}</span>
                        <div className="lnews-title">{item.title || ''}</div>
                        {item.date && <span className="lnews-date">{item.date}</span>}
                        <p className="lnews-snippet">
                          {item.snippet
                            ? item.snippet.slice(0, 120) + (item.snippet.length > 120 ? '…' : '')
                            : ''}
                        </p>
                        <a className="lnews-btn" href={item.link} target="_blank" rel="noopener noreferrer">
                          Read More
                        </a>
                      </div>
                    </div>
                  ))}
            </ScrollCarousel>
          </section>
        )}

        {/* Crew */}
        <section className="md-section">
          <h2 className="md-section-title">Behind the Camera</h2>
          <div className="md-crew-grid">
            {!details ? (
              Array.from({ length: 4 }).map((_, i) => <div key={i} className="md-crew-skel skeleton" />)
            ) : crewRoles.length ? (
              crewRoles.map((r) => (
                <div key={r.label} className="md-crew-card">
                  <div className="md-crew-role">{r.label}</div>
                  <div className="md-crew-name">{r.name}</div>
                </div>
              ))
            ) : (
              <p className="md-empty">No crew info available.</p>
            )}
          </div>
        </section>

        {/* Cast */}
        <section className="md-section">
          <h2 className="md-section-title">Cast</h2>
          <ScrollCarousel className="md-cast-row">
            {!details ? (
              Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="cast-card is-skeleton">
                  <div className="cast-img skeleton" />
                  <div className="cast-name-skel skeleton" />
                  <div className="cast-char-skel skeleton" />
                </div>
              ))
            ) : (credits.cast || []).length ? (
              credits.cast.slice(0, 15).map((p) => (
                <div
                  key={p.id}
                  className="cast-card"
                  style={{ cursor: 'pointer' }}
                  onClick={() => navigate(`/person/${p.id}`)}
                >
                  <img
                    className="cast-img loaded"
                    src={p.profile_path ? `${IMG_W185}${p.profile_path}` : PLACEHOLDER}
                    alt={p.name}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = PLACEHOLDER;
                    }}
                  />
                  <div className="cast-name">{p.name}</div>
                  <div className="cast-char">{p.character || ''}</div>
                </div>
              ))
            ) : (
              <p className="md-empty">No cast info available.</p>
            )}
          </ScrollCarousel>
        </section>

        {/* Where to Watch */}
        <section className="md-section">
          <div className="ott-header">
            <h2 className="md-section-title" style={{ border: 'none', margin: 0, padding: 0 }}>
              Where to Watch
            </h2>
            {ottData?.country && (
              <span className="ott-country-badge">
                {ottData.country === 'IN'
                  ? '🇮🇳 Available in India'
                  : ottData.country === 'US'
                    ? '🇺🇸 Available in United States'
                    : `Available in ${ottData.country}`}
              </span>
            )}
            {ottData?.link && (
              <a className="ott-jw-link" href={ottData.link} target="_blank" rel="noopener noreferrer">
                More on JustWatch
              </a>
            )}
          </div>
          <div id="ottBody">
            {ottState.status === 'loading' && (
              <div className="ott-group">
                <div className="ott-cards-row">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="ott-card ott-card-skel">
                      <div className="ott-logo-wrap skeleton" />
                    </div>
                  ))}
                </div>
              </div>
            )}
            {ottState.status === 'done' && !hasAnyOtt && (
              <div className="ott-empty">
                <p>No streaming information available.</p>
              </div>
            )}
            {ottState.status === 'done' && hasAnyOtt && (
              <>
                {ottData.stream?.length > 0 && (
                  <div className="ott-group">
                    <div className="ott-group-label">Stream</div>
                    <div className="ott-cards-row">
                      {ottData.stream.map((p) => renderOttCard(p, 'ott-action-stream', 'Watch Now'))}
                    </div>
                  </div>
                )}
                {ottData.rent?.length > 0 && (
                  <div className="ott-group">
                    <div className="ott-group-label">Rent</div>
                    <div className="ott-cards-row">
                      {ottData.rent.map((p) => renderOttCard(p, 'ott-action-rent', 'Rent'))}
                    </div>
                  </div>
                )}
                {ottData.buy?.length > 0 && (
                  <div className="ott-group">
                    <div className="ott-group-label">Buy</div>
                    <div className="ott-cards-row">
                      {ottData.buy.map((p) => renderOttCard(p, 'ott-action-buy', 'Buy'))}
                    </div>
                  </div>
                )}
                {ottData.youtube_provider && (
                  <div className="ott-group">
                    <div className="ott-group-label">YouTube</div>
                    <div className="ott-cards-row">
                      {renderOttCard(ottData.youtube_provider, 'ott-action-yt', 'Watch', true)}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Gallery */}
        <section className="md-section">
          <h2 className="md-section-title">Gallery</h2>
          <ScrollCarousel className="md-gallery-row">
            {!details ? (
              Array.from({ length: 6 }).map((_, i) => <div key={i} className="gallery-item skeleton" />)
            ) : (images.backdrops || []).length ? (
              images.backdrops.slice(0, 12).map((img) => (
                <div
                  key={img.file_path}
                  className="gallery-item"
                  onClick={() => setLightboxSrc(`${IMG_ORIG}${img.file_path}`)}
                >
                  <img
                    src={`${IMG_W342}${img.file_path}`}
                    alt="Gallery"
                    className="loaded"
                    loading="lazy"
                    onError={(e) => {
                      if (e.currentTarget.dataset.fallback) return;
                      e.currentTarget.dataset.fallback = '1';
                      e.currentTarget.src = PLACEHOLDER;
                    }}
                  />
                </div>
              ))
            ) : (
              <p className="md-empty">No images available.</p>
            )}
          </ScrollCarousel>
        </section>

        {/* Recommendations */}
        {(recLoading || recTabs.length > 0) && (
          <section className="md-section">
            <h2 className="md-section-title">More Like This</h2>
            <div className="rec-tabs">
              {recTabs.map((t) => (
                <button
                  key={t.id}
                  className={`rec-tab${recActive === t.id ? ' active' : ''}`}
                  onClick={() => setRecActive(t.id)}
                >
                  {t.icon} {t.data.label}
                </button>
              ))}
            </div>
            <ScrollCarousel className="cards-row">
              {recLoading
                ? Array.from({ length: 8 }).map((_, i) => <MovieCardSkeleton key={i} />)
                : (activeRecTab?.data?.movies || []).map((m) => <MovieCard key={m.id} movie={m} />)}
            </ScrollCarousel>
          </section>
        )}

        {/* AI Recommended For You */}
        {aiRecState.status !== 'empty' && (
          <section className="md-section">
            <h2 className="md-section-title">🤖 AI Recommended For You</h2>
            {aiRecState.reason && <p className="airec-reason">{aiRecState.reason}</p>}
            <ScrollCarousel className="airec-row">
              {aiRecState.status === 'loading'
                ? Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="airec-card airec-card-skel">
                      <div className="airec-poster-skel skeleton" />
                      <div className="airec-body">
                        <div className="airec-skel-line w70 skeleton" />
                        <div className="airec-skel-line w45 skeleton" />
                        <div className="airec-skel-line w90 skeleton" />
                      </div>
                    </div>
                  ))
                : aiRecState.recs.map((rec, i) => (
                    <div
                      key={rec.movie_id || i}
                      className="airec-card"
                      style={{ cursor: rec.movie_id ? 'pointer' : 'default' }}
                      onClick={() => rec.movie_id && navigate(`/movie/${rec.movie_id}`)}
                    >
                      <div className="airec-poster-wrap">
                        <img
                          src={rec.poster_url || PLACEHOLDER}
                          alt={rec.title}
                          className="loaded"
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src = PLACEHOLDER;
                          }}
                        />
                      </div>
                      <div className="airec-body">
                        <div className="airec-title">{rec.title}</div>
                        <span className="airec-score">★ {rec.match_score}% match</span>
                        <p className="airec-why">{rec.why}</p>
                      </div>
                    </div>
                  ))}
            </ScrollCarousel>
          </section>
        )}

        {/* User Reviews */}
        <section className="md-section">
          <h2 className="md-section-title">⭐ CineMantra Reviews</h2>

          {reviewStats.count > 0 && (
            <div className="ur-stats">
              <div className="ur-avg-score">{reviewStats.avg.toFixed(1)}</div>
              <div>
                <div className="ur-avg-label">CineMantra Rating</div>
                <div className="ur-count">
                  {reviewStats.count} review{reviewStats.count !== 1 ? 's' : ''}
                </div>
              </div>
            </div>
          )}

          {isLoggedIn ? (
            <div className="ur-form-wrap">
              <div className="ur-form-title">Your Review</div>
              <div className="ur-star-row" onMouseLeave={() => setHoverRating(0)}>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((val) => (
                  <button
                    key={val}
                    className={`ur-star${val <= userRating ? ' active' : ''}${
                      hoverRating && val <= hoverRating ? ' hover' : ''
                    }`}
                    aria-label={`Rate ${val}`}
                    onClick={() => setUserRating(val)}
                    onMouseEnter={() => setHoverRating(val)}
                  >
                    ★
                  </button>
                ))}
              </div>
              <div className="ur-rating-display">
                {userRating ? `${userRating} / 10` : 'Tap to rate'}
              </div>
              <textarea
                className="ur-textarea"
                placeholder="Share your thoughts about this movie... (optional)"
                maxLength={2000}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
              />
              <button className="ur-submit-btn" disabled={postingReview} onClick={handleSubmitReview}>
                {postingReview ? 'Posting...' : myReview ? 'Update Review' : 'Post Review'}
              </button>
            </div>
          ) : (
            <div className="ur-login-prompt">
              <span>Login to write a review</span>
              <button className="ur-login-btn" onClick={openAuthModal}>
                Sign In
              </button>
            </div>
          )}

          <div className="ur-list">
            {!reviews.length ? (
              <div className="ur-empty">No reviews yet. Be the first to review!</div>
            ) : (
              reviews.map((r, i) => {
                const isMe = r.user_id === uid;
                return (
                  <div key={r.id || i} className={`ur-card${isMe ? ' ur-card-mine' : ''}`}>
                    <div className="ur-card-header">
                      <div className="ur-avatar">{(r.display_name || 'A')[0].toUpperCase()}</div>
                      <div className="ur-card-meta">
                        <span className="ur-card-name">
                          {r.display_name || 'Anonymous'}
                          {isMe && <span className="ur-you-badge"> You</span>}
                        </span>
                        <span className="ur-card-date">{r.created_at ? formatDate(r.created_at) : ''}</span>
                      </div>
                      <span className="ur-card-rating">★ {Number(r.rating).toFixed(1)}</span>
                    </div>
                    {r.review_text && <p className="ur-card-text">{r.review_text}</p>}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      <VideoModal video={videoModal} onClose={() => setVideoModal(null)} />
      <Lightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
      <ShareSheet
        open={shareOpen}
        title={details?.title || document.title}
        url={window.location.href}
        onClose={() => setShareOpen(false)}
      />
    </div>
  );
}
