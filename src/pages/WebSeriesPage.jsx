import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { fetchJSON, withLang } from '../utils/api';
import { LANG_LABELS } from '../utils/constants';
import HeroSlider from '../components/HeroSlider';
import HorizontalRow from '../components/HorizontalRow';

const TABS = [
  { row: 'row-ws-trending', label: '🔥 Trending' },
  { row: 'row-ws-toprated', label: '⭐ Top Rated' },
  { row: 'row-ws-new', label: '🆕 New' },
  { row: 'row-ws-drama', label: '🎭 Drama' },
  { row: 'row-ws-crime', label: '🕵️ Crime' },
  { row: 'row-ws-thriller', label: '🔎 Thriller' },
  { row: 'row-ws-comedy', label: '😂 Comedy' },
  { row: 'row-ws-romance', label: '❤️ Romance' },
  { row: 'row-ws-action', label: '⚔ Action' },
  { row: 'row-ws-ott', label: '🌐 OTT' },
];

export default function WebSeriesPage() {
  const { lang } = useApp();
  const L = LANG_LABELS[lang] || lang;

  const [activeTab, setActiveTab] = useState('row-ws-trending');
  const [heroItems, setHeroItems] = useState([]);
  const [rows, setRows] = useState({});
  const [loadingMap, setLoadingMap] = useState({});

  useEffect(() => {
    document.title = `${L} Web Series — CineMantra`;
  }, [L]);

  useEffect(() => {
    let cancelled = false;

    const loadRow = (key, url) => {
      setLoadingMap((p) => ({ ...p, [key]: true }));
      fetchJSON(url)
        .then((d) => {
          if (!cancelled) {
            setRows((p) => ({ ...p, [key]: d.ok ? d.results || [] : [] }));
            if (key === 'ws-trending' && d.ok && d.results?.length) {
              setHeroItems(d.results.slice(0, 5));
            }
          }
        })
        .catch(() => {
          if (!cancelled) setRows((p) => ({ ...p, [key]: [] }));
        })
        .finally(() => {
          if (!cancelled) setLoadingMap((p) => ({ ...p, [key]: false }));
        });
    };

    loadRow('ws-trending', withLang('/api/movies/web-series', lang));
    loadRow('ws-toprated', withLang('/api/movies/web-series/top-rated', lang));
    loadRow('ws-new', withLang('/api/movies/web-series/new', lang));

    const timer = setTimeout(() => {
      if (cancelled) return;
      loadRow('ws-drama', withLang('/api/movies/web-series/genre/18', lang));
      loadRow('ws-crime', withLang('/api/movies/web-series/genre/80', lang));
      loadRow('ws-thriller', withLang('/api/movies/web-series/genre/53', lang));
      loadRow('ws-comedy', withLang('/api/movies/web-series/genre/35', lang));
      loadRow('ws-romance', withLang('/api/movies/web-series/genre/10749', lang));
      loadRow('ws-action', withLang('/api/movies/web-series/genre/28', lang));
      loadRow('ws-ott', withLang('/api/movies/web-series/ott', lang));
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [lang]);

  const sections = [
    { id: 'ws-trending', title: `🔥 Trending ${L} Web Series`, subtitle: `Most watched ${L} series right now` },
    { id: 'ws-toprated', title: `⭐ Top Rated ${L} Web Series`, subtitle: `Highest rated ${L} series` },
    { id: 'ws-new', title: `🆕 New ${L} Web Series`, subtitle: `Latest ${L} series releases` },
    { id: 'ws-drama', title: `🎭 ${L} Drama Web Series`, subtitle: `Emotional ${L} drama series` },
    { id: 'ws-crime', title: `🕵️ ${L} Crime Web Series`, subtitle: `Gripping ${L} crime series` },
    { id: 'ws-thriller', title: `🔎 ${L} Thriller Web Series`, subtitle: `Edge-of-seat ${L} thrillers` },
    { id: 'ws-comedy', title: `😂 ${L} Comedy Web Series`, subtitle: `Laugh-out-loud ${L} series` },
    { id: 'ws-romance', title: `❤️ ${L} Romance Web Series`, subtitle: `Best ${L} love stories` },
    { id: 'ws-action', title: `⚔ ${L} Action Web Series`, subtitle: `High-octane ${L} action series` },
    { id: 'ws-ott', title: `🌐 Top ${L} OTT`, subtitle: `Best ${L} streaming picks` },
  ];

  return (
    <>
      <HeroSlider
        items={heroItems}
        badgeLabel={`Trending ${L} Web Series`}
        isTV
        intervalMs={7000}
        primaryLabel="Watch Now"
        secondaryLabel="More Info"
      />

      <div className="ws-filter-tabs">
        {TABS.map((t) => (
          <button
            key={t.row}
            className={`ws-tab${activeTab === t.row ? ' active' : ''}`}
            onClick={() => {
              setActiveTab(t.row);
              document.getElementById(t.row)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="content-rows">
        {sections.map((s) => (
          <HorizontalRow
            key={s.id}
            id={`row-${s.id}`}
            title={s.title}
            subtitle={s.subtitle}
            movies={rows[s.id] || []}
            loading={loadingMap[s.id] !== false && !rows[s.id]}
            isTV
            fallbackGenreLabel="Web Series"
          />
        ))}
      </div>
    </>
  );
}
