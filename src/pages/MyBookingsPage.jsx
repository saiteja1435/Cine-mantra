import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { fetchJSON, postJSON } from '../utils/api';
import { PLACEHOLDER } from '../utils/constants';

export default function MyBookingsPage() {
  const { uid } = useAuth();
  const { showToast } = useApp();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'My Bookings – CineMantra';
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await fetchJSON('/api/bookings');
      setBookings(d.ok ? d.bookings || [] : []);
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [uid, load]);

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this booking?')) return;
    try {
      const d = await postJSON(`/api/bookings/${id}/cancel`, {});
      if (d.ok) {
        showToast('Booking cancelled', 'info');
        load();
      } else {
        showToast(d.error || 'Failed to cancel', 'error');
      }
    } catch {
      showToast('Failed to cancel', 'error');
    }
  };

  return (
    <div className="mb-page">
      <div className="mb-title">🎟 My Bookings</div>
      {loading ? (
        <div className="mb-empty">Loading...</div>
      ) : !bookings.length ? (
        <div className="mb-empty">
          No bookings yet. <Link to="/">Browse movies</Link> and book tickets!
        </div>
      ) : (
        bookings.map((b) => (
          <div key={b.id} className="mb-card">
            <img
              className="mb-poster"
              src={b.poster || PLACEHOLDER}
              alt={b.movie_title}
              onError={(e) => {
                e.currentTarget.src = PLACEHOLDER;
              }}
            />
            <div className="mb-info">
              <div className="mb-movie">{b.movie_title}</div>
              <div className="mb-detail">
                📍 {b.theater}
                <br />
                📅 {b.show_date} &nbsp;⏰ {b.show_time}
              </div>
              <div className="mb-seats">Seats: {b.seats}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '.75rem', flexWrap: 'wrap', marginTop: '.4rem' }}>
                <span className="mb-price">₹{b.total_price}</span>
                <span className={`mb-status ${b.status}`}>
                  {b.status.charAt(0).toUpperCase() + b.status.slice(1)}
                </span>
                {b.status === 'confirmed' && (
                  <button className="mb-cancel" onClick={() => handleCancel(b.id)}>
                    Cancel
                  </button>
                )}
              </div>
              <div style={{ fontSize: '.7rem', color: '#666', marginTop: '.3rem' }}>
                Booking #{b.id}
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
