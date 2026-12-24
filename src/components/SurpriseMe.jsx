import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SURPRISE_POOLS } from '../utils/constants';
import { useApp } from '../context/AppContext';

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function SurpriseMe() {
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [rolling, setRolling] = useState(false);
  const poolRef = useRef([]);
  const loadedRef = useRef(false);

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    const picks = shuffle(SURPRISE_POOLS).slice(0, 10);
    Promise.all(picks.map((url) => fetch(url).then((r) => r.json()).catch(() => ({ ok: false }))))
      .then((results) => {
        const seen = new Set();
        const items = [];
        results.forEach((d) => {
          if (d.ok && d.results?.length) {
            d.results.forEach((m) => {
              if (m.id && !seen.has(m.id)) {
                seen.add(m.id);
                items.push(m);
              }
            });
          }
        });
        poolRef.current = items;
      })
      .catch(() => {});
  }, []);

  const pickRandom = async () => {
    if (rolling) return;
    setRolling(true);
    const freshPicks = shuffle(SURPRISE_POOLS).slice(0, 2);
    const fetchPromise = Promise.all(
      freshPicks.map((url) => fetch(url).then((r) => r.json()).catch(() => ({ ok: false })))
    ).then((results) => {
      const seen = new Set(poolRef.current.map((m) => m.id));
      results.forEach((d) => {
        if (d.ok && d.results?.length) {
          d.results.forEach((m) => {
            if (m.id && !seen.has(m.id)) {
              seen.add(m.id);
              poolRef.current.push(m);
            }
          });
        }
      });
    });

    await Promise.all([fetchPromise, new Promise((r) => setTimeout(r, 420))]);
    setRolling(false);

    if (!poolRef.current.length) {
      showToast('Could not load movies', 'error');
      return;
    }
    const movie = poolRef.current[Math.floor(Math.random() * poolRef.current.length)];
    const isTV = movie.media_type === 'tv' || movie.first_air_date !== undefined;
    navigate(isTV ? `/webseries/${movie.id}` : `/movie/${movie.id}`);
  };

  useEffect(() => {
    window.cmSurprisePick = pickRandom;
    return () => {
      delete window.cmSurprisePick;
    };
  });

  return (
    <>
      <button id="surpriseBtn" className={`ref-surprise-fab${rolling ? ' rolling' : ''}`} onClick={pickRandom}>
        <span style={{ fontSize: '1.05rem' }}>🎲</span>
        <span>Surprise Me</span>
      </button>

      <div id="diceRollOverlay" className={rolling ? 'open' : ''}>
        <div className="dice-roll-wrap">
          <div className="dice-roll-cube">
            <div className="dice-roll-face f-front">
              <div className="dice-roll-pip" style={{ gridColumn: 2, gridRow: 2 }} />
            </div>
            <div className="dice-roll-face f-back">
              <div className="dice-roll-pip" style={{ gridColumn: 1, gridRow: 1 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 3, gridRow: 1 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 1, gridRow: 2 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 3, gridRow: 2 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 1, gridRow: 3 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 3, gridRow: 3 }} />
            </div>
            <div className="dice-roll-face f-right">
              <div className="dice-roll-pip" style={{ gridColumn: 3, gridRow: 1 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 2, gridRow: 2 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 1, gridRow: 3 }} />
            </div>
            <div className="dice-roll-face f-left">
              <div className="dice-roll-pip" style={{ gridColumn: 1, gridRow: 1 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 3, gridRow: 1 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 1, gridRow: 3 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 3, gridRow: 3 }} />
            </div>
            <div className="dice-roll-face f-top">
              <div className="dice-roll-pip" style={{ gridColumn: 3, gridRow: 1 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 1, gridRow: 3 }} />
            </div>
            <div className="dice-roll-face f-bottom">
              <div className="dice-roll-pip" style={{ gridColumn: 1, gridRow: 1 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 3, gridRow: 1 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 2, gridRow: 2 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 1, gridRow: 3 }} />
              <div className="dice-roll-pip" style={{ gridColumn: 3, gridRow: 3 }} />
            </div>
          </div>
        </div>
        <div className="dice-roll-label">Finding your movie...</div>
      </div>
    </>
  );
}
