import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { fetchJSON } from '../utils/api';
import { LANG_LABELS, PLACEHOLDER } from '../utils/constants';
import { ChevronLeftIcon, ChevronRightIcon } from '../components/Icons';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const pad = (n) => String(n).padStart(2, '0');

export default function CalendarPage() {
  const { lang } = useApp();
  const navigate = useNavigate();
  const L = LANG_LABELS[lang] || lang;

  const today = new Date();
  const [curYear, setCurYear] = useState(today.getFullYear());
  const [curMonth, setCurMonth] = useState(today.getMonth() + 1);
  const [movieMap, setMovieMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    document.title = `${L} Movie Calendar — CineMantra`;
  }, [L]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setSelected(null);

    fetchJSON(`/api/telugu/calendar?year=${curYear}&month=${curMonth}&lang=${lang}`)
      .then((data) => {
        if (cancelled) return;
        const map = {};
        (data.results || []).forEach((m) => {
          const d = (m.release_date || '').slice(0, 10);
          if (!d) return;
          if (!map[d]) map[d] = [];
          map[d].push(m);
        });
        setMovieMap(map);
      })
      .catch(() => {
        if (!cancelled) setMovieMap({});
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [curYear, curMonth, lang]);

  const prevMonth = () => {
    if (curMonth === 1) {
      setCurMonth(12);
      setCurYear((y) => y - 1);
    } else {
      setCurMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (curMonth === 12) {
      setCurMonth(1);
      setCurYear((y) => y + 1);
    } else {
      setCurMonth((m) => m + 1);
    }
  };

  const firstDay = new Date(curYear, curMonth - 1, 1).getDay();
  const daysInMonth = new Date(curYear, curMonth, 0).getDate();
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  return (
    <div className="cal-page">
      <div className="cal-header">
        <h1 className="cal-heading">🗓️ {L} Movie Calendar</h1>
        <p className="cal-sub">Monthly view of upcoming &amp; released {L} movies</p>
        <div className="cal-nav">
          <button className="cal-nav-btn" onClick={prevMonth} aria-label="Previous month">
            <ChevronLeftIcon />
          </button>
          <span className="cal-month-label">
            {MONTHS[curMonth - 1]} {curYear}
          </span>
          <button className="cal-nav-btn" onClick={nextMonth} aria-label="Next month">
            <ChevronRightIcon />
          </button>
        </div>
      </div>

      <div className="cal-grid-wrap">
        <div className="cal-day-headers">
          <span>Sun</span>
          <span>Mon</span>
          <span>Tue</span>
          <span>Wed</span>
          <span>Thu</span>
          <span>Fri</span>
          <span>Sat</span>
        </div>
        <div className="cal-grid">
          {loading ? (
            <div className="cal-loading">Loading...</div>
          ) : (
            <>
              {Array.from({ length: firstDay }).map((_, i) => (
                <div key={`empty-${i}`} className="cal-cell cal-cell-empty" />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
                const dateStr = `${curYear}-${pad(curMonth)}-${pad(d)}`;
                const movies = movieMap[dateStr] || [];
                const isToday = dateStr === todayStr;
                return (
                  <div
                    key={dateStr}
                    className={`cal-cell${isToday ? ' cal-cell-today' : ''}${
                      movies.length ? ' cal-cell-has-movies' : ''
                    }`}
                    onClick={() => movies.length && setSelected({ dateStr, movies })}
                  >
                    <span className="cal-day-num">{d}</span>
                    {movies.length > 0 && <span className="cal-movie-dot">{movies.length}</span>}
                    {movies.slice(0, 2).map((m) => {
                      const title = m.title || m.name || '';
                      return (
                        <div key={m.id} className="cal-movie-chip" title={title}>
                          {title.slice(0, 14)}
                          {title.length > 14 ? '…' : ''}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>

      {selected && (
        <div className="cal-detail">
          <h2 className="cal-detail-title">🎬 Releases on {selected.dateStr}</h2>
          <div className="cal-detail-cards">
            {selected.movies.map((m) => (
              <div
                key={m.id}
                className="cal-movie-card"
                onClick={() => navigate(`/movie/${m.id}`)}
              >
                <img
                  src={m.poster_url || PLACEHOLDER}
                  alt={m.title || ''}
                  onError={(e) => {
                    e.currentTarget.src = PLACEHOLDER;
                  }}
                />
                <div className="cal-movie-info">
                  <strong>{m.title || m.name || 'Untitled'}</strong>
                  <span>
                    {(m.overview || '').slice(0, 100)}
                    {(m.overview || '').length > 100 ? '…' : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
