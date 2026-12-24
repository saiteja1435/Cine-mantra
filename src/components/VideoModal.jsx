import { useEffect } from 'react';
import { CloseIcon } from './Icons';

export default function VideoModal({ video, onClose }) {
  useEffect(() => {
    if (!video) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [video, onClose]);

  return (
    <div
      className={`yt-modal${video ? ' open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Video player"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="yt-modal-inner">
        <button className="yt-modal-close" aria-label="Close" onClick={onClose}>
          <CloseIcon size={22} />
        </button>
        <div className="yt-modal-player">
          {video && (
            <iframe
              src={`https://www.youtube.com/embed/${video.key}?autoplay=1&rel=0`}
              allow="autoplay; encrypted-media; fullscreen"
              allowFullScreen
              frameBorder="0"
              title={video.title || 'Video'}
            />
          )}
        </div>
        <p className="yt-modal-title">{video?.title || ''}</p>
      </div>
    </div>
  );
}
