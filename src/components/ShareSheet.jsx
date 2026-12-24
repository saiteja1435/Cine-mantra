import { useState } from 'react';

export default function ShareSheet({ open, title, url, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const wa = `https://wa.me/?text=${encodeURIComponent(`${title} — ${url}`)}`;
  const tw = `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        onClose();
      }, 1200);
    } catch {
      // ignore
    }
  };

  return (
    <div id="shareSheet" className="open">
      <div className="share-backdrop" onClick={onClose} />
      <div className="share-box">
        <div className="share-title">Share</div>
        <div className="share-movie-name">{title}</div>
        <div className="share-btns">
          <a className="share-btn share-whatsapp" href={wa} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
          <a className="share-btn share-twitter" href={tw} target="_blank" rel="noopener noreferrer">
            Twitter / X
          </a>
          <button className="share-btn share-copy" onClick={handleCopy}>
            {copied ? '✓ Copied!' : 'Copy Link'}
          </button>
        </div>
        <div className="share-url-row">
          <input className="share-url-input" value={url} readOnly />
        </div>
      </div>
    </div>
  );
}
