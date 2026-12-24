import { useEffect } from 'react';
import { CloseIcon } from './Icons';

export default function Lightbox({ src, onClose }) {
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
      {src && <img className="lightbox-img" src={src} alt="Preview" />}
    </div>
  );
}
