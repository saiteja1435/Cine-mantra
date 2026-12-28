import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { postJSON } from '../utils/api';
import { LANG_LABELS, PLACEHOLDER, formatRating, formatYear } from '../utils/constants';
import { GeminiIcon } from './Icons';

function formatCardDate(raw) {
  if (!raw) return 'TBA';
  const today = new Date().toISOString().slice(0, 10);
  if (raw > today) {
    const d = new Date(`${raw}T00:00:00`);
    if (!Number.isNaN(d.getTime())) {
      return `Releases ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    }
    return raw;
  }
  return formatYear(raw);
}

function renderBoldText(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      part
    )
  );
}

export default function AIChat() {
  const { lang, showToast, syncWlEntry } = useApp();
  const navigate = useNavigate();
  const langName = LANG_LABELS[lang] || 'Telugu';
  const suggestions = [
    'Upcoming high hype movies',
    `Naku bore kodthundhi manchi ${langName} comedy movie cheppu`,
    `Netflix lo best thriller cheppu`,
    'RRR lanti mass movies',
    `Prabhas upcoming movies`,
  ];

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      text: "Hi! I'm **CineMantra AI** 🎬 Ask me anything naturally — English, Tenglish, or Hindi! (moods, OTT hits, *'RRR lanti movies'*, upcoming releases, or plot Q&A)",
      movies: [],
    },
  ]);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [savedIds, setSavedIds] = useState(() => new Set());

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 300);
      return () => clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing]);

  const handleQuickSave = async (e, mv) => {
    e.stopPropagation();
    const id = Number(mv.id);
    if (!id || savedIds.has(id)) return;
    try {
      await postJSON('/api/watchlist/add', {
        movie_id: id,
        title: mv.title || mv.name || 'Untitled',
        poster:
          mv.poster_url ||
          (mv.poster_path ? `/api/tmdb-img/w342${mv.poster_path}` : ''),
        backdrop: mv.backdrop_path ? `/api/tmdb-img/w780${mv.backdrop_path}` : '',
        rating: Number(mv.vote_average || 0),
        release_date: mv.release_date || mv.first_air_date || '',
      });
      setSavedIds((prev) => new Set(prev).add(id));
      syncWlEntry(id, { favorite: false, watched: false });
      showToast(`Saved "${mv.title || mv.name}" to Watchlist`, 'success');
    } catch {
      showToast('Could not save to Watchlist', 'error');
    }
  };

  const sendMessage = async (overrideText) => {
    const text = (overrideText ?? input).trim();
    if (!text) return;
    setInput('');
    setShowSuggestions(false);
    const priorHistory = messages.slice(1).slice(-6).map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, { role: 'user', text, movies: [] }]);
    setTyping(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: priorHistory,
          lang,
        }),
      });
      const data = await res.json();
      setTyping(false);
      if (data.ok) {
        setMessages((prev) => [
          ...prev,
          { role: 'bot', text: data.reply, movies: data.movies || [] },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: 'bot', text: data.error || "Sorry, I couldn't process that. Try again! 🎬", movies: [] },
        ]);
      }
    } catch {
      setTyping(false);
      setMessages((prev) => [
        ...prev,
        { role: 'bot', text: 'Connection error. Please try again.', movies: [] },
      ]);
    }
  };

  return (
    <>
      <div className="ref-ai-fab-group">
        <button
          id="aiChatBtn"
          className={`ref-ai-fab${open ? ' open' : ''}`}
          aria-label="Ask CineMantra AI"
          onClick={() => setOpen((p) => !p)}
        >
          <GeminiIcon size={15} />
          <span>{open ? 'Close AI' : 'Ask CineMantra AI'}</span>
        </button>

        <button
          className="ref-scroll-top-btn"
          aria-label="Scroll to top"
          title="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
            <line x1="12" y1="19" x2="12" y2="5" />
            <polyline points="5 12 12 5 19 12" />
          </svg>
        </button>
      </div>

      <div id="aiChatWindow" className={open ? 'open' : ''} style={{ bottom: '5.5rem' }}>
        <div className="ai-header">
          <div className="ai-header-avatar">
            <GeminiIcon size={16} />
          </div>
          <div className="ai-header-info">
            <div className="ai-header-name">
              Cine<span>Mantra</span> AI
            </div>
            <div className="ai-header-status">Online · Natural Chat</div>
          </div>
        </div>

        <div className="ai-messages">
          {messages.map((m, idx) => (
            <div key={idx} className={`ai-msg ${m.role}`}>
              <div className="ai-msg-avatar">{m.role === 'user' ? 'U' : <GeminiIcon size={12} />}</div>
              <div className="ai-msg-bubble">
                {renderBoldText(m.text)}
                {m.movies?.length > 0 && (
                  <div className="ai-movie-cards">
                    {m.movies.map((mv) => {
                      const isTV = mv.media_type === 'tv' || (!mv.title && mv.name);
                      const title = mv.title || mv.name || 'Untitled';
                      const isSaved = savedIds.has(Number(mv.id));
                      const poster =
                        mv.poster_url ||
                        (mv.poster_path ? `/api/tmdb-img/w185${mv.poster_path}` : PLACEHOLDER);
                      return (
                        <div
                          key={`${mv.media_type || 'm'}-${mv.id}`}
                          className="ai-movie-card"
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            setOpen(false);
                            navigate(isTV ? `/webseries/${mv.id}` : `/movie/${mv.id}`);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              setOpen(false);
                              navigate(isTV ? `/webseries/${mv.id}` : `/movie/${mv.id}`);
                            }
                          }}
                        >
                          <img
                            src={poster}
                            alt={title}
                            onError={(e) => {
                              if (e.currentTarget.dataset.fallback) return;
                              e.currentTarget.dataset.fallback = '1';
                              e.currentTarget.src = PLACEHOLDER;
                            }}
                          />
                          <div className="ai-movie-card-info">
                            <span className="ai-movie-card-title">{title}</span>
                            <span className="ai-movie-card-meta">
                              {formatCardDate(mv.release_date || mv.first_air_date)}
                              {mv.vote_average > 0 ? ` • ★ ${formatRating(mv.vote_average)}` : ''}
                            </span>
                          </div>
                          <button
                            type="button"
                            className={`ai-movie-save-btn${isSaved ? ' saved' : ''}`}
                            title={isSaved ? 'Saved to Watchlist' : 'Add to Watchlist'}
                            aria-label={isSaved ? 'Saved' : 'Add to Watchlist'}
                            onClick={(e) => handleQuickSave(e, mv)}
                          >
                            {isSaved ? '✓' : '+'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))}
          {typing && (
            <div className="ai-msg bot ai-typing">
              <div className="ai-msg-avatar">
                <GeminiIcon size={12} />
              </div>
              <div className="ai-msg-bubble">
                <span />
                <span />
                <span />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="ai-suggestions">
          {showSuggestions &&
            suggestions.map((s) => (
              <button key={s} className="ai-suggestion-chip" onClick={() => sendMessage(s)}>
                {s}
              </button>
            ))}
        </div>

        <div className="ai-input-row">
          <input
            ref={inputRef}
            type="text"
            placeholder="Ask in English, Tenglish, or Hindi..."
            autoComplete="off"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          />
          <button className="ai-send-btn" onClick={() => sendMessage()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>
      </div>
    </>
  );
}
