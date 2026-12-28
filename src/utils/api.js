let currentUid = 'local';

export function setApiUid(uid) {
  currentUid = uid || 'local';
}

export function getApiUid() {
  return currentUid;
}

const FIRESTORE_PREFIXES = [
  '/api/watchlist',
  '/api/recent',
  '/api/bookings',
  '/api/user/reviews',
];

function isFirestoreCandidate(url) {
  const path = String(url || '').split('?')[0];
  if (
    path === '/api/watchlist/summary' ||
    path === '/api/watchlist/recommendations'
  ) {
    return false;
  }
  if (FIRESTORE_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
    return true;
  }
  return /^\/api\/movie\/\d+\/reviews$/.test(path);
}

export async function fetchJSON(url, options = {}) {
  // Route signed-in users' persistent data straight to Firebase Firestore
  if (currentUid && currentUid !== 'local' && isFirestoreCandidate(url)) {
    try {
      const { handleFirestoreRequest } = await import('./firestore');
      const fsResult = await handleFirestoreRequest(url, options, currentUid);
      if (fsResult !== undefined) return fsResult;
    } catch (err) {
      console.warn('[Firestore] Falling back to API:', err?.message || err);
    }
  }

  const headers = {
    'X-User-ID': currentUid,
    ...(options.headers || {}),
  };
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

export async function postJSON(url, body) {
  return fetchJSON(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function withLang(path, lang) {
  return `${path}${path.includes('?') ? '&' : '?'}lang=${encodeURIComponent(lang)}`;
}
