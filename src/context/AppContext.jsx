import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { CM_KEYS, LANG_LABELS } from '../utils/constants';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem(CM_KEYS.theme) || 'dark');
  const [lang, setLangState] = useState(() => localStorage.getItem(CM_KEYS.lang) || 'te');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem(CM_KEYS.sidebarCollapsed) === 'true'
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const toastIdRef = useRef(0);

  // Compare state
  const [compareSlots, setCompareSlots] = useState([null, null]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Online status
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [offlineBarVisible, setOfflineBarVisible] = useState(() => !navigator.onLine);

  // Sync theme attribute to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(CM_KEYS.theme, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const showToast = useCallback((msg, type = 'info') => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const setLang = useCallback(
    (nextLang) => {
      setLangState(nextLang);
      localStorage.setItem(CM_KEYS.lang, nextLang);
      showToast(`🌐 Switched to ${LANG_LABELS[nextLang] || nextLang} movies`, 'info');
    },
    [showToast]
  );

  const toggleSidebar = useCallback(() => {
    if (window.innerWidth <= 768) {
      setMobileSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => {
        const next = !prev;
        localStorage.setItem(CM_KEYS.sidebarCollapsed, String(next));
        return next;
      });
    }
  }, []);

  const closeMobileSidebar = useCallback(() => setMobileSidebarOpen(false), []);

  // Online / Offline listeners
  useEffect(() => {
    let timer;
    const handleOnline = () => {
      setIsOnline(true);
      setOfflineBarVisible(true);
      timer = setTimeout(() => setOfflineBarVisible(false), 2500);
    };
    const handleOffline = () => {
      clearTimeout(timer);
      setIsOnline(false);
      setOfflineBarVisible(true);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Compare helpers
  const pickCompareMovie = useCallback(
    (movie) => {
      setCompareSlots((prev) => {
        const next = [...prev];
        if (!next[0]) {
          next[0] = movie;
          showToast('Pick one more movie to compare', 'info');
        } else if (!next[1] && next[0].id !== movie.id) {
          next[1] = movie;
        } else {
          next[0] = movie;
          next[1] = null;
          showToast('Pick one more movie to compare', 'info');
        }
        return next;
      });
      setCompareOpen(true);
    },
    [showToast]
  );

  const setCompareSlot = useCallback((idx, movie) => {
    setCompareSlots((prev) => {
      const next = [...prev];
      next[idx] = movie;
      return next;
    });
  }, []);

  const clearCompare = useCallback(() => {
    setCompareSlots([null, null]);
  }, []);

  const openAuthModal = useCallback(() => setAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        lang,
        setLang,
        sidebarCollapsed,
        mobileSidebarOpen,
        toggleSidebar,
        closeMobileSidebar,
        authModalOpen,
        openAuthModal,
        closeAuthModal,
        toasts,
        showToast,
        isOnline,
        offlineBarVisible,
        compareSlots,
        compareOpen,
        setCompareOpen,
        pickCompareMovie,
        setCompareSlot,
        clearCompare,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
