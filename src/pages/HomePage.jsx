import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { fetchJSON, postJSON, withLang } from '../utils/api';
import { LANG_LABELS } from '../utils/constants';
import HeroSlider from '../components/HeroSlider';
import HorizontalRow from '../components/HorizontalRow';
import Footer from '../components/Footer';

const QA_SCROLL_MAP = {
  home: null,
  trending: 'row-trending-today',
  toprated: 'row-te-toprated',
  new: 'row-te-nowplaying',
  upcoming: 'row-te-upcoming',
  history: 'row-recent',
  watchlater: 'row-watchlist',
  favorites: 'row-favorites',
};

const PILLS = [
  { key: 'home', label: '↑↓ HOME' },
  { key: 'trending', label: '🔥 TRENDING' },
  { key: 'toprated', label: '⭐ TOP RATED' },
  { key: 'new', label: '🆕 NEW RELEASES' },
  { key: 'upcoming', label: '📅 UPCOMING' },
  { key: 'history', label: '📜 HISTORY' },
  { key: 'surprise', label: '🎲 SURPRISE ME' },
  { key: 'watchlater', label: '⏰ WATCH LATER' },
  { key: 'favorites', label: '❤️ FAVORITES' },
];

export default function HomePage() {
  const { lang } = useApp();
  const { uid } = useAuth();
  const navigate = useNavigate();

  const L = LANG_LABELS[lang] || lang;
  const [activePill, setActivePill] = useState('home');
  const [heroMovies, setHeroMovies] = useState([]);
  const [rows, setRows] = useState({});
  const [loadingMap, setLoadingMap] = useState({});
  const [ottMap, setOttMap] = useState({});
  const [birthdays, setBirthdays] = useState([]);

  const fetchOttForRow = useCallback(async (rowKey, movies) => {
    const ids = movies.map((m) => m.id).filter(Boolean);
    if (!ids.length) return;
    try {
      const data = await postJSON('/api/movies/ott-providers', { ids });
      if (data.ok && data.providers) {
        setOttMap((prev) => ({ ...prev, [rowKey]: data.providers }));
      }
    } catch {
      // ignore
    }
  }, []);

  const loadRow = useCallback(
    async (rowKey, apiPath, attachOtt = false, sliceLimit = null) => {
      setLoadingMap((prev) => ({ ...prev, [rowKey]: true }));
      try {
        const data = await fetchJSON(apiPath);
        let list = data.ok && data.results ? data.results : [];
        if (sliceLimit) list = list.slice(0, sliceLimit);
        setRows((prev) => ({ ...prev, [rowKey]: list }));
        if (attachOtt && list.length) fetchOttForRow(rowKey, list);
        return list;
      } catch {
        setRows((prev) => ({ ...prev, [rowKey]: [] }));
        return [];
      } finally {
        setLoadingMap((prev) => ({ ...prev, [rowKey]: false }));
      }
    },
    [fetchOttForRow]
  );

  const loadDbRow = useCallback(async (rowKey, apiPath, filterFn) => {
    setLoadingMap((prev) => ({ ...prev, [rowKey]: true }));
    try {
      const data = await fetchJSON(apiPath);
      let items = data.ok ? data.results || [] : [];
      if (filterFn) items = items.filter(filterFn);
      setRows((prev) => ({ ...prev, [rowKey]: items }));
    } catch {
      setRows((prev) => ({ ...prev, [rowKey]: [] }));
    } finally {
      setLoadingMap((prev) => ({ ...prev, [rowKey]: false }));
    }
  }, []);

  useEffect(() => {
    document.title = 'CineMantra — Your World of Cinema';
    fetchJSON('/api/actors/birthdays-today')
      .then((d) => {
        if (d.ok && d.results?.length) setBirthdays(d.results);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadDbRow('continue', '/api/watchlist', (m) => !m.watched);
    loadDbRow('favorites', '/api/watchlist', (m) => !!m.favorite);
    loadDbRow('recent', '/api/recent');
    loadDbRow('watchlist', '/api/watchlist');
  }, [uid, loadDbRow]);

  useEffect(() => {
    let cancelled = false;
    // Clear previous language data immediately so mixed languages never appear
    setHeroMovies([]);
    setRows((prev) => ({
      continue: prev.continue,
      recent: prev.recent,
      favorites: prev.favorites,
      watchlist: prev.watchlist,
    }));
    setOttMap({});

    // Hero Banner & Trending Today strictly in selected language
    loadRow('trending-today', withLang('/api/movies/trending', lang), true).then((list) => {
      if (cancelled) return;
      if (list.length) {
        setHeroMovies(list.slice(0, 6));
      } else {
        // Fallback strictly in the SAME selected language
        loadRow('trending-today', withLang('/api/movies/popular', lang), true).then((pop) => {
          if (!cancelled && pop.length) setHeroMovies(pop.slice(0, 6));
        });
      }
    });

    // Top 10 Movies Today (selected language popular)
    loadRow('top-10', withLang('/api/movies/popular', lang), true, 10);
    loadRow('te-trending', withLang('/api/movies/trending', lang), true);
    loadRow('te-toprated', withLang('/api/movies/top-rated', lang), true);

    const t1 = setTimeout(() => {
      if (cancelled) return;
      loadRow('te-nowplaying', withLang('/api/movies/now-playing', lang), true);
      loadRow('te-upcoming', withLang('/api/movies/upcoming', lang), true);
      loadRow('te-ott-trending', withLang('/api/ott/trending', lang), true);
      loadRow('te-webseries', withLang('/api/movies/web-series', lang));
      loadRow('te-classics', withLang('/api/movies/classics', lang));
    }, 250);

    const t2 = setTimeout(() => {
      if (cancelled) return;
      loadRow('te-action', withLang('/api/movies/genre/28', lang));
      loadRow('te-comedy', withLang('/api/movies/genre/35', lang));
      loadRow('te-thriller', withLang('/api/movies/genre/53', lang));
      loadRow('te-romance', withLang('/api/movies/genre/10749', lang));
      loadRow('te-crime', withLang('/api/movies/genre/80', lang));
      loadRow('te-horror', withLang('/api/movies/genre/27', lang));
      loadRow('te-family', withLang('/api/movies/genre/10751', lang));
    }, 700);

    return () => {
      cancelled = true;
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [lang, loadRow, fetchOttForRow]);

  const handlePillClick = (key) => {
    setActivePill(key);
    if (key === 'surprise') {
      window.cmSurprisePick?.();
      return;
    }
    if (key === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = QA_SCROLL_MAP[key];
    if (target) {
      document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      {/* TOP QUICK PILL BAR */}
      <div className="ref-quick-bar">
        {PILLS.map((p) => (
          <button
            key={p.key}
            className={`ref-pill${activePill === p.key ? ' active' : ''}`}
            onClick={() => handlePillClick(p.key)}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* HERO BLOCKBUSTER CARD */}
      <HeroSlider items={heroMovies} badgeLabel={`${L.toUpperCase()} BLOCKBUSTER`} />

      <div className="content-rows">
        {/* TRENDING TODAY */}
        <HorizontalRow
          id="row-trending-today"
          title={`🔥 Trending ${L} Today`}
          tag="LIVE NOW"
          movies={rows['trending-today'] || []}
          loading={!rows['trending-today']}
          ottProviders={ottMap['trending-today'] || {}}
          viewAllTo="/trending"
        />

        {/* TOP 10 MOVIES TODAY (OUTLINED RANK NUMBERS) */}
        <HorizontalRow
          id="row-top-10"
          title={`Top 10 ${L} Movies Today`}
          tag="SPOTLIGHT TOP RANK"
          movies={rows['top-10'] || []}
          loading={loadingMap['top-10'] !== false && !rows['top-10']}
          ottProviders={ottMap['top-10'] || {}}
          ranked
          skeletonCount={6}
        />

        {/* ACTOR BIRTHDAYS */}
        {birthdays.length > 0 && (
          <section className="ref-row" id="row-birthdays">
            <div className="ref-row-header">
              <div className="ref-row-title-wrap">
                <span className="ref-row-bar" />
                <h2 className="ref-row-title">🎂 Today&apos;s Birthdays</h2>
              </div>
            </div>
            <div className="birthday-strip">
              {birthdays.map((a) => {
                const yr = a.birthday ? parseInt(a.birthday.slice(0, 4), 10) : 0;
                const age = yr ? new Date().getFullYear() - yr : 0;
                return (
                  <div key={a.id} className="bday-card" onClick={() => navigate(`/person/${a.id}`)}>
                    {a.profile_url ? (
                      <img
                        className="bday-avatar"
                        src={a.profile_url}
                        alt={a.name}
                        onError={(e) => {
                          if (e.currentTarget.dataset.fallback) return;
                          e.currentTarget.dataset.fallback = '1';
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="bday-avatar-placeholder">🎂</div>
                    )}
                    <span className="bday-name">{a.name}</span>
                    {age > 0 && <span className="bday-age">🎂 {age}</span>}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <HorizontalRow
          id="row-te-trending"
          title={`Trending ${L}`}
          tag="HOT"
          movies={rows['te-trending'] || []}
          loading={loadingMap['te-trending'] !== false && !rows['te-trending']}
          ottProviders={ottMap['te-trending'] || {}}
          viewAllTo="/trending"
        />

        <HorizontalRow
          id="row-te-toprated"
          title={`Top Rated ${L}`}
          movies={rows['te-toprated'] || []}
          loading={loadingMap['te-toprated'] !== false && !rows['te-toprated']}
          ottProviders={ottMap['te-toprated'] || {}}
          viewAllTo="/top-rated"
        />

        <HorizontalRow
          id="row-te-nowplaying"
          title={`Now Playing ${L}`}
          tag="IN THEATRES"
          movies={rows['te-nowplaying'] || []}
          loading={loadingMap['te-nowplaying'] !== false && !rows['te-nowplaying']}
          ottProviders={ottMap['te-nowplaying'] || {}}
          viewAllTo="/new-releases"
        />

        <HorizontalRow
          id="row-te-upcoming"
          title={`Upcoming ${L} Releases`}
          movies={rows['te-upcoming'] || []}
          loading={loadingMap['te-upcoming'] !== false && !rows['te-upcoming']}
          ottProviders={ottMap['te-upcoming'] || {}}
          viewAllTo="/upcoming"
        />

        <HorizontalRow
          id="row-te-ott-trending"
          title={`Trending ${L} on OTT`}
          tag="NETFLIX · PRIME · AHA"
          movies={rows['te-ott-trending'] || []}
          loading={loadingMap['te-ott-trending'] !== false && !rows['te-ott-trending']}
          ottProviders={ottMap['te-ott-trending'] || {}}
          viewAllTo="/ott"
        />

        <HorizontalRow
          id="row-te-webseries"
          title={`${L} Web Series`}
          movies={rows['te-webseries'] || []}
          loading={loadingMap['te-webseries'] !== false && !rows['te-webseries']}
          isTV
          viewAllTo="/webseries"
        />

        <HorizontalRow
          id="row-te-action"
          title={`${L} Action`}
          movies={rows['te-action'] || []}
          loading={loadingMap['te-action'] !== false && !rows['te-action']}
        />

        <HorizontalRow
          id="row-te-thriller"
          title={`${L} Thrillers`}
          movies={rows['te-thriller'] || []}
          loading={loadingMap['te-thriller'] !== false && !rows['te-thriller']}
        />

        <HorizontalRow
          id="row-te-comedy"
          title={`${L} Comedy`}
          movies={rows['te-comedy'] || []}
          loading={loadingMap['te-comedy'] !== false && !rows['te-comedy']}
        />

        <HorizontalRow
          id="row-te-romance"
          title={`${L} Romance`}
          movies={rows['te-romance'] || []}
          loading={loadingMap['te-romance'] !== false && !rows['te-romance']}
        />

        <HorizontalRow
          id="row-te-crime"
          title={`${L} Crime`}
          movies={rows['te-crime'] || []}
          loading={loadingMap['te-crime'] !== false && !rows['te-crime']}
        />

        <HorizontalRow
          id="row-te-horror"
          title={`${L} Horror`}
          movies={rows['te-horror'] || []}
          loading={loadingMap['te-horror'] !== false && !rows['te-horror']}
        />

        <HorizontalRow
          id="row-te-family"
          title={`${L} Family`}
          movies={rows['te-family'] || []}
          loading={loadingMap['te-family'] !== false && !rows['te-family']}
        />

        <HorizontalRow
          id="row-te-classics"
          title={`Classic ${L} Movies`}
          movies={rows['te-classics'] || []}
          loading={loadingMap['te-classics'] !== false && !rows['te-classics']}
        />

        <HorizontalRow
          id="row-continue"
          title="Continue Watching"
          movies={rows.continue || []}
          loading={false}
          isDbItem
          hideIfEmpty
          viewAllTo="/watchlist?tab=watching"
        />

        <HorizontalRow
          id="row-recent"
          title="Recently Viewed"
          movies={rows.recent || []}
          loading={false}
          isDbItem
          hideIfEmpty
        />

        <HorizontalRow
          id="row-favorites"
          title="My Favorites"
          movies={rows.favorites || []}
          loading={false}
          isDbItem
          hideIfEmpty
          viewAllTo="/watchlist?tab=favorites"
        />

        <HorizontalRow
          id="row-watchlist"
          title="My Watchlist"
          movies={rows.watchlist || []}
          loading={false}
          isDbItem
          hideIfEmpty
          viewAllTo="/watchlist"
        />
      </div>

      <Footer />
    </>
  );
}
