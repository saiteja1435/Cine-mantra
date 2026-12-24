const SERPER_BASE = 'https://google.serper.dev/search';
const TTL = 10 * 60 * 1000;
const cache = new Map();

export async function serperSearch(query, num = 6) {
  const key = (process.env.SERPER_API_KEY || '').trim();
  if (!key) return {};

  const cacheKey = `${query}:${num}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.ts < TTL) return hit.data;

  try {
    const res = await fetch(SERPER_BASE, {
      method: 'POST',
      headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: query, num }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return {};
    const data = await res.json();
    cache.set(cacheKey, { ts: Date.now(), data });
    return data;
  } catch {
    return {};
  }
}

function mapItem(item) {
  const img =
    item.imageUrl ||
    item.thumbnailUrl ||
    (item.image && typeof item.image === 'object' ? item.image.imageUrl : null);
  return {
    title: item.title || '',
    link: item.link || '',
    source: item.source || item.displayLink || '',
    date: item.date || '',
    snippet: item.snippet || '',
    image: img || null,
  };
}

export async function getMovieLatestNews(movieName) {
  const [reviews, news, articles] = await Promise.all([
    serperSearch(`${movieName} movie review`, 6),
    serperSearch(`${movieName} latest movie news`, 6),
    serperSearch(`${movieName} movie articles features`, 6),
  ]);
  const all = [
    ...(reviews.organic || []).map(mapItem),
    ...(news.news || []).map(mapItem),
    ...(articles.organic || []).map(mapItem),
  ];
  const seen = new Set();
  return all
    .filter((i) => i.link && !seen.has(i.link) && seen.add(i.link))
    .slice(0, 10);
}
