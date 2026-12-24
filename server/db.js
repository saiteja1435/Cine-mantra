import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DB_PATH = isServerless
  ? path.join(os.tmpdir(), 'cinemantra.db')
  : path.join(__dirname, '..', 'cinemantra.db');

let db = null;
let useMemory = false;

// In-memory fallback (used only if node:sqlite is unavailable on the runtime)
const mem = {
  watchlist: [],
  recent: [],
  reviews: [],
  bookings: [],
  prefs: new Map(),
  nextId: 1,
};

try {
  const sqlite = await import('node:sqlite');
  db = new sqlite.DatabaseSync(DB_PATH);
} catch (e) {
  console.warn('[DB] node:sqlite unavailable, using in-memory store:', e.message);
  useMemory = true;
}

export function initDb() {
  if (useMemory || !db) return;

  db.exec(`
    CREATE TABLE IF NOT EXISTS watchlist (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id      TEXT    NOT NULL DEFAULT 'local',
      movie_id     INTEGER NOT NULL,
      title        TEXT    NOT NULL,
      poster       TEXT,
      backdrop     TEXT,
      rating       REAL    DEFAULT 0,
      release_date TEXT,
      status       TEXT    DEFAULT 'watching',
      created_at   TEXT    DEFAULT (datetime('now')),
      favorite     INTEGER DEFAULT 0,
      watched      INTEGER DEFAULT 0,
      user_rating  REAL    DEFAULT 0,
      notes        TEXT    DEFAULT '',
      collection   TEXT    DEFAULT '',
      genres       TEXT    DEFAULT '',
      language     TEXT    DEFAULT '',
      runtime      INTEGER DEFAULT 0
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_watchlist_user_movie ON watchlist(user_id, movie_id);

    CREATE TABLE IF NOT EXISTS recent (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id      TEXT    NOT NULL DEFAULT 'local',
      movie_id     INTEGER NOT NULL,
      title        TEXT    NOT NULL,
      poster       TEXT,
      backdrop     TEXT,
      rating       REAL    DEFAULT 0,
      release_date TEXT,
      viewed_at    TEXT    DEFAULT (datetime('now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_recent_user_movie ON recent(user_id, movie_id);

    CREATE TABLE IF NOT EXISTS user_preferences (
      id                 INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id            TEXT    NOT NULL DEFAULT 'local',
      taste_summary      TEXT    DEFAULT '',
      favorite_genres    TEXT    DEFAULT '',
      favorite_actors    TEXT    DEFAULT '',
      favorite_directors TEXT    DEFAULT '',
      preferred_runtime  TEXT    DEFAULT '',
      preferred_years    TEXT    DEFAULT '',
      mood               TEXT    DEFAULT '',
      updated_at         TEXT    DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS search_history (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     TEXT    NOT NULL DEFAULT 'local',
      query       TEXT    NOT NULL,
      searched_at TEXT    DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_reviews (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      movie_id     INTEGER NOT NULL,
      user_id      TEXT    NOT NULL DEFAULT 'local',
      display_name TEXT    NOT NULL DEFAULT 'Anonymous',
      rating       REAL    NOT NULL DEFAULT 0,
      review_text  TEXT    NOT NULL DEFAULT '',
      created_at   TEXT    DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_reviews_movie ON user_reviews(movie_id);

    CREATE TABLE IF NOT EXISTS bookings (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     TEXT    NOT NULL DEFAULT 'local',
      movie_id    INTEGER NOT NULL,
      movie_title TEXT    NOT NULL,
      poster      TEXT    DEFAULT '',
      show_date   TEXT    NOT NULL,
      show_time   TEXT    NOT NULL,
      theater     TEXT    NOT NULL,
      seats       TEXT    NOT NULL,
      total_price REAL    NOT NULL DEFAULT 0,
      status      TEXT    DEFAULT 'confirmed',
      booked_at   TEXT    DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
  `);

  const migrations = [
    ['watchlist', 'user_id', "TEXT DEFAULT 'local'"],
    ['watchlist', 'user_rating', 'REAL DEFAULT 0'],
    ['watchlist', 'notes', "TEXT DEFAULT ''"],
    ['watchlist', 'collection', "TEXT DEFAULT ''"],
    ['watchlist', 'genres', "TEXT DEFAULT ''"],
    ['watchlist', 'language', "TEXT DEFAULT ''"],
    ['watchlist', 'runtime', 'INTEGER DEFAULT 0'],
    ['recent', 'user_id', "TEXT DEFAULT 'local'"],
    ['search_history', 'user_id', "TEXT DEFAULT 'local'"],
  ];
  for (const [table, col, def] of migrations) {
    try {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
    } catch {
      // column already exists
    }
  }
}

const nowIso = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

// ── Watchlist ────────────────────────────────────────────────
export function wlGetAll(userId = 'local') {
  if (useMemory) {
    return mem.watchlist.filter((r) => r.user_id === userId);
  }
  return db.prepare('SELECT * FROM watchlist WHERE user_id = ? ORDER BY created_at DESC').all(userId);
}

export function wlGetOne(movieId, userId = 'local') {
  if (useMemory) {
    return mem.watchlist.find((r) => r.movie_id === movieId && r.user_id === userId) || null;
  }
  return db.prepare('SELECT * FROM watchlist WHERE movie_id = ? AND user_id = ?').get(movieId, userId) || null;
}

export function wlAdd(movieId, title, poster, backdrop, rating, releaseDate, userId = 'local') {
  if (useMemory) {
    if (wlGetOne(movieId, userId)) return false;
    mem.watchlist.unshift({
      id: mem.nextId++, user_id: userId, movie_id: movieId, title: title || '',
      poster: poster || '', backdrop: backdrop || '', rating: rating || 0,
      release_date: releaseDate || '', status: 'watching', created_at: nowIso(),
      favorite: 0, watched: 0, user_rating: 0, notes: '', collection: '',
      genres: '', language: '', runtime: 0,
    });
    return true;
  }
  try {
    db.prepare(
      `INSERT INTO watchlist (user_id, movie_id, title, poster, backdrop, rating, release_date)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(userId, movieId, title || '', poster || '', backdrop || '', rating || 0, releaseDate || '');
    return true;
  } catch {
    return false;
  }
}

export function wlAddFull(
  movieId, title, poster, backdrop, rating, releaseDate,
  genres = '', language = '', runtime = 0, userId = 'local'
) {
  if (useMemory) {
    if (wlGetOne(movieId, userId)) return false;
    mem.watchlist.unshift({
      id: mem.nextId++, user_id: userId, movie_id: movieId, title: title || '',
      poster: poster || '', backdrop: backdrop || '', rating: rating || 0,
      release_date: releaseDate || '', status: 'watching', created_at: nowIso(),
      favorite: 0, watched: 0, user_rating: 0, notes: '', collection: '',
      genres: genres || '', language: language || '', runtime: runtime || 0,
    });
    return true;
  }
  try {
    db.prepare(
      `INSERT INTO watchlist
        (user_id, movie_id, title, poster, backdrop, rating, release_date, genres, language, runtime)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      userId, movieId, title || '', poster || '', backdrop || '',
      rating || 0, releaseDate || '', genres || '', language || '', runtime || 0
    );
    return true;
  } catch {
    return false;
  }
}

export function wlRemove(movieId, userId = 'local') {
  if (useMemory) {
    mem.watchlist = mem.watchlist.filter((r) => !(r.movie_id === movieId && r.user_id === userId));
    return;
  }
  db.prepare('DELETE FROM watchlist WHERE movie_id = ? AND user_id = ?').run(movieId, userId);
}

export function wlToggleFavorite(movieId, userId = 'local') {
  if (useMemory) {
    const row = wlGetOne(movieId, userId);
    if (!row) return null;
    row.favorite = row.favorite ? 0 : 1;
    return Boolean(row.favorite);
  }
  const row = db.prepare('SELECT favorite FROM watchlist WHERE movie_id = ? AND user_id = ?').get(movieId, userId);
  if (!row) return null;
  const next = row.favorite ? 0 : 1;
  db.prepare('UPDATE watchlist SET favorite = ? WHERE movie_id = ? AND user_id = ?').run(next, movieId, userId);
  return Boolean(next);
}

export function wlToggleWatched(movieId, userId = 'local') {
  if (useMemory) {
    const row = wlGetOne(movieId, userId);
    if (!row) return null;
    row.watched = row.watched ? 0 : 1;
    row.status = row.watched ? 'completed' : 'watching';
    return Boolean(row.watched);
  }
  const row = db.prepare('SELECT watched FROM watchlist WHERE movie_id = ? AND user_id = ?').get(movieId, userId);
  if (!row) return null;
  const next = row.watched ? 0 : 1;
  const status = next ? 'completed' : 'watching';
  db.prepare('UPDATE watchlist SET watched = ?, status = ? WHERE movie_id = ? AND user_id = ?').run(next, status, movieId, userId);
  return Boolean(next);
}

export function wlRate(movieId, userRating, userId = 'local') {
  const clamped = Math.round(Math.max(0, Math.min(10, Number(userRating) || 0)) * 10) / 10;
  if (useMemory) {
    const row = wlGetOne(movieId, userId);
    if (row) row.user_rating = clamped;
    return;
  }
  db.prepare('UPDATE watchlist SET user_rating = ? WHERE movie_id = ? AND user_id = ?').run(clamped, movieId, userId);
}

export function wlSetNotes(movieId, notes, userId = 'local') {
  const val = String(notes || '').slice(0, 1000);
  if (useMemory) {
    const row = wlGetOne(movieId, userId);
    if (row) row.notes = val;
    return;
  }
  db.prepare('UPDATE watchlist SET notes = ? WHERE movie_id = ? AND user_id = ?').run(val, movieId, userId);
}

export function wlSetCollection(movieId, collection, userId = 'local') {
  const val = String(collection || '').trim().slice(0, 100);
  if (useMemory) {
    const row = wlGetOne(movieId, userId);
    if (row) row.collection = val;
    return;
  }
  db.prepare('UPDATE watchlist SET collection = ? WHERE movie_id = ? AND user_id = ?').run(val, movieId, userId);
}

// ── Recent ───────────────────────────────────────────────────
export function recentAdd(movieId, title, poster, backdrop, rating, releaseDate, userId = 'local') {
  if (useMemory) {
    mem.recent = mem.recent.filter((r) => !(r.movie_id === movieId && r.user_id === userId));
    mem.recent.unshift({
      id: mem.nextId++, user_id: userId, movie_id: movieId, title: title || '',
      poster: poster || '', backdrop: backdrop || '', rating: rating || 0,
      release_date: releaseDate || '', viewed_at: nowIso(),
    });
    return;
  }
  db.prepare(
    `INSERT INTO recent (user_id, movie_id, title, poster, backdrop, rating, release_date, viewed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, movie_id) DO UPDATE SET viewed_at = datetime('now')`
  ).run(userId, movieId, title || '', poster || '', backdrop || '', rating || 0, releaseDate || '');
}

export function recentGet(limit = 20, userId = 'local') {
  if (useMemory) {
    return mem.recent.filter((r) => r.user_id === userId).slice(0, limit);
  }
  return db.prepare('SELECT * FROM recent WHERE user_id = ? ORDER BY viewed_at DESC LIMIT ?').all(userId, limit);
}

// ── User preferences ─────────────────────────────────────────
export function prefsSave(
  tasteSummary, favoriteGenres, favoriteActors, favoriteDirectors,
  preferredRuntime, preferredYears, mood, userId = 'local'
) {
  if (useMemory) {
    mem.prefs.set(userId, { tasteSummary, favoriteGenres, favoriteActors, favoriteDirectors, preferredRuntime, preferredYears, mood });
    return;
  }
  const toJson = (v) => (typeof v === 'string' ? v : JSON.stringify(v || []));
  const existing = db.prepare('SELECT id FROM user_preferences WHERE user_id = ? LIMIT 1').get(userId);
  if (existing) {
    db.prepare(
      `UPDATE user_preferences SET
        taste_summary=?, favorite_genres=?, favorite_actors=?,
        favorite_directors=?, preferred_runtime=?, preferred_years=?,
        mood=?, updated_at=datetime('now')
       WHERE id=?`
    ).run(
      tasteSummary || '', toJson(favoriteGenres), toJson(favoriteActors),
      toJson(favoriteDirectors), preferredRuntime || '', preferredYears || '', mood || '', existing.id
    );
  } else {
    db.prepare(
      `INSERT INTO user_preferences
        (user_id, taste_summary, favorite_genres, favorite_actors,
         favorite_directors, preferred_runtime, preferred_years, mood)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      userId, tasteSummary || '', toJson(favoriteGenres), toJson(favoriteActors),
      toJson(favoriteDirectors), preferredRuntime || '', preferredYears || '', mood || ''
    );
  }
}

// ── User Reviews ─────────────────────────────────────────────
export function reviewAdd(movieId, userId, displayName, rating, reviewText) {
  const clamped = Math.round(Math.max(0.5, Math.min(10, Number(rating) || 0)) * 10) / 10;
  const text = String(reviewText || '').trim().slice(0, 2000);
  const name = String(displayName || 'Anonymous').trim().slice(0, 60);
  if (useMemory) {
    const existing = mem.reviews.find((r) => r.movie_id === movieId && r.user_id === userId);
    if (existing) {
      existing.rating = clamped;
      existing.review_text = text;
      existing.display_name = name;
      existing.created_at = nowIso();
    } else {
      mem.reviews.unshift({ id: mem.nextId++, movie_id: movieId, user_id: userId, display_name: name, rating: clamped, review_text: text, created_at: nowIso() });
    }
    return;
  }
  const existing = db.prepare('SELECT id FROM user_reviews WHERE movie_id = ? AND user_id = ?').get(movieId, userId);
  if (existing) {
    db.prepare("UPDATE user_reviews SET rating=?, review_text=?, display_name=?, created_at=datetime('now') WHERE id=?").run(clamped, text, name, existing.id);
  } else {
    db.prepare('INSERT INTO user_reviews (movie_id, user_id, display_name, rating, review_text) VALUES (?,?,?,?,?)').run(movieId, userId, name, clamped, text);
  }
}

export function reviewGet(movieId) {
  if (useMemory) {
    return mem.reviews.filter((r) => r.movie_id === movieId);
  }
  return db.prepare('SELECT id, user_id, display_name, rating, review_text, created_at FROM user_reviews WHERE movie_id = ? ORDER BY created_at DESC').all(movieId);
}

export function reviewAvg(movieId) {
  if (useMemory) {
    const list = reviewGet(movieId);
    if (!list.length) return { count: 0, avg: 0 };
    const sum = list.reduce((a, b) => a + b.rating, 0);
    return { count: list.length, avg: Math.round((sum / list.length) * 10) / 10 };
  }
  const row = db.prepare('SELECT COUNT(*) as cnt, AVG(rating) as avg FROM user_reviews WHERE movie_id = ?').get(movieId);
  return { count: row?.cnt || 0, avg: row?.avg ? Math.round(row.avg * 10) / 10 : 0 };
}

export function reviewGetByUser(movieId, userId) {
  if (useMemory) {
    return mem.reviews.find((r) => r.movie_id === movieId && r.user_id === userId) || null;
  }
  return db.prepare('SELECT * FROM user_reviews WHERE movie_id = ? AND user_id = ?').get(movieId, userId) || null;
}

export function reviewsGetByUserAll(userId) {
  if (useMemory) {
    return mem.reviews.filter((r) => r.user_id === userId);
  }
  return db.prepare('SELECT movie_id, rating, review_text FROM user_reviews WHERE user_id = ? ORDER BY created_at DESC').all(userId);
}

// ── Ticket Bookings ──────────────────────────────────────────
export function bookingAdd(userId, movieId, movieTitle, poster, showDate, showTime, theater, seats, totalPrice) {
  if (useMemory) {
    const id = mem.nextId++;
    mem.bookings.unshift({
      id, user_id: userId, movie_id: movieId, movie_title: movieTitle, poster: poster || '',
      show_date: showDate, show_time: showTime, theater, seats, total_price: totalPrice,
      status: 'confirmed', booked_at: nowIso(),
    });
    return id;
  }
  const res = db.prepare(
    `INSERT INTO bookings (user_id, movie_id, movie_title, poster, show_date, show_time, theater, seats, total_price)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(userId, movieId, movieTitle, poster || '', showDate, showTime, theater, seats, totalPrice);
  return Number(res.lastInsertRowid);
}

export function bookingGetUser(userId = 'local') {
  if (useMemory) {
    return mem.bookings.filter((b) => b.user_id === userId);
  }
  return db.prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY booked_at DESC').all(userId);
}

export function bookingGetOne(bookingId, userId = 'local') {
  if (useMemory) {
    return mem.bookings.find((b) => b.id === bookingId && b.user_id === userId) || null;
  }
  return db.prepare('SELECT * FROM bookings WHERE id = ? AND user_id = ?').get(bookingId, userId) || null;
}

export function bookingCancel(bookingId, userId = 'local') {
  if (useMemory) {
    const b = bookingGetOne(bookingId, userId);
    if (b) b.status = 'cancelled';
    return;
  }
  db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ? AND user_id = ?").run(bookingId, userId);
}
