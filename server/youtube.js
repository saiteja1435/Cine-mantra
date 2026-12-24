const YT_BASE = 'https://www.googleapis.com/youtube/v3';
const TTL = 10 * 60 * 1000;
const cache = new Map();

function parseDuration(iso) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || '');
  if (!m) return '';
  const h = Number(m[1] || 0);
  const mn = Number(m[2] || 0);
  const s = Number(m[3] || 0);
  return h
    ? `${h}:${String(mn).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${mn}:${String(s).padStart(2, '0')}`;
}

export async function ytSearch(query, maxResults = 5) {
  const key = (process.env.YOUTUBE_API_KEY || '').trim();
  if (!key) return [];

  const cacheKey = `${query}:${maxResults}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.ts < TTL) return hit.data;

  try {
    const url = new URL(`${YT_BASE}/search`);
    url.searchParams.set('key', key);
    url.searchParams.set('q', query);
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('type', 'video');
    url.searchParams.set('maxResults', String(maxResults));
    url.searchParams.set('videoEmbeddable', 'true');

    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return [];
    const body = await res.json();
    const items = body.items || [];
    if (!items.length) return [];

    const ids = items.map((i) => i.id?.videoId).filter(Boolean).join(',');
    const durations = {};
    if (ids) {
      const durUrl = new URL(`${YT_BASE}/videos`);
      durUrl.searchParams.set('key', key);
      durUrl.searchParams.set('id', ids);
      durUrl.searchParams.set('part', 'contentDetails');
      const durRes = await fetch(durUrl, { signal: AbortSignal.timeout(10000) }).catch(() => null);
      if (durRes?.ok) {
        const durBody = await durRes.json();
        for (const v of durBody.items || []) {
          durations[v.id] = parseDuration(v.contentDetails?.duration);
        }
      }
    }

    const results = items.map((item) => {
      const vidId = item.id?.videoId;
      const s = item.snippet || {};
      return {
        videoId: vidId,
        title: s.title || '',
        thumbnail: s.thumbnails?.medium?.url || '',
        channel: s.channelTitle || '',
        publishedAt: (s.publishedAt || '').slice(0, 10),
        duration: durations[vidId] || '',
      };
    });
    cache.set(cacheKey, { ts: Date.now(), data: results });
    return results;
  } catch {
    return [];
  }
}

async function firstResult(queries) {
  for (const q of queries) {
    const r = await ytSearch(q);
    if (r.length) return r;
  }
  return [];
}

export const searchOfficialTrailer = (name) =>
  firstResult([`${name} official trailer`, `${name} trailer`, `${name} official teaser`]);
export const searchOfficialTeaser = (name) =>
  firstResult([`${name} Official Teaser`, `${name} Teaser`]);
export const searchBehindTheScenes = (name) =>
  firstResult([`${name} Behind The Scenes`, `${name} Making Of`]);
export const searchCastInterviews = (name) =>
  firstResult([`${name} Cast Interview`, `${name} Press Meet`]);
export const searchFeaturettes = (name) =>
  firstResult([`${name} Featurette`, `${name} Exclusive Clip`]);
export const searchDeletedScenes = (name) =>
  firstResult([`${name} Deleted Scenes`, `${name} Extended Scene`]);
export const searchMovieSongs = (name) =>
  firstResult([`${name} songs official`, `${name} jukebox`, `${name} lyrical video`]);
