import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchJSON, postJSON } from '../utils/api';
import { PLACEHOLDER } from '../utils/constants';
import { useApp } from '../context/AppContext';

export default function BookingPage() {
  const { movieId } = useParams();
  const numericId = parseInt(movieId, 10);
  const { showToast } = useApp();

  const [step, setStep] = useState(1);
  const [movie, setMovie] = useState(null);
  const [showData, setShowData] = useState(null);
  const [takenSeats, setTakenSeats] = useState(new Set());

  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTheater, setSelectedTheater] = useState(null);
  const [selectedTime, setSelectedTime] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticket, setTicket] = useState(null);

  useEffect(() => {
    document.title = 'Book Tickets – CineMantra';
    fetchJSON(`/api/movie/${movieId}/shows`)
      .then((d) => {
        if (!d.ok) return;
        setShowData(d);
        const taken = new Set();
        d.seat_categories.forEach((cat) => {
          (d.rows[cat.name] || []).forEach((row) => {
            for (let s = 1; s <= d.seats_per_row; s++) {
              if (Math.random() < 0.2) taken.add(`${row}${s}`);
            }
          });
        });
        setTakenSeats(taken);
      })
      .catch(() => {});

    fetchJSON(`/api/movie/${movieId}`)
      .then((md) => {
        if (md.ok && md.details) setMovie(md.details);
      })
      .catch(() => {});
  }, [movieId]);

  const seatPriceMap = useMemo(() => {
    const map = {};
    if (!showData) return map;
    showData.seat_categories.forEach((cat) => {
      (showData.rows[cat.name] || []).forEach((row) => {
        for (let s = 1; s <= showData.seats_per_row; s++) {
          map[`${row}${s}`] = cat.price;
        }
      });
    });
    return map;
  }, [showData]);

  const totalPrice = selectedSeats.reduce((sum, id) => sum + (seatPriceMap[id] || 0), 0);

  const toggleSeat = (seatId) => {
    if (takenSeats.has(seatId)) return;
    setSelectedSeats((prev) => {
      if (prev.includes(seatId)) return prev.filter((s) => s !== seatId);
      if (prev.length >= 8) {
        showToast('Maximum 8 seats per booking', 'warn');
        return prev;
      }
      return [...prev, seatId];
    });
  };

  const handleBook = async () => {
    if (!name.trim()) {
      showToast('Please enter your name', 'error');
      return;
    }
    if (!/^\d{10}$/.test(phone.trim())) {
      showToast('Enter a valid 10-digit mobile number', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await postJSON('/api/bookings', {
        movie_id: numericId,
        movie_title: movie?.title || 'Movie',
        poster: movie?.poster_url || '',
        show_date: selectedDate,
        show_time: selectedTime,
        theater: selectedTheater,
        seats: selectedSeats.join(','),
        total_price: totalPrice,
      });
      if (!res.ok) throw new Error(res.error || 'Booking failed');
      setTicket(res.booking);
      setStep(4);
    } catch (e) {
      showToast(e.message || 'Booking failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const theaterTimes =
    showData?.theaters?.find((t) => t.name === selectedTheater)?.times || [];

  return (
    <div className="bk-page">
      <div className="bk-header">
        <img
          className="bk-poster"
          src={movie?.poster_url || PLACEHOLDER}
          alt="poster"
          onError={(e) => {
            e.currentTarget.src = PLACEHOLDER;
          }}
        />
        <div>
          <div className="bk-movie-title">{movie?.title || 'Loading...'}</div>
          <div className="bk-movie-meta">
            {[movie?.release_date?.slice(0, 4), movie?.runtime ? `${movie.runtime} min` : '']
              .filter(Boolean)
              .join(' · ')}
          </div>
        </div>
      </div>

      <div className="bk-steps">
        {['1. Show', '2. Seats', '3. Confirm', '4. Done'].map((label, i) => (
          <div
            key={label}
            className={`bk-step${step === i + 1 ? ' active' : ''}${step > i + 1 ? ' done' : ''}`}
          >
            {label}
          </div>
        ))}
      </div>

      {/* Step 1 */}
      {step === 1 && showData && (
        <div className="bk-panel active">
          <div className="bk-label">Select Date</div>
          <div className="bk-chips">
            {showData.dates.map((d) => (
              <button
                key={d}
                className={`bk-chip${selectedDate === d ? ' sel' : ''}`}
                onClick={() => {
                  setSelectedDate(d);
                  setSelectedTheater(null);
                  setSelectedTime(null);
                }}
              >
                {d}
              </button>
            ))}
          </div>

          {selectedDate && (
            <>
              <div className="bk-label">Select Theater</div>
              <div className="bk-chips">
                {showData.theaters.map((t) => (
                  <button
                    key={t.name}
                    className={`bk-chip${selectedTheater === t.name ? ' sel' : ''}`}
                    onClick={() => {
                      setSelectedTheater(t.name);
                      setSelectedTime(null);
                    }}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </>
          )}

          {selectedTheater && (
            <>
              <div className="bk-label">Select Show Time</div>
              <div className="bk-chips">
                {theaterTimes.map((tm) => (
                  <button
                    key={tm}
                    className={`bk-chip${selectedTime === tm ? ' sel' : ''}`}
                    onClick={() => setSelectedTime(tm)}
                  >
                    {tm}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="bk-nav-btns">
            <button
              className="bk-btn bk-btn-primary"
              disabled={!(selectedDate && selectedTheater && selectedTime)}
              onClick={() => setStep(2)}
            >
              Next: Select Seats →
            </button>
          </div>
        </div>
      )}

      {/* Step 2 */}
      {step === 2 && showData && (
        <div className="bk-panel active">
          <div className="bk-screen">◀ SCREEN ▶</div>

          <div className="bk-legend">
            <span>
              <div className="bk-legend-box" style={{ background: '#1a1a2e', border: '1px solid #333' }} /> Available
            </span>
            <span>
              <div className="bk-legend-box" style={{ background: '#4caf50' }} /> Selected
            </span>
            <span>
              <div className="bk-legend-box" style={{ background: '#333', opacity: 0.5 }} /> Taken
            </span>
          </div>

          {showData.seat_categories.map((cat) => (
            <div key={cat.name} className="bk-seat-section">
              <div className="bk-seat-cat-label">
                {cat.name} — ₹{cat.price}
              </div>
              {(showData.rows[cat.name] || []).map((row) => (
                <div key={row} className="bk-seat-row">
                  <div className="bk-row-label">{row}</div>
                  {Array.from({ length: showData.seats_per_row }, (_, i) => i + 1).map((s) => {
                    const id = `${row}${s}`;
                    const isTaken = takenSeats.has(id);
                    const isSel = selectedSeats.includes(id);
                    return (
                      <div
                        key={id}
                        title={id}
                        className={`bk-seat${isTaken ? ' taken' : ''}${isSel ? ' sel' : ''}`}
                        onClick={() => toggleSeat(id)}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          ))}

          {selectedSeats.length > 0 && (
            <div className="bk-summary">
              <div className="bk-summary-row">
                <span>Selected Seats</span>
                <span>{selectedSeats.join(', ')}</span>
              </div>
              <div className="bk-summary-row">
                <span>Total</span>
                <span>₹{totalPrice}</span>
              </div>
            </div>
          )}

          <div className="bk-nav-btns">
            <button className="bk-btn bk-btn-outline" onClick={() => setStep(1)}>
              ← Back
            </button>
            <button
              className="bk-btn bk-btn-primary"
              disabled={!selectedSeats.length}
              onClick={() => setStep(3)}
            >
              Next: Confirm →
            </button>
          </div>
        </div>
      )}

      {/* Step 3 */}
      {step === 3 && (
        <div className="bk-panel active">
          <div className="bk-summary">
            <div className="bk-summary-row"><span>Movie</span><span>{movie?.title || 'Movie'}</span></div>
            <div className="bk-summary-row"><span>Date</span><span>{selectedDate}</span></div>
            <div className="bk-summary-row"><span>Theater</span><span>{selectedTheater}</span></div>
            <div className="bk-summary-row"><span>Show Time</span><span>{selectedTime}</span></div>
            <div className="bk-summary-row"><span>Seats</span><span>{selectedSeats.join(', ')}</span></div>
            <div className="bk-summary-row"><span>Total</span><span>₹{totalPrice}</span></div>
          </div>

          <div className="bk-form-group">
            <label>Your Name</label>
            <input
              className="bk-input"
              placeholder="Enter your name"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="bk-form-group">
            <label>Mobile Number</label>
            <input
              className="bk-input"
              placeholder="10-digit mobile number"
              maxLength={15}
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div className="bk-nav-btns">
            <button className="bk-btn bk-btn-outline" onClick={() => setStep(2)}>
              ← Back
            </button>
            <button className="bk-btn bk-btn-primary" disabled={submitting} onClick={handleBook}>
              {submitting ? 'Booking...' : `Confirm & Pay ₹${totalPrice}`}
            </button>
          </div>
        </div>
      )}

      {/* Step 4 */}
      {step === 4 && ticket && (
        <div className="bk-panel active">
          <div className="bk-ticket">
            <div className="bk-ticket-top">
              <h2>🎟 Booking Confirmed!</h2>
              <p>Enjoy your movie experience</p>
            </div>
            <div className="bk-ticket-body">
              <div className="bk-ticket-row"><span className="label">Movie</span><span className="value">{ticket.movie_title}</span></div>
              <div className="bk-ticket-row"><span className="label">Theater</span><span className="value">{ticket.theater}</span></div>
              <div className="bk-ticket-row"><span className="label">Date</span><span className="value">{ticket.show_date}</span></div>
              <div className="bk-ticket-row"><span className="label">Time</span><span className="value">{ticket.show_time}</span></div>
              <div className="bk-ticket-row"><span className="label">Seats</span><span className="value">{ticket.seats}</span></div>
              <div className="bk-ticket-row"><span className="label">Amount Paid</span><span className="value">₹{ticket.total_price}</span></div>
            </div>
            <div className="bk-ticket-id">Booking ID: #{ticket.id}</div>
          </div>
          <div className="bk-nav-btns" style={{ justifyContent: 'center', marginTop: '1.5rem', gap: '.75rem' }}>
            <Link to="/my-bookings" className="bk-btn bk-btn-outline">
              My Bookings
            </Link>
            <Link to={`/movie/${movieId}`} className="bk-btn bk-btn-primary">
              Back to Movie
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
