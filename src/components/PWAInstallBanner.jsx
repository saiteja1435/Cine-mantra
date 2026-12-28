import { useEffect, useState } from 'react';
import { CM_KEYS } from '../utils/constants';
import { useApp } from '../context/AppContext';

function detectPlatform() {
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isAndroid = /Android/i.test(ua);
  const isInApp = /FBAN|FBAV|Instagram|WhatsApp|Line|Snapchat|Twitter|Telegram/i.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  return { isIOS, isAndroid, isInApp, isStandalone };
}

export default function PWAInstallBanner() {
  const { showToast } = useApp();
  const [deferredPrompt, setDeferredPrompt] = useState(() => window.__cmInstallPrompt || null);
  const [visible, setVisible] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const platform = detectPlatform();

  useEffect(() => {
    const syncPrompt = () => {
      if (window.__cmInstallPrompt) {
        setDeferredPrompt(window.__cmInstallPrompt);
      }
    };
    const onBeforeInstall = (e) => {
      e.preventDefault();
      window.__cmInstallPrompt = e;
      setDeferredPrompt(e);
      if (!localStorage.getItem(CM_KEYS.pwaDismissed) && !detectPlatform().isStandalone) {
        setVisible(true);
      }
    };
    const onManualShow = () => {
      syncPrompt();
      if (detectPlatform().isStandalone) {
        showToast('✅ CineMantra App is already installed!', 'success');
        return;
      }
      setShowGuide(!window.__cmInstallPrompt);
      setVisible(true);
    };
    const onInstalled = () => {
      window.__cmInstallPrompt = null;
      setDeferredPrompt(null);
      setVisible(false);
      setShowGuide(false);
      showToast('🎉 CineMantra App installed!', 'success');
    };

    syncPrompt();
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('cm:install-ready', syncPrompt);
    window.addEventListener('cm:show-install', onManualShow);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('cm:install-ready', syncPrompt);
      window.removeEventListener('cm:show-install', onManualShow);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [showToast]);

  if (!visible || platform.isStandalone) return null;

  const handleInstall = async () => {
    const promptEvent = deferredPrompt || window.__cmInstallPrompt;
    if (promptEvent) {
      try {
        promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        window.__cmInstallPrompt = null;
        setDeferredPrompt(null);
        if (choice?.outcome === 'accepted') {
          setVisible(false);
          setShowGuide(false);
        } else {
          setShowGuide(true);
        }
      } catch {
        setShowGuide(true);
      }
    } else {
      setShowGuide(true);
    }
  };

  const handleDismiss = () => {
    setVisible(false);
    setShowGuide(false);
    localStorage.setItem(CM_KEYS.pwaDismissed, '1');
  };

  const hasPrompt = Boolean(deferredPrompt || window.__cmInstallPrompt);

  return (
    <div className="ref-install-card" role="dialog" aria-label="Install CineMantra App">
      <div className="ref-install-icon-box">
        <img
          src="/static/images/icon-192.png"
          alt="CineMantra"
          style={{ width: '100%', height: '100%', borderRadius: '10px', objectFit: 'cover' }}
        />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="ref-install-title">INSTALL CINEMANTRA APP</div>

        {!showGuide ? (
          <p className="ref-install-desc">
            Add CineMantra to your home screen for full-screen cinema & fast launches.
          </p>
        ) : (
          <div className="ref-install-guide">
            {platform.isInApp && (
              <p className="ref-install-warn">
                ⚠️ Open this link in <strong>Chrome</strong> or <strong>Safari</strong> first (tap <strong>⋮ → Open in Browser</strong>).
              </p>
            )}
            {platform.isIOS ? (
              <ol>
                <li>Tap the <strong>Share (↑)</strong> button at the bottom of Safari</li>
                <li>Scroll down & tap <strong>Add to Home Screen</strong></li>
                <li>Tap <strong>Add</strong> — done!</li>
              </ol>
            ) : (
              <ol>
                <li>Tap the <strong>⋮ (3 dots)</strong> menu at top-right of Chrome</li>
                <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong></li>
                <li>Tap <strong>Install</strong> — icon will appear on your home screen!</li>
              </ol>
            )}
          </div>
        )}

        <div className="ref-install-actions">
          {hasPrompt && (
            <button className="ref-install-now-btn" onClick={handleInstall}>
              INSTALL NOW
            </button>
          )}
          {!hasPrompt && !showGuide && (
            <button className="ref-install-now-btn" onClick={() => setShowGuide(true)}>
              HOW TO INSTALL
            </button>
          )}
          <button className="ref-install-later-btn" onClick={handleDismiss}>
            {showGuide ? 'GOT IT' : 'MAYBE LATER'}
          </button>
        </div>
      </div>
    </div>
  );
}
