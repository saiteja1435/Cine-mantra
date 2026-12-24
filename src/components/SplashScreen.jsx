import { useEffect, useState } from 'react';
import { CM_KEYS } from '../utils/constants';

export default function SplashScreen() {
  const [visible, setVisible] = useState(() => {
    if (sessionStorage.getItem(CM_KEYS.splashDone)) return false;
    sessionStorage.setItem(CM_KEYS.splashDone, '1');
    return true;
  });

  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => setVisible(false), 2850);
    return () => clearTimeout(t);
  }, [visible]);

  if (!visible) return null;

  return (
    <div id="cmSplash">
      <div className="splash-bg" />
      <div className="splash-flash" />
      <div className="splash-content">
        <div className="splash-ring">
          <div className="splash-glow" />
          <svg className="splash-ring-svg" viewBox="0 0 120 120" fill="none">
            <circle cx="60" cy="60" r="54" stroke="rgba(229,9,20,0.15)" strokeWidth="1.5" />
            <circle
              cx="60"
              cy="60"
              r="54"
              stroke="#E50914"
              strokeWidth="2"
              strokeDasharray="339"
              strokeDashoffset="339"
              className="splash-ring-progress"
              strokeLinecap="round"
              transform="rotate(-90 60 60)"
            />
            <circle cx="60" cy="8" r="4" fill="rgba(229,9,20,0.4)" />
            <circle cx="60" cy="112" r="4" fill="rgba(229,9,20,0.4)" />
            <circle cx="8" cy="60" r="4" fill="rgba(229,9,20,0.4)" />
            <circle cx="112" cy="60" r="4" fill="rgba(229,9,20,0.4)" />
            <circle cx="23" cy="23" r="3" fill="rgba(229,9,20,0.25)" />
            <circle cx="97" cy="23" r="3" fill="rgba(229,9,20,0.25)" />
            <circle cx="23" cy="97" r="3" fill="rgba(229,9,20,0.25)" />
            <circle cx="97" cy="97" r="3" fill="rgba(229,9,20,0.25)" />
          </svg>
        </div>
        <div className="splash-icon">
          <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="6" y="18" width="52" height="38" rx="5" fill="#1A2235" stroke="#E50914" strokeWidth="2" />
            <rect x="6" y="10" width="52" height="12" rx="4" fill="#E50914" />
            <line x1="18" y1="10" x2="14" y2="22" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            <line x1="30" y1="10" x2="26" y2="22" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            <line x1="42" y1="10" x2="38" y2="22" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            <line x1="54" y1="10" x2="50" y2="22" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            <polygon points="26,30 26,48 46,39" fill="#E50914" />
          </svg>
        </div>
        <div className="splash-brand">
          <span className="splash-cine">Cine</span>
          <span className="splash-mantra">Mantra</span>
        </div>
        <div className="splash-tagline">Telugu Cinema Universe</div>
      </div>
    </div>
  );
}
