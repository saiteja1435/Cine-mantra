import { useEffect, useState } from 'react';
import { CloseIcon } from './Icons';
import { downloadResizedWallpaper } from './WallpaperGallery';

export default function Lightbox({ src, ratio = null, title = 'cinemantra', onClose }) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!src) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [src, onClose]);

  const handleDownload = async (targetRatio) => {
    if (!src || busy) return;
    setBusy(true);
    await downloadResizedWallpaper(src, title, targetRatio);
    setBusy(false);
  };

  return (
    <div
      className={`lightbox${src ? ' open' : ''}`}
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button className="lightbox-close" aria-label="Close" onClick={onClose}>
        <CloseIcon size={22} />
      </button>
      {src && (
        <div className="lightbox-stage">
          <img
            className={`lightbox-img${ratio === '9:16' ? ' wp-lb-portrait' : ratio === '16:9' ? ' wp-lb-landscape' : ''}`}
            src={src}
            alt="Wallpaper preview"
          />
          <div className="lightbox-actions">
            <button
              type="button"
              className="lightbox-dl-btn"
              disabled={busy}
              onClick={() => handleDownload('16:9')}
            >
              ⬇ 16:9 Desktop (1920×1080)
            </button>
            <button
              type="button"
              className="lightbox-dl-btn"
              disabled={busy}
              onClick={() => handleDownload('9:16')}
            >
              ⬇ 9:16 Mobile (1080×1920)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
