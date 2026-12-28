import { useState } from 'react';
import { IMG_ORIG, IMG_W342, PLACEHOLDER } from '../utils/constants';
import { useApp } from '../context/AppContext';

const IMG_W500 = '/api/tmdb-img/w500';

export async function downloadResizedWallpaper(src, title, ratio) {
  const safeName = String(title || 'cinemantra')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'cinemantra';
  const targetW = ratio === '9:16' ? 1080 : 1920;
  const targetH = ratio === '9:16' ? 1920 : 1080;
  const tag = ratio === '9:16' ? '9x16-mobile' : '16x9-desktop';
  const fileName = `${safeName}-${tag}-wallpaper.jpg`;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        const srcRatio = img.naturalWidth / img.naturalHeight;
        const dstRatio = targetW / targetH;
        let sx = 0;
        let sy = 0;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;
        if (srcRatio > dstRatio) {
          sw = img.naturalHeight * dstRatio;
          sx = (img.naturalWidth - sw) / 2;
        } else {
          sh = img.naturalWidth / dstRatio;
          sy = (img.naturalHeight - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              triggerFallback(src, fileName);
              resolve(false);
              return;
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
            resolve(true);
          },
          'image/jpeg',
          0.93
        );
      } catch {
        triggerFallback(src, fileName);
        resolve(false);
      }
    };
    img.onerror = () => {
      triggerFallback(src, fileName);
      resolve(false);
    };
    img.src = src;
  });
}

function triggerFallback(src, fileName) {
  const a = document.createElement('a');
  a.href = src;
  a.download = fileName;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export default function WallpaperGallery({ images, title, loading, onPreview }) {
  const { showToast } = useApp();
  const [ratio, setRatio] = useState('16:9');
  const [downloadingPath, setDownloadingPath] = useState(null);

  const backdrops = images?.backdrops || [];
  const posters = images?.posters || [];

  // Prefer native landscape for 16:9 and native portrait posters for 9:16 (with smart fallback)
  const items =
    ratio === '16:9'
      ? backdrops.slice(0, 14)
      : posters.length > 0
      ? posters.slice(0, 14)
      : backdrops.slice(0, 14);

  const handleDownload = async (e, filePath) => {
    e.stopPropagation();
    if (!filePath || downloadingPath === filePath) return;
    setDownloadingPath(filePath);
    const label = ratio === '9:16' ? '9:16 Mobile (1080×1920)' : '16:9 Desktop (1920×1080)';
    showToast(`⬇ Preparing ${label} wallpaper...`, 'info');
    await downloadResizedWallpaper(`${IMG_ORIG}${filePath}`, title, ratio);
    setDownloadingPath(null);
    showToast(`✅ ${ratio} wallpaper downloaded!`, 'success');
  };

  return (
    <section className="md-section">
      <div className="wp-header">
        <h2 className="md-section-title" style={{ margin: 0 }}>
          Wallpapers & Gallery
        </h2>
        <div className="wp-ratio-tabs" role="tablist" aria-label="Wallpaper aspect ratio">
          <button
            type="button"
            role="tab"
            aria-selected={ratio === '16:9'}
            className={`wp-ratio-btn${ratio === '16:9' ? ' active' : ''}`}
            onClick={() => setRatio('16:9')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
              <rect x="2" y="6" width="20" height="12" rx="2" />
            </svg>
            <span>16:9</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={ratio === '9:16'}
            className={`wp-ratio-btn${ratio === '9:16' ? ' active' : ''}`}
            onClick={() => setRatio('9:16')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
              <rect x="6" y="2" width="12" height="20" rx="2" />
            </svg>
            <span>9:16</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className={`wp-grid ${ratio === '9:16' ? 'is-portrait' : 'is-landscape'}`}>
          {Array.from({ length: ratio === '9:16' ? 6 : 4 }).map((_, i) => (
            <div key={i} className="wp-card skeleton" />
          ))}
        </div>
      ) : items.length > 0 ? (
        <div className={`wp-grid ${ratio === '9:16' ? 'is-portrait' : 'is-landscape'}`}>
          {items.map((img) => {
            const thumb =
              ratio === '16:9'
                ? `${IMG_W500}${img.file_path}`
                : `${IMG_W342}${img.file_path}`;
            const isBusy = downloadingPath === img.file_path;
            return (
              <div
                key={`${ratio}-${img.file_path}`}
                className="wp-card"
                onClick={() =>
                  onPreview({
                    src: `${IMG_ORIG}${img.file_path}`,
                    ratio,
                    title,
                  })
                }
              >
                <img
                  src={thumb}
                  alt={`${title || 'Movie'} ${ratio} wallpaper`}
                  className="loaded"
                  loading="lazy"
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallback) return;
                    e.currentTarget.dataset.fallback = '1';
                    e.currentTarget.src = PLACEHOLDER;
                  }}
                />
                <span className="wp-ratio-badge">{ratio}</span>
                <button
                  type="button"
                  className="wp-dl-btn"
                  disabled={isBusy}
                  title={`Download ${ratio} HD wallpaper`}
                  aria-label={`Download ${ratio} HD wallpaper`}
                  onClick={(e) => handleDownload(e, img.file_path)}
                >
                  {isBusy ? '…' : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" width="14" height="14">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  )}
                  <span>HD</span>
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="md-empty">No wallpapers available.</p>
      )}
    </section>
  );
}
