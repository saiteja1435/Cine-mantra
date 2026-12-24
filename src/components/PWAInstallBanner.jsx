import { useEffect, useState } from 'react';
import { CM_KEYS } from '../utils/constants';
import { useApp } from '../context/AppContext';

export default function PWAInstallBanner() {
  const { showToast } = useApp();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      if (!localStorage.getItem(CM_KEYS.pwaDismissed)) {
        setVisible(true);
      }
    };
    const onManualShow = () => setVisible(true);
    const onInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('cm:show-install', onManualShow);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('cm:show-install', onManualShow);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!visible) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      setVisible(false);
    } else {
      showToast('Use your browser menu → Add to Home Screen / Install App', 'info');
      setVisible(false);
    }
  };

  const handleDismiss = () => {
    setVisible(false);
    localStorage.setItem(CM_KEYS.pwaDismissed, '1');
  };

  return (
    <div className="ref-install-card">
      <div className="ref-install-icon-box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
          <rect x="6" y="2" width="12" height="20" rx="2" />
          <line x1="12" y1="18" x2="12.01" y2="18" />
        </svg>
      </div>
      <div>
        <div className="ref-install-title">INSTALL CINEMANTRA APP</div>
        <p className="ref-install-desc">
          Experience full-screen cinema, offline caching support, and fast launches.
        </p>
        <div className="ref-install-actions">
          <button className="ref-install-now-btn" onClick={handleInstall}>
            INSTALL NOW
          </button>
          <button className="ref-install-later-btn" onClick={handleDismiss}>
            MAYBE LATER
          </button>
        </div>
      </div>
    </div>
  );
}
