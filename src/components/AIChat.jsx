import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { LANG_LABELS, PLACEHOLDER, formatRating, formatYear } from '../utils/constants';
import { GeminiIcon } from './Icons';

const CHAT_STORAGE_KEY = 'cm_ai_chat_history';

const INITIAL_BOT_MSG = {
  role: 'bot',
  text: "Hi! I'm **CineMantra AI** 🎬 Ask me anything naturally — English, Tenglish, or Hindi! (moods, OTT hits, *'RRR lanti movies'*, upcoming releases, or plot Q&A)",
  movies: [],
};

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

// Render bold text AND proper line breaks / bullet lines cleanly
function renderFormattedText(text) {
  const lines = String(text || '').split(/\n+/);
  return lines.map((line, li) => {
    const trimmed = line.trim();
    const isBullet = /^[-*•]\s+/.test(trimmed);
    const content = isBullet ? trimmed.replace(/^[-*•]\s+/, '• ') : line;
    const parts = content.split(/(\*\*[^*]+\*\*)/g);
    const rendered = parts.map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        part
      )
    );
    return (
      <span key={li} className={isBullet ? 'ai-msg-bullet' : 'ai-msg-line'}>
        {rendered}
      </span>
    );
  });
}

function loadSavedChat() {
  try {
    const raw = sessionStorage.getItem(CHAT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore
  }
  return [INITIAL_BOT_MSG];
}

export default function AIChat() {
  const { lang, showToast, wlMap, toggleWatchlistCard } = useApp();
  const navigate = useNavigate();
  const langName = LANG_LABELS[lang] || 'Telugu';
  const suggestions = [
    'Upcoming high hype movies',
    `Naku bore kodthundhi manchi ${langName} comedy movie cheppu`,
    'Netflix lo best thriller cheppu',
    'RRR lanti mass movies',
    'Prabhas upcoming movies',
  ];

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(() => loadSavedChat());
  const [showSuggestions, setShowSuggestions] = useState(() => loadSavedChat().length <= 1);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [listening, setListening] = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const sendingRef = useRef(false);
  const recognitionRef = useRef(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  useEffect(() => {
    try {
      sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-20)));
    } catch {
      // ignore storage quota
    }
  }, [messages]);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 300);
      return () => clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing]);

  const handleClearChat = () => {
    if (typing) return;
    setMessages([INITIAL_BOT_MSG]);
    setShowSuggestions(true);
    try {
      sessionStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // ignore
    }
    showToast('Chat cleared', 'info');
  };

  const handleVoiceInput = () => {
    if (!speechSupported || typing) return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = lang === 'te' ? 'te-IN' : lang === 'hi' ? 'hi-IN' : lang === 'ta' ? 'ta-IN' : 'en-IN';
    rec.interimResults = false;
    recognitionRef.current = rec;
    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript.trim();
      setListening(false);
      if (transcript) sendMessage(transcript);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
    setListening(true);
  };

  const sendMessage = async (overrideText) => {
    if (sendingRef.current || typing) return;
    const text = (overrideText ?? input).trim();
    if (!text) return;
    sendingRef.current = true;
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
      setMessages((prev) => [
        ...prev,
        { role: 'bot', text: 'Connection error. Please try again.', movies: [] },
      ]);
    } finally {
      setTyping(false);
      sendingRef.current = false;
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
          <button
            type="button"
            className="ai-clear-btn"
            title="Clear chat"
            aria-label="Clear chat"
            onClick={handleClearChat}
            disabled={typing}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="15" height="15">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14H6L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
            </svg>
          </button>
        </div>

        <div className="ai-messages">
          {messages.map((m, idx) => (
            <div key={idx} className={`ai-msg ${m.role}`}>
              <div className="ai-msg-avatar">{m.role === 'user' ? 'U' : <GeminiIcon size={12} />}</div>
              <div className="ai-msg-bubble">
                {renderFormattedText(m.text)}
                {m.movies?.length > 0 && (
                  <div className="ai-movie-cards">
                    {m.movies.map((mv) => {
                      const isTV = mv.media_type === 'tv' || (!mv.title && mv.name);
                      const title = mv.title || mv.name || 'Untitled';
                      const isSaved = Boolean(wlMap?.has(Number(mv.id)));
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
                            loading="lazy"
                            decoding="async"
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
                            title={isSaved ? 'Remove from Watchlist' : 'Add to Watchlist'}
                            aria-label={isSaved ? 'Remove from Watchlist' : 'Add to Watchlist'}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleWatchlistCard(mv);
                            }}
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
            placeholder={listening ? 'Listening...' : 'Ask in English, Tenglish, or Hindi...'}
            autoComplete="off"
            value={input}
            disabled={typing}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          />
          {speechSupported && (
            <button
              type="button"
              className={`ai-mic-btn${listening ? ' listening' : ''}`}
              title="Voice message"
              aria-label="Voice message"
              disabled={typing}
              onClick={handleVoiceInput}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                <rect x="9" y="2" width="6" height="11" rx="3" />
                <path d="M19 10a7 7 0 0 1-14 0" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
            </button>
          )}
          <button className="ai-send-btn" disabled={typing || !input.trim()} onClick={() => sendMessage()}>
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
