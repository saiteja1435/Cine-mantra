import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { fetchJSON, postJSON, withLang } from '../utils/api';
import { LANG_LABELS } from '../utils/constants';
import MovieCard, { MovieCardSkeleton } from '../components/MovieCard';
import { InfoIcon } from '../components/Icons';

export default function BrowsePage({ apiUrl, title, subtitle, icon = '🎬' }) {
  const { lang, showToast } = useApp();
  const L = LANG_LABELS[lang] || lang;
  const fullTitle = `${L} ${title}`;
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ottProviders, setOttProviders] = useState({});

  useEffect(() => {
    document.title = `${fullTitle} — CineMantra`;
  }, [fullTitle]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setOttProviders({});

    fetchJSON(withLang(apiUrl, lang))
      .then((data) => {
        if (cancelled) return;
        const list = data.ok ? data.results || [] : [];
        setMovies(list);
        const ids = list.map((m) => m.id).filter(Boolean);
        if (ids.length) {
          postJSON('/api/movies/ott-providers', { ids })
            .then((res) => {
              if (!cancelled && res.ok && res.providers) {
                setOttProviders(res.providers);
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMovies([]);
          showToast('Failed to load movies', 'error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [apiUrl, lang, showToast]);

  return (
    <div className="browse-page">
      <div className="browse-hero">
        <div className="browse-hero-icon">{icon}</div>
        <div>
          <h1 className="browse-title">{fullTitle}</h1>
          <p className="browse-subtitle">{subtitle}</p>
        </div>
      </div>

      <div className="browse-grid">
        {loading && Array.from({ length: 20 }).map((_, i) => <MovieCardSkeleton key={i} />)}
        {!loading &&
          movies.map((m) => (
            <MovieCard key={m.id} movie={m} ottProvider={ottProviders[String(m.id)] || null} />
          ))}
      </div>

      {!loading && !movies.length && (
        <div className="browse-empty" style={{ display: 'flex' }}>
          <InfoIcon size={48} />
          <p>No movies found right now. Try again later.</p>
        </div>
      )}
    </div>
  );
}
