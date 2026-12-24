import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { fetchJSON } from '../utils/api';
import { LANG_CELEBS, LANG_LABELS, PLACEHOLDER } from '../utils/constants';

const celebCache = new Map();

async function fetchWithConcurrency(items, worker, limit = 5) {
  const results = new Array(items.length);
  let idx = 0;
  async function run() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'heroes', label: '🦸 Heroes' },
  { id: 'heroines', label: '💃 Heroines' },
  { id: 'directors', label: '🎬 Directors' },
  { id: 'singers', label: '🎵 Singers' },
];

export default function CelebritiesPage() {
  const { lang } = useApp();
  const navigate = useNavigate();
  const L = LANG_LABELS[lang] || 'Telugu';

  const [activeTab, setActiveTab] = useState('all');
  const [sections, setSections] = useState({
    heroes: null,
    heroines: null,
    directors: null,
    singers: null,
  });

  useEffect(() => {
    document.title = `${L} Celebrities — CineMantra`;
  }, [L]);

  useEffect(() => {
    let cancelled = false;
    const celebs = LANG_CELEBS[lang] || LANG_CELEBS.te;

    const loadSection = async (key) => {
      const cacheKey = `${lang}:${key}`;
      if (celebCache.has(cacheKey)) {
        if (!cancelled) setSections((prev) => ({ ...prev, [key]: celebCache.get(cacheKey) }));
        return;
      }

      const queries = celebs[key] || [];
      const results = await fetchWithConcurrency(
        queries,
        async (q) => {
          try {
            const d = await fetchJSON(`/api/person/search?q=${encodeURIComponent(q)}`);
            if (!d.ok || !d.results?.length) return null;
            // Prefer exact match with a profile photo
            const qLow = q.toLowerCase();
            const best =
              d.results.find((p) => p.name?.toLowerCase() === qLow && (p.profile_url || p.profile_path)) ||
              d.results.find((p) => p.profile_url || p.profile_path) ||
              d.results[0];
            return best;
          } catch {
            return null;
          }
        },
        4
      );

      const seen = new Set();
      const filtered = results.filter((p) => {
        if (!p?.id || seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
      });
      if (filtered.length) celebCache.set(cacheKey, filtered);
      if (!cancelled) setSections((prev) => ({ ...prev, [key]: filtered }));
    };

    // Reset with cached values if present, otherwise null (skeleton)
    setSections({
      heroes: celebCache.get(`${lang}:heroes`) || null,
      heroines: celebCache.get(`${lang}:heroines`) || null,
      directors: celebCache.get(`${lang}:directors`) || null,
      singers: celebCache.get(`${lang}:singers`) || null,
    });

    (async () => {
      for (const key of ['heroes', 'heroines', 'directors', 'singers']) {
        if (cancelled) return;
        await loadSection(key);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [lang]);

  const defs = [
    { key: 'heroes', title: '🦸 Heroes', sub: `Most popular ${L} male actors` },
    { key: 'heroines', title: '💃 Heroines', sub: `Most popular ${L} female actors` },
    { key: 'directors', title: '🎬 Directors', sub: `Visionary ${L} filmmakers` },
    { key: 'singers', title: '🎵 Singers', sub: `Iconic voices of ${L} cinema` },
  ].filter((d) => activeTab === 'all' || activeTab === d.key);

  return (
    <div className="celeb-page">
      <div className="celeb-hero">
        <div className="celeb-hero-inner">
          <h1 className="celeb-page-title">
            <span>🎭</span> {L} Celebrities
          </h1>
          <p className="celeb-page-subtitle">Heroes, Heroines, Directors, Singers &amp; more</p>

          <div className="ref-quick-bar" style={{ padding: '1.1rem 0 0' }}>
            {TABS.map((t) => (
              <button
                key={t.id}
                className={`ref-pill${activeTab === t.id ? ' active' : ''}`}
                onClick={() => setActiveTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="celeb-sections">
        {defs.map((d) => {
          const list = sections[d.key];
          return (
            <section key={d.key} className="celeb-section">
              <div className="celeb-section-header">
                <h2 className="celeb-section-title">{d.title}</h2>
                <p className="celeb-section-sub">{d.sub}</p>
              </div>
              <div className="celeb-grid">
                {!list &&
                  Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} className="celeb-card celeb-skel">
                      <div className="celeb-avatar skeleton" />
                      <div className="celeb-skel-name skeleton" />
                      <div className="celeb-skel-sub skeleton" />
                    </div>
                  ))}
                {list && list.length === 0 && (
                  <p className="celeb-empty">Could not load {d.key}. Check your internet/TMDB key.</p>
                )}
                {list &&
                  list.map((p) => {
                    // Always route images through our Node proxy to avoid ISP blocks
                    const img =
                      p.profile_url ||
                      (p.profile_path ? `/api/tmdb-img/w185${p.profile_path}` : PLACEHOLDER);
                    const known = (p.known_for || [])
                      .slice(0, 1)
                      .map((k) => k.title || k.name || '')
                      .filter(Boolean)
                      .join('');
                    return (
                      <div
                        key={p.id}
                        className="celeb-card"
                        onClick={() => p.id && navigate(`/person/${p.id}`)}
                      >
                        <div className="celeb-avatar-wrap">
                          <img
                            className="celeb-avatar"
                            src={img}
                            alt={p.name}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.src = PLACEHOLDER;
                            }}
                          />
                        </div>
                        <div className="celeb-name">{p.name || 'Unknown'}</div>
                        <div className="celeb-dept">{known || p.known_for_department || ''}</div>
                      </div>
                    );
                  })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
