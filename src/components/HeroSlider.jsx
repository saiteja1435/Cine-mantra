import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { fetchJSON } from '../utils/api';
import { formatRating } from '../utils/constants';
import { ChevronLeftIcon, ChevronRightIcon, PlayIcon, StarIcon } from './Icons';
import VideoModal from './VideoModal';

export default function HeroSlider({
  items = [],
  badgeLabel = 'BLOCKBUSTER',
  isTV = false,
  intervalMs = 8000,
  primaryLabel = 'Watch Trailer',
  secondaryLabel = 'More Details',
}) {
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [current, setCurrent] = useState(0);
  const [videoModal, setVideoModal] = useState(null);
  const [loadingTrailerId, setLoadingTrailerId] = useState(null);

  useEffect(() => {
    setCurrent(0);
  }, [items]);

  // Pause auto-slide when trailer modal is open
  useEffect(() => {
    if (items.length <= 1 || videoModal) return;
    const t = setInterval(() => setCurrent((p) => (p + 1) % items.length), intervalMs);
    return () => clearInterval(t);
  }, [items.length, intervalMs, videoModal]);

  const goTo = (idx) => {
    if (!items.length) return;
    setCurrent((idx + items.length) % items.length);
  };

  const handleWatchTrailer = async (item) => {
    const title = item.title || item.name || 'Trailer';
    const isItemTV = isTV || item.media_type === 'tv' || (!item.title && item.name);
    const href = isItemTV ? `/webseries/${item.id}` : `/movie/${item.id}`;

    setLoadingTrailerId(item.id);
    try {
      if (isItemTV) {
        const res = await fetchJSON(`/api/tv/${item.id}/streaming`);
        if (res.ok && res.youtube_provider?.key) {
          setVideoModal({ key: res.youtube_provider.key, title: res.youtube_provider.title || title });
          return;
        }
      } else {
        const res = await fetchJSON(`/api/movie/${item.id}/videos`);
        if (res.ok && res.trailer?.key) {
          setVideoModal({ key: res.trailer.key, title: res.trailer.name || title });
          return;
        }
      }
      // Fallback: try YouTube search by movie name
      const yt = await fetchJSON(`/api/youtube/trailer?q=${encodeURIComponent(title)}`);
      if (yt.ok && yt.video?.videoId) {
        setVideoModal({ key: yt.video.videoId, title: yt.video.title || title });
        return;
      }
      showToast('Trailer not available — opening details', 'info');
      navigate(href);
    } catch {
      showToast('Could not load trailer — opening details', 'error');
      navigate(href);
    } finally {
      setLoadingTrailerId(null);
    }
  };

  if (!items.length) {
    return (
      <div className="ref-hero-wrap">
        <div className="ref-hero-card skeleton" />
      </div>
    );
  }

  return (
    <>
      <div className="ref-hero-wrap">
        <div className="ref-hero-card">
          {items.map((item, idx) => {
            const title = item.title || item.name || 'Untitled';
            const rating = formatRating(item.vote_average);
            const backdrop = item.backdrop_url || item.poster_url || null;
            const isItemTV = isTV || item.media_type === 'tv' || (!item.title && item.name);
            const href = isItemTV ? `/webseries/${item.id}` : `/movie/${item.id}`;
            const isLoadingThis = loadingTrailerId === item.id;

            return (
              <div key={item.id} className={`ref-hero-slide${idx === current ? ' active' : ''}`}>
                {backdrop && (
                  <div className="ref-hero-bg" style={{ backgroundImage: `url('${backdrop}')` }} />
                )}
                <div className="ref-hero-overlay" />
                <div className="ref-hero-content">
                  <div className="ref-hero-badges">
                    <span className="ref-badge-blockbuster">{badgeLabel}</span>
                    <span className="ref-badge-rating">
                      <StarIcon size={12} color="#fbbf24" /> {rating}
                    </span>
                  </div>
                  <h1 className="ref-hero-title">{title}</h1>
                  <p className="ref-hero-overview">
                    {item.overview || 'Discover this trending cinematic experience on CineMantra.'}
                  </p>
                  <div className="ref-hero-actions">
                    <button
                      className="ref-hero-btn-white"
                      disabled={isLoadingThis}
                      onClick={() => handleWatchTrailer(item)}
                    >
                      <PlayIcon /> {isLoadingThis ? 'Loading Trailer...' : primaryLabel}
                    </button>
                    <button className="ref-hero-btn-glass" onClick={() => navigate(href)}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                      {secondaryLabel}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {items.length > 1 && (
            <>
              <button
                className="ref-hero-arrow left"
                aria-label="Previous slide"
                onClick={() => goTo(current - 1)}
              >
                <ChevronLeftIcon size={20} />
              </button>
              <button
                className="ref-hero-arrow right"
                aria-label="Next slide"
                onClick={() => goTo(current + 1)}
              >
                <ChevronRightIcon size={20} />
              </button>
            </>
          )}

          <div className="ref-hero-dots">
            {items.map((item, idx) => (
              <button
                key={item.id}
                className={`ref-hero-dot${idx === current ? ' active' : ''}`}
                aria-label={`Slide ${idx + 1}`}
                onClick={() => goTo(idx)}
              />
            ))}
          </div>
        </div>
      </div>

      <VideoModal video={videoModal} onClose={() => setVideoModal(null)} />
    </>
  );
}
