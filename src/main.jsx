import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './styles/style.css';
import './styles/navbar.css';
import './styles/hero.css';
import './styles/cards.css';
import './styles/responsive.css';
import './styles/ai_chat.css';
import './styles/auth.css';
import './styles/compare.css';
import './styles/movie.css';
import './styles/watchlist.css';
import './styles/search.css';
import './styles/person.css';
import './styles/celebrities.css';
import './styles/booking.css';
import './styles/splash.css';
import './styles/calendar.css';
import './styles/my_bookings.css';
import './styles/offline.css';
import './styles/reference-theme.css';

import App from './App';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => reg.update())
      .catch(() => {});
  });
}
