import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { firebaseApp } from './firebase';

let dbInstance = null;

function getDb() {
  if (dbInstance) return dbInstance;
  try {
    dbInstance = initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    dbInstance = getFirestore(firebaseApp);
  }
  return dbInstance;
}

const tsNow = () => Date.now();

function normalizeWlItem(raw, fallbackId) {
  if (!raw) return null;
  const movieId = Number(raw.movie_id ?? fallbackId);
  return {
    id: movieId,
    movie_id: movieId,
    title: raw.title || 'Untitled',
    poster: raw.poster || '',
    backdrop: raw.backdrop || '',
    rating: Number(raw.rating || 0),
    release_date: raw.release_date || '',
    genres: raw.genres || '',
    language: raw.language || '',
    runtime: Number(raw.runtime || 0),
    favorite: Boolean(raw.favorite),
    watched: Boolean(raw.watched),
    user_rating: raw.user_rating ?? null,
    notes: raw.notes || '',
    collection: raw.collection || '',
    added_at: raw.added_at || tsNow(),
  };
}

// ── Watchlist ────────────────────────────────────────────────
async function wlGetAll(uid) {
  const db = getDb();
  const q = query(collection(db, 'users', uid, 'watchlist'), orderBy('added_at', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => normalizeWlItem(d.data(), d.id)).filter(Boolean);
}

async function wlGetOne(uid, movieId) {
  const db = getDb();
  const snap = await getDoc(doc(db, 'users', uid, 'watchlist', String(movieId)));
  return snap.exists() ? normalizeWlItem(snap.data(), movieId) : null;
}

async function wlAdd(uid, d) {
  const db = getDb();
  const movieId = Number(d.movie_id);
  const ref = doc(db, 'users', uid, 'watchlist', String(movieId));
  const existing = await getDoc(ref);
  if (existing.exists()) {
    return { added: false, item: normalizeWlItem(existing.data(), movieId) };
  }
  const item = normalizeWlItem({
    movie_id: movieId,
    title: d.title || 'Untitled',
    poster: d.poster || '',
    backdrop: d.backdrop || '',
    rating: Number(d.rating || 0),
    release_date: d.release_date || '',
    genres: d.genres || '',
    language: d.language || '',
    runtime: Number(d.runtime || 0),
    favorite: false,
    watched: false,
    user_rating: null,
    notes: '',
    collection: '',
    added_at: tsNow(),
  });
  await setDoc(ref, item);
  return { added: true, item };
}

async function wlRemove(uid, movieId) {
  const db = getDb();
  await deleteDoc(doc(db, 'users', uid, 'watchlist', String(movieId)));
}

async function wlToggleFavorite(uid, d) {
  const db = getDb();
  const movieId = Number(d.movie_id);
  const ref = doc(db, 'users', uid, 'watchlist', String(movieId));
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    const item = normalizeWlItem({
      movie_id: movieId,
      title: d.title || 'Untitled',
      poster: d.poster || '',
      backdrop: d.backdrop || '',
      rating: Number(d.rating || 0),
      release_date: d.release_date || '',
      favorite: true,
      watched: false,
      added_at: tsNow(),
    });
    await setDoc(ref, item);
    return { favorite: true, item };
  }
  const nextFav = !Boolean(snap.data().favorite);
  await updateDoc(ref, { favorite: nextFav });
  return { favorite: nextFav, item: normalizeWlItem({ ...snap.data(), favorite: nextFav }, movieId) };
}

async function wlToggleWatched(uid, movieId) {
  const db = getDb();
  const ref = doc(db, 'users', uid, 'watchlist', String(movieId));
  const snap = await getDoc(ref);
  if (!snap.exists()) return { watched: false, item: null };
  const nextWatched = !Boolean(snap.data().watched);
  await updateDoc(ref, { watched: nextWatched });
  return { watched: nextWatched, item: normalizeWlItem({ ...snap.data(), watched: nextWatched }, movieId) };
}

async function wlPatch(uid, movieId, patch) {
  const db = getDb();
  const ref = doc(db, 'users', uid, 'watchlist', String(movieId));
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  await updateDoc(ref, patch);
  return normalizeWlItem({ ...snap.data(), ...patch }, movieId);
}

// ── Recently Viewed ──────────────────────────────────────────
async function recentGetAll(uid, maxCount = 20) {
  const db = getDb();
  const q = query(collection(db, 'users', uid, 'recent'), orderBy('viewed_at', 'desc'), limit(maxCount));
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const raw = d.data();
    const movieId = Number(raw.movie_id ?? d.id);
    return {
      id: movieId,
      movie_id: movieId,
      title: raw.title || 'Untitled',
      poster: raw.poster || '',
      backdrop: raw.backdrop || '',
      rating: Number(raw.rating || 0),
      release_date: raw.release_date || '',
      viewed_at: raw.viewed_at || tsNow(),
    };
  });
}

async function recentAdd(uid, d) {
  const db = getDb();
  const movieId = Number(d.movie_id);
  await setDoc(doc(db, 'users', uid, 'recent', String(movieId)), {
    movie_id: movieId,
    title: d.title || 'Untitled',
    poster: d.poster || '',
    backdrop: d.backdrop || '',
    rating: Number(d.rating || 0),
    release_date: d.release_date || '',
    viewed_at: tsNow(),
  });
}

// ── Bookings ─────────────────────────────────────────────────
async function bookingGetAll(uid) {
  const db = getDb();
  const q = query(collection(db, 'users', uid, 'bookings'), orderBy('booked_at', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function bookingAdd(uid, d) {
  const db = getDb();
  const bookingId = String(Date.now());
  const seats = Array.isArray(d.seats) ? d.seats.join(',') : String(d.seats);
  const booking = {
    id: bookingId,
    user_id: uid,
    movie_id: Number(d.movie_id),
    movie_title: d.movie_title,
    poster: d.poster || '',
    show_date: d.show_date,
    show_time: d.show_time,
    theater: d.theater,
    seats,
    total_price: Number(d.total_price),
    status: 'confirmed',
    booked_at: tsNow(),
  };
  await setDoc(doc(db, 'users', uid, 'bookings', bookingId), booking);
  return booking;
}

async function bookingCancel(uid, bookingId) {
  const db = getDb();
  await updateDoc(doc(db, 'users', uid, 'bookings', String(bookingId)), {
    status: 'cancelled',
  });
}

// ── Public Movie Reviews ─────────────────────────────────────
function computeReviewStats(reviews) {
  if (!reviews.length) return { avg_rating: 0, count: 0 };
  const sum = reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
  return { avg_rating: Math.round((sum / reviews.length) * 10) / 10, count: reviews.length };
}

async function reviewsForMovie(movieId, uid) {
  const db = getDb();
  const q = query(collection(db, 'reviews'), where('movie_id', '==', Number(movieId)));
  const snap = await getDocs(q);
  const reviews = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
  return {
    reviews,
    stats: computeReviewStats(reviews),
    my_review: reviews.find((r) => r.user_id === uid) || null,
  };
}

async function reviewSave(movieId, uid, d) {
  const db = getDb();
  const id = `${Number(movieId)}_${uid}`;
  await setDoc(doc(db, 'reviews', id), {
    movie_id: Number(movieId),
    user_id: uid,
    display_name: d.display_name || 'Anonymous',
    rating: Number(d.rating),
    review_text: d.review_text || '',
    created_at: tsNow(),
  });
  return reviewsForMovie(movieId, uid);
}

async function reviewsByUser(uid) {
  const db = getDb();
  const q = query(collection(db, 'reviews'), where('user_id', '==', uid));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
}

// ── Route Interceptor (returns `undefined` if route isn't Firestore-backed) ──
export async function handleFirestoreRequest(url, options, uid) {
  if (!uid || uid === 'local') return undefined;

  const method = (options?.method || 'GET').toUpperCase();
  const path = url.split('?')[0];
  let body = {};
  if (options?.body && typeof options.body === 'string') {
    try {
      body = JSON.parse(options.body);
    } catch {
      body = {};
    }
  }

  // Watchlist
  if (path === '/api/watchlist' && method === 'GET') {
    return { ok: true, results: await wlGetAll(uid) };
  }
  const wlStatusMatch = path.match(/^\/api\/watchlist\/status\/(\d+)$/);
  if (wlStatusMatch && method === 'GET') {
    return { ok: true, item: await wlGetOne(uid, wlStatusMatch[1]) };
  }
  if (path === '/api/watchlist/add' && method === 'POST') {
    if (!body.movie_id) return { ok: false, error: 'movie_id required' };
    const { added, item } = await wlAdd(uid, body);
    return { ok: true, added, item };
  }
  if (path === '/api/watchlist/remove' && method === 'POST') {
    if (!body.movie_id) return { ok: false, error: 'movie_id required' };
    await wlRemove(uid, body.movie_id);
    return { ok: true };
  }
  if (path === '/api/watchlist/favorite' && method === 'POST') {
    if (!body.movie_id) return { ok: false, error: 'movie_id required' };
    const { favorite, item } = await wlToggleFavorite(uid, body);
    return { ok: true, favorite, item };
  }
  if (path === '/api/watchlist/watched' && method === 'POST') {
    if (!body.movie_id) return { ok: false, error: 'movie_id required' };
    const { watched, item } = await wlToggleWatched(uid, body.movie_id);
    return { ok: true, watched, item };
  }
  if (path === '/api/watchlist/rate' && method === 'POST') {
    const item = await wlPatch(uid, body.movie_id, { user_rating: body.user_rating });
    return { ok: true, item };
  }
  if (path === '/api/watchlist/notes' && method === 'POST') {
    const item = await wlPatch(uid, body.movie_id, { notes: body.notes || '' });
    return { ok: true, item };
  }
  if (path === '/api/watchlist/collection' && method === 'POST') {
    const item = await wlPatch(uid, body.movie_id, { collection: body.collection || '' });
    return { ok: true, item };
  }

  // Recently Viewed
  if (path === '/api/recent' && method === 'GET') {
    return { ok: true, results: await recentGetAll(uid, 20) };
  }
  if (path === '/api/recent/add' && method === 'POST') {
    if (!body.movie_id) return { ok: false, error: 'movie_id required' };
    await recentAdd(uid, body);
    return { ok: true };
  }

  // Ticket Bookings
  if (path === '/api/bookings' && method === 'GET') {
    return { ok: true, bookings: await bookingGetAll(uid) };
  }
  if (path === '/api/bookings' && method === 'POST') {
    const booking = await bookingAdd(uid, body);
    return { ok: true, booking };
  }
  const cancelMatch = path.match(/^\/api\/bookings\/([^/]+)\/cancel$/);
  if (cancelMatch && method === 'POST') {
    await bookingCancel(uid, cancelMatch[1]);
    return { ok: true };
  }

  // User Reviews
  const reviewMatch = path.match(/^\/api\/movie\/(\d+)\/reviews$/);
  if (reviewMatch && method === 'GET') {
    return { ok: true, ...(await reviewsForMovie(reviewMatch[1], uid)) };
  }
  if (reviewMatch && method === 'POST') {
    return { ok: true, ...(await reviewSave(reviewMatch[1], uid, body)) };
  }
  if (path === '/api/user/reviews' && method === 'GET') {
    return { ok: true, reviews: await reviewsByUser(uid) };
  }

  return undefined;
}
