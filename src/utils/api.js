let currentUid = 'local';

export function setApiUid(uid) {
  currentUid = uid || 'local';
}

export function getApiUid() {
  return currentUid;
}

export async function fetchJSON(url, options = {}) {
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
