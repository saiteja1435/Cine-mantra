import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div className="footer-brand">
          <span className="footer-logo">
            Cine<span>Mantra</span>
          </span>
          <p>Your ultimate destination for cinema discovery.</p>
        </div>
        <div className="footer-links">
          <div className="footer-col">
            <h4>Explore</h4>
            <Link to="/movies">Movies</Link>
            <Link to="/webseries">Web Series</Link>
            <Link to="/trending">Trending</Link>
            <Link to="/top-rated">Top Rated</Link>
          </div>
          <div className="footer-col">
            <h4>Account</h4>
            <Link to="/my-bookings">My Bookings</Link>
            <Link to="/watchlist">Watchlist</Link>
            <Link to="/watchlist?tab=favorites">Favorites</Link>
            <Link to="/watchlist?tab=watching">History</Link>
          </div>
          <div className="footer-col">
            <h4>Company</h4>
            <a href="#about" onClick={(e) => e.preventDefault()}>About</a>
            <a href="#contact" onClick={(e) => e.preventDefault()}>Contact</a>
            <a href="#support" onClick={(e) => e.preventDefault()}>Support</a>
            <a href="#privacy" onClick={(e) => e.preventDefault()}>Privacy</a>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <p>&copy; 2025 CineMantra. All rights reserved.</p>
        <p>Built with React, Node.js &amp; Express</p>
      </div>
    </footer>
  );
}
