import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { fetchJSON, postJSON } from '../utils/api';
import { IMG_ORIG, IMG_W185, IMG_W342, PLACEHOLDER, formatDate } from '../utils/constants';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  HeartIcon,
  PlayIcon,
  PlusIcon,
  ShareIcon,
  StarIcon,
  YouTubeIcon,
} from '../components/Icons';
import MovieCard from '../components/MovieCard';
import VideoModal from '../components/VideoModal';
import Lightbox from '../components/Lightbox';

function ScrollRow({ children, className }) {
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

export default function WebSeriesDetailPage() {
  const { tvId } = useParams();
  const numericId = parseInt(tvId, 10);
  const navigate = useNavigate();
  const { showToast } = useApp();
  const { uid } = useAuth();

  const [details, setDetails] = useState(null);
  const [credits, setCredits] = useState({ cast: [] });
  const [images, setImages] = useState({ backdrops: [] });
  const [trailer, setTrailer] = useState(undefined);
  const [similar, setSimilar] = useState([]);
  const [ottState, setOttState] = useState({ status: 'loading', data: null });
  const [wlItem, setWlItem] = useState(null);
  const [videoModal, setVideoModal] = useState(null);
  const [lightboxSrc, setLightboxSrc] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tvId]);

  useEffect(() => {
    let cancelled = false;
    setDetails(null);
    setLoadError('');
    setTrailer(undefined);
    setOttState({ status: 'loading', data: null });

    fetchJSON(`/api/tv/${tvId}`)
      .then((data) => {
        if (cancelled) return;
        if (!data.ok || !data.details) {
          setLoadError('Failed to load.');
          return;
        }
        const det = data.details;
        setDetails(det);
        setCredits(data.credits || { cast: [] });
        setImages(data.images || { backdrops: [] });
        document.title = `${det.name || det.title || 'Web Series'} — CineMantra`;

        // Trailer from videos
        const ytAll = (data.videos?.results || []).filter((v) => v.site === 'YouTube');
        const trailers = ytAll.filter((v) => v.type === 'Trailer');
        const teasers = ytAll.filter((v) => v.type === 'Teaser');
        const best =
          trailers.find((v) => v.name?.toLowerCase().includes('official')) ||
          trailers[0] ||
          teasers[0] ||
          null;
        setTrailer(best);

        // Deduplicated similar + recommended
        const combined = [...(data.recommended || []), ...(data.similar || [])].filter(
          (v, i, a) => a.findIndex((x) => x.id === v.id) === i
        );
        setSimilar(combined.slice(0, 20));
      })
      .catch(() => {
        if (!cancelled) setLoadError('Failed to load.');
      });

    fetchJSON(`/api/tv/${tvId}/streaming`)
      .then((s) => {
        if (!cancelled) setOttState({ status: 'done', data: s });
      })
      .catch(() => {
        if (!cancelled) setOttState({ status: 'done', data: null });
      });

    return () => {
      cancelled = true;
    };
  }, [tvId]);

  useEffect(() => {
    fetchJSON(`/api/watchlist/status/${numericId}`)
      .then((res) => setWlItem(res.item || null))
      .catch(() => {});
  }, [numericId, uid]);

  const payload = () => ({
    movie_id: numericId,
    title: details?.name || details?.title || '',
    poster: details?.poster_url || '',
    backdrop: details?.backdrop_url || '',
    rating: details?.vote_average || 0,
    release_date: details?.first_air_date || '',
  });

  const handleToggleWatchlist = async () => {
    try {
      if (wlItem) {
        await postJSON('/api/watchlist/remove', { movie_id: numericId });
        setWlItem(null);
        showToast('Removed from Watchlist', 'info');
      } else {
        const res = await postJSON('/api/watchlist/add', payload());
        setWlItem(res.item || null);
        showToast('Added to Watchlist', 'success');
      }
    } catch {
      showToast('Failed to update Watchlist', 'error');
    }
  };

  const handleToggleFav = async () => {
    try {
      const res = await postJSON('/api/watchlist/favorite', payload());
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
    if (navigator.share) {
      navigator.share({ title: document.title, url: window.location.href }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(window.location.href);
      showToast('Link copied!', 'success');
    }
  };

  const ottData = ottState.data;
  const firstStreamUrl = ottData?.stream?.[0]?.url || ottData?.rent?.[0]?.url || null;
  const firstStreamName = ottData?.stream?.[0]?.name || ottData?.rent?.[0]?.name || null;
  const validSeasons = (details?.seasons || []).filter((s) => s.season_number > 0);
  const castList = credits?.cast || credits?.aggregate_cast || [];
  const hasOtt =
    ottData &&
    ((ottData.stream?.length || 0) + (ottData.rent?.length || 0) + (ottData.buy?.length || 0) > 0 ||
      Boolean(ottData.youtube_provider));

  const renderOttCard = (p, cls, label, isYt = false) => (
    <a
      key={`${p.id}-${label}`}
      className={`ott-card${isYt ? ' ott-youtube' : ''}`}
      href={p.url || '#'}
      target="_blank"
      rel="noopener noreferrer"
      title={`Open ${details?.name || 'series'} on ${p.name}`}
    >
      <div className="ott-logo-wrap">
        {isYt ? (
          <YouTubeIcon size={28} />
        ) : p.logo ? (
          <img
            src={p.logo}
            alt={p.name}
            className="loaded"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : (
          <div className="ott-logo-placeholder">{(p.name || '').slice(0, 2).toUpperCase()}</div>
        )}
      </div>
      <div className="ott-card-name">{p.name}</div>
      <div className={`ott-card-action ${cls}`}>{label} ↗</div>
    </a>
  );

  return (
    <div id="wsDetailPage">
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
        <div className="md-top">
          <div className="md-poster-wrap">
            {!details ? (
              <div className="md-poster skeleton" />
            ) : (
              <img
                className="md-poster loaded"
                src={details.poster_url || PLACEHOLDER}
                alt={details.name || ''}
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
              </>
            ) : (
              <>
                <h1 className="md-title">{details.name || details.title || 'Untitled'}</h1>
                <div className="md-tagline">{details.tagline || ''}</div>
                <div className="md-meta-row">
                  <span className="md-badge rating">
                    <StarIcon size={13} /> {details.vote_average ? details.vote_average.toFixed(1) : '—'}{' '}
                    <span style={{ color: 'var(--text-dim)', fontWeight: 400 }}>
                      ({(details.vote_count || 0).toLocaleString()})
                    </span>
                  </span>
                  {details.first_air_date && (
                    <span className="md-badge">{formatDate(details.first_air_date)}</span>
                  )}
                  {details.number_of_seasons > 0 && (
                    <span className="md-badge">
                      {details.number_of_seasons} Season{details.number_of_seasons > 1 ? 's' : ''}
                    </span>
                  )}
                  {details.number_of_episodes > 0 && (
                    <span className="md-badge">{details.number_of_episodes} Episodes</span>
                  )}
                  <span
                    className={`md-badge ${
                      (details.status || '').toLowerCase() === 'ended'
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
                className={`btn-secondary${wlItem?.favorite ? ' btn-active' : ''}`}
                onClick={handleToggleFav}
              >
                <HeartIcon filled={Boolean(wlItem?.favorite)} />
                <span className="btn-label">{wlItem?.favorite ? '♥ Favorited' : 'Favorites'}</span>
              </button>
              <button
                className={`btn-secondary${wlItem ? ' btn-active' : ''}`}
                onClick={handleToggleWatchlist}
              >
                <PlusIcon />
                <span className="btn-label">{wlItem ? '✓ In Watchlist' : 'Watchlist'}</span>
              </button>
              <button className="btn-icon" aria-label="Share" onClick={handleShare}>
                <ShareIcon />
              </button>
            </div>

            {details && (
              <>
                <p className="md-overview">{details.overview || 'No overview available.'}</p>
                <div className="md-stats">
                  <div className="md-stat">
                    <div className="md-stat-label">Original Name</div>
                    <div className="md-stat-value">{details.original_name || details.name || '—'}</div>
                  </div>
                  <div className="md-stat">
                    <div className="md-stat-label">Language</div>
                    <div className="md-stat-value">{(details.original_language || '—').toUpperCase()}</div>
                  </div>
                  <div className="md-stat">
                    <div className="md-stat-label">Seasons</div>
                    <div className="md-stat-value">{details.number_of_seasons || '—'}</div>
                  </div>
                  <div className="md-stat">
                    <div className="md-stat-label">Episodes</div>
                    <div className="md-stat-value">{details.number_of_episodes || '—'}</div>
                  </div>
                  <div className="md-stat">
                    <div className="md-stat-label">First Air Date</div>
                    <div className="md-stat-value">{formatDate(details.first_air_date)}</div>
                  </div>
                  <div className="md-stat">
                    <div className="md-stat-label">Last Air Date</div>
                    <div className="md-stat-value">{formatDate(details.last_air_date)}</div>
                  </div>
                  <div className="md-stat">
                    <div className="md-stat-label">Status</div>
                    <div className="md-stat-value">
                      <span
                        className={`stat-status ${
                          (details.status || '').toLowerCase() === 'ended'
                            ? 'stat-status-ended'
                            : 'stat-status-ongoing'
                        }`}
                      >
                        {details.status || '—'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="md-companies">
                  {(details.networks || []).length
                    ? details.networks.slice(0, 6).map((n) => (
                        <span key={n.id || n.name} className="md-network-badge">
                          {n.logo_path && (
                            <img
                              src={`/api/tmdb-img/w92${n.logo_path}`}
                              alt={n.name}
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          )}
                          <span>{n.name}</span>
                        </span>
                      ))
                    : (details.production_companies || []).slice(0, 5).map((c) => (
                        <span key={c.id || c.name} className="md-company">
                          {c.name}
                        </span>
                      ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Trailer */}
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

        {/* Seasons */}
        {validSeasons.length > 0 && (
          <section className="md-section">
            <h2 className="md-section-title">Seasons</h2>
            <div className="ws-seasons-grid">
              {validSeasons.map((s) => (
                <div
                  key={s.id || s.season_number}
                  className="ws-season-card"
                  style={{ cursor: firstStreamUrl ? 'pointer' : 'default' }}
                  onClick={() => {
                    if (firstStreamUrl) {
                      window.open(firstStreamUrl, '_blank', 'noopener,noreferrer');
                    } else {
                      showToast('Not available on OTT yet', 'info');
                    }
                  }}
                >
                  <img
                    className="ws-season-poster loaded"
                    src={s.poster_path ? `${IMG_W342}${s.poster_path}` : PLACEHOLDER}
                    alt={s.name}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = PLACEHOLDER;
                    }}
                  />
                  <div className="ws-season-body">
                    <div className="ws-season-name">{s.name}</div>
                    <div className="ws-season-meta">
                      {s.episode_count || 0} Episodes
                      {s.air_date ? ` • ${s.air_date.slice(0, 4)}` : ''}
                    </div>
                    {firstStreamUrl ? (
                      <div className="ws-season-ott-hint">▶ Watch on {firstStreamName || 'OTT'}</div>
                    ) : (
                      <div className="ws-season-ott-hint" style={{ color: 'var(--text-dim)' }}>
                        Not available on OTT
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Cast */}
        <section className="md-section">
          <h2 className="md-section-title">Cast</h2>
          <ScrollRow className="md-cast-row">
            {castList.length ? (
              castList.slice(0, 15).map((p) => (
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
                  <div className="cast-char">{p.character || p.roles?.[0]?.character || ''}</div>
                </div>
              ))
            ) : (
              <p className="md-empty">No cast info.</p>
            )}
          </ScrollRow>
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
                  : '🇺🇸 Available in United States'}
              </span>
            )}
            {ottData?.link && (
              <a className="ott-jw-link" href={ottData.link} target="_blank" rel="noopener noreferrer">
                More on JustWatch
              </a>
            )}
          </div>
          {ottState.status === 'done' && !hasOtt && (
            <p className="md-empty">No streaming information available.</p>
          )}
          {ottState.status === 'done' && hasOtt && (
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
        </section>

        {/* Gallery */}
        <section className="md-section">
          <h2 className="md-section-title">Gallery</h2>
          <ScrollRow className="md-gallery-row">
            {(images.backdrops || []).length ? (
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
              <p className="md-empty">No images.</p>
            )}
          </ScrollRow>
        </section>

        {/* Similar */}
        <section className="md-section">
          <h2 className="md-section-title">More Like This</h2>
          <ScrollRow className="cards-row">
            {similar.length ? (
              similar.map((m) => (
                <MovieCard key={m.id} movie={m} isTV showCompare={false} fallbackGenreLabel="Web Series" />
              ))
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', padding: '0.5rem' }}>
                Nothing to show.
              </p>
            )}
          </ScrollRow>
        </section>
      </div>

      <VideoModal video={videoModal} onClose={() => setVideoModal(null)} />
      <Lightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
    </div>
  );
}
