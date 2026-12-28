import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { CM_KEYS, LANG_LABELS, GENRES, posterURL } from '../utils/constants';
import { fetchJSON, postJSON } from '../utils/api';
import { useAuth } from './AuthContext';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const { uid } = useAuth();
  const [theme, setTheme] = useState(() => localStorage.getItem(CM_KEYS.theme) || 'dark');
  const [wlMap, setWlMap] = useState(() => new Map());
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

  // Load lightweight watchlist/favorite lookup map once per user session
  useEffect(() => {
    let cancelled = false;
    fetchJSON('/api/watchlist')
      .then((data) => {
        if (cancelled) return;
        const next = new Map();
        for (const item of data?.ok ? data.results || [] : []) {
          const id = Number(item.movie_id ?? item.id);
          if (id) next.set(id, { favorite: Boolean(item.favorite), watched: Boolean(item.watched) });
        }
        setWlMap(next);
      })
      .catch(() => {
        if (!cancelled) setWlMap(new Map());
      });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const toWlPayload = (movie) => {
    const id = Number(movie.movie_id ?? movie.id);
    const genreNames = Array.isArray(movie.genres)
      ? movie.genres.map((g) => (typeof g === 'string' ? g : g?.name || '')).filter(Boolean).join(',')
      : (movie.genre_ids || []).map((gid) => GENRES[gid]).filter(Boolean).join(',');
    return {
      movie_id: id,
      title: movie.title || movie.name || 'Untitled',
      poster: posterURL(movie),
      backdrop: movie.backdrop_url || (movie.backdrop_path ? `/api/tmdb-img/w780${movie.backdrop_path}` : ''),
      rating: Number(movie.vote_average ?? movie.rating ?? 0),
      release_date: movie.release_date || movie.first_air_date || '',
      genres: genreNames,
      language: movie.original_language || '',
    };
  };

  const syncWlEntry = useCallback((movieId, entry) => {
    const id = Number(movieId);
    if (!id) return;
    setWlMap((prev) => {
      const next = new Map(prev);
      if (!entry) {
        next.delete(id);
      } else {
        next.set(id, {
          favorite: Boolean(entry.favorite),
          watched: Boolean(entry.watched),
        });
      }
      return next;
    });
  }, []);

  const toggleWatchlistCard = useCallback(
    async (movie) => {
      const id = Number(movie.movie_id ?? movie.id);
      if (!id) return;
      const exists = wlMap.has(id);
      try {
        if (exists) {
          await postJSON('/api/watchlist/remove', { movie_id: id });
          setWlMap((prev) => {
            const next = new Map(prev);
            next.delete(id);
            return next;
          });
          showToast(`Removed "${movie.title || movie.name}" from Watchlist`, 'info');
        } else {
          await postJSON('/api/watchlist/add', toWlPayload(movie));
          setWlMap((prev) => {
            const next = new Map(prev);
            next.set(id, { favorite: false, watched: false });
            return next;
          });
          showToast(`Saved "${movie.title || movie.name}" to Watchlist`, 'success');
        }
      } catch {
        showToast('Failed to update Watchlist', 'error');
      }
    },
    [wlMap, showToast]
  );

  const toggleFavoriteCard = useCallback(
    async (movie) => {
      const id = Number(movie.movie_id ?? movie.id);
      if (!id) return;
      try {
        const res = await postJSON('/api/watchlist/favorite', toWlPayload(movie));
        const nextFav = Boolean(res?.favorite);
        setWlMap((prev) => {
          const next = new Map(prev);
          const cur = next.get(id) || { watched: false };
          next.set(id, { ...cur, favorite: nextFav });
          return next;
        });
        showToast(
          nextFav
            ? `♥ Added "${movie.title || movie.name}" to Favorites`
            : `Removed "${movie.title || movie.name}" from Favorites`,
          nextFav ? 'success' : 'info'
        );
      } catch {
        showToast('Failed to update Favorites', 'error');
      }
    },
    [showToast]
  );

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
        wlMap,
        syncWlEntry,
        toggleWatchlistCard,
        toggleFavoriteCard,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
