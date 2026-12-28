import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  initDb,
  wlGetAll,
  wlGetOne,
  wlAdd,
  wlAddFull,
  wlRemove,
  wlToggleFavorite,
  wlToggleWatched,
  wlRate,
  wlSetNotes,
  wlSetCollection,
  recentAdd,
  recentGet,
  prefsSave,
  reviewAdd,
  reviewGet,
  reviewAvg,
  reviewGetByUser,
  reviewsGetByUserAll,
} from './db.js';

import {
  tmdbFetch,
  clearCache,
  getTrendingMovies,
  getPopularMovies,
  getTopRatedMovies,
  getUpcomingMovies,
  getNowPlayingMovies,
  searchMovies,
  searchMulti,
  getTrendingNow,
  getLangPopular,
  getLangTopRated,
  getLangUpcoming,
  getLangNowPlaying,
  getLangWebSeries,
  getLangClassics,
  getLangByGenre,
  getTeluguOTT,
  getTeluguWsTopRated,
  getTeluguWsNew,
  getTeluguWsByGenre,
  getLangWsTopRated,
  getLangWsNew,
  getLangWsByGenre,
  getLangOTT,
  getOTTTrending,
  getLangCalendar,
  getMovieDetails,
  getMovieCore,
  getMovieVideos,
  getWatchProviders,
  getTVCore,
  getTVVideos,
  getTVWatchProviders,
  getPersonDetails,
  getPersonCombinedCredits,
  searchPerson,
  getRecommendationsGrouped,
  smartSearch,
  enrichProfile,
} from './tmdb.js';

import {
  searchOfficialTrailer,
  searchOfficialTeaser,
  searchBehindTheScenes,
  searchCastInterviews,
  searchFeaturettes,
  searchDeletedScenes,
  searchMovieSongs,
  ytSearch,
} from './youtube.js';

import { getMovieLatestNews } from './serper.js';
import {
  aiChatResponse,
  aiReviewSummary,
  aiRecommendForMovie,
  aiCompareMovies,
  aiAnalyzeTaste,
} from './gemini.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 5001);

initDb();

const app = express();
app.use(express.json({ limit: '2mb' }));

const VALID_LANGS = new Set(['te', 'hi', 'ta', 'ml', 'kn', 'en', 'bn', 'mr']);
const getLang = (req) => {
  const l = String(req.query.lang || 'te').trim().toLowerCase();
  return VALID_LANGS.has(l) ? l : 'te';
};
const getUid = (req) => String(req.headers['x-user-id'] || 'local').trim().slice(0, 128) || 'local';

const runList = (fn) => async (_req, res) => {
  try {
    const results = await fn(_req);
    res.json({ ok: true, results });
  } catch (e) {
    res.status(503).json({ ok: false, error: e.message });
  }
};

// ── Health / Cache ───────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  const key = (process.env.TMDB_API_KEY || '').trim();
  res.json({ status: 'ok', runtime: 'node-express', tmdb_key_set: Boolean(key), tmdb_key_len: key.length });
});

app.get('/api/cache/clear', (_req, res) => {
  clearCache();
  res.json({ ok: true });
});

// ── TMDB Image Proxy (cached + retry + local placeholder fallback) ──
const IMG_CACHE = new Map();
const IMG_CACHE_MAX = 350;
const IMG_CACHE_TTL = 24 * 60 * 60 * 1000;
const PLACEHOLDER_PATH = path.join(ROOT, 'public', 'static', 'images', 'placeholder.svg');
const PLACEHOLDER_SVG = fs.existsSync(PLACEHOLDER_PATH)
  ? fs.readFileSync(PLACEHOLDER_PATH)
  : Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 240"><rect width="160" height="240" fill="#1A2235"/></svg>');

function sendPlaceholder(res) {
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.status(200).send(PLACEHOLDER_SVG);
}

app.get('/api/tmdb-img/*', async (req, res) => {
  const imgPath = String(req.params[0] || '');
  if (!imgPath || imgPath.includes('..') || imgPath.endsWith('/null') || imgPath.endsWith('/undefined')) {
    return sendPlaceholder(res);
  }

  const hit = IMG_CACHE.get(imgPath);
  if (hit && Date.now() - hit.ts < IMG_CACHE_TTL) {
    res.setHeader('Content-Type', hit.contentType);
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400, immutable');
    return res.send(hit.buf);
  }

  const url = `https://image.tmdb.org/t/p/${imgPath}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(6500) });
      if (r.ok) {
        const contentType = r.headers.get('content-type') || 'image/jpeg';
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > 0) {
          if (IMG_CACHE.size >= IMG_CACHE_MAX) {
            const oldestKey = IMG_CACHE.keys().next().value;
            IMG_CACHE.delete(oldestKey);
          }
          IMG_CACHE.set(imgPath, { buf, contentType, ts: Date.now() });
          res.setHeader('Content-Type', contentType);
          res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400, immutable');
          return res.send(buf);
        }
      }
      if (r.status === 404) break;
    } catch {
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  return sendPlaceholder(res);
});

// ── General & Language Lists ─────────────────────────────────
app.get('/api/trending', runList(() => getTrendingMovies()));
app.get('/api/popular', runList(() => getPopularMovies()));
app.get('/api/top-rated', runList(() => getTopRatedMovies()));
app.get('/api/upcoming', runList(() => getUpcomingMovies()));
app.get('/api/now-playing', runList(() => getNowPlayingMovies()));

app.get('/api/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ ok: false, error: 'Missing query parameter: q' });
  try {
    const results = await searchMulti(q);
    res.json({ ok: true, results });
  } catch (e) {
    res.status(503).json({ ok: false, error: e.message });
  }
});

app.get('/api/smart-search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ ok: false, error: 'Missing q' });
  try {
    const data = await smartSearch(q);
    res.json({ ok: true, ...data });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get('/api/movies/trending', runList((req) => getTrendingNow(getLang(req))));
app.get('/api/movies/popular', runList((req) => getLangPopular(getLang(req))));
app.get('/api/movies/top-rated', runList((req) => getLangTopRated(getLang(req))));
app.get('/api/movies/upcoming', runList((req) => getLangUpcoming(getLang(req))));
app.get('/api/movies/now-playing', runList((req) => getLangNowPlaying(getLang(req))));
app.get('/api/movies/web-series', runList((req) => getLangWebSeries(getLang(req))));
app.get('/api/movies/web-series/top-rated', runList((req) => getLangWsTopRated(getLang(req))));
app.get('/api/movies/web-series/new', runList((req) => getLangWsNew(getLang(req))));
app.get('/api/movies/web-series/ott', runList((req) => getLangOTT(getLang(req))));
app.get('/api/movies/web-series/genre/:genreId', runList((req) => getLangWsByGenre(getLang(req), Number(req.params.genreId))));
app.get('/api/movies/classics', runList((req) => getLangClassics(getLang(req))));
app.get('/api/movies/genre/:genreId', runList((req) => getLangByGenre(getLang(req), Number(req.params.genreId))));

// ── Telugu Routes ────────────────────────────────────────────
app.get('/api/telugu/trending', runList(() => getTrendingNow('te')));
app.get('/api/telugu/popular', runList(() => getLangPopular('te')));
app.get('/api/telugu/top-rated', runList(() => getLangTopRated('te')));
app.get('/api/telugu/upcoming', runList(() => getLangUpcoming('te')));
app.get('/api/telugu/now-playing', runList(() => getLangNowPlaying('te')));
app.get('/api/telugu/web-series', runList(() => getLangWebSeries('te')));
app.get('/api/telugu/web-series/top-rated', runList(() => getTeluguWsTopRated()));
app.get('/api/telugu/web-series/new', runList(() => getTeluguWsNew()));
app.get('/api/telugu/web-series/drama', runList(() => getTeluguWsByGenre(18)));
app.get('/api/telugu/web-series/comedy', runList(() => getTeluguWsByGenre(35)));
app.get('/api/telugu/web-series/crime', runList(() => getTeluguWsByGenre(80)));
app.get('/api/telugu/web-series/thriller', runList(() => getTeluguWsByGenre(53)));
app.get('/api/telugu/web-series/romance', runList(() => getTeluguWsByGenre(10749)));
app.get('/api/telugu/web-series/action', runList(() => getTeluguWsByGenre(28)));
app.get('/api/telugu/ott', runList(() => getTeluguOTT()));
app.get('/api/telugu/classics', runList(() => getLangClassics('te')));
app.get('/api/telugu/action', runList(() => getLangByGenre('te', 28)));
app.get('/api/telugu/comedy', runList(() => getLangByGenre('te', 35)));
app.get('/api/telugu/romance', runList(() => getLangByGenre('te', 10749)));
app.get('/api/telugu/thriller', runList(() => getLangByGenre('te', 53)));
app.get('/api/telugu/crime', runList(() => getLangByGenre('te', 80)));
app.get('/api/telugu/family', runList(() => getLangByGenre('te', 10751)));
app.get('/api/telugu/horror', runList(() => getLangByGenre('te', 27)));
app.get('/api/telugu/historical', runList(() => getLangByGenre('te', 36)));
app.get('/api/telugu/mythological', runList(() => getLangByGenre('te', 18)));
app.get('/api/ott/trending', runList((req) => getOTTTrending(getLang(req))));

app.get('/api/telugu/calendar', async (req, res) => {
  const now = new Date();
  const year = Number(req.query.year || now.getFullYear());
  const month = Number(req.query.month || now.getMonth() + 1);
  const lang = getLang(req);
  try {
    const results = await getLangCalendar(lang, year, month);
    res.json({ ok: true, results, year, month, lang });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ── OTT Batch Providers for Cards ────────────────────────────
const PROVIDER_META = {
  8: { name: 'Netflix', color: '#E50914' },
  119: { name: 'Prime Video', color: '#00A8E1' },
  122: { name: 'Hotstar', color: '#1F80E0' },
  237: { name: 'SonyLIV', color: '#FF4500' },
  220: { name: 'Zee5', color: '#8B2FC9' },
  532: { name: 'Aha', color: '#FF6B00' },
  11: { name: 'MUBI', color: '#111111' },
  531: { name: 'Paramount+', color: '#0064FF' },
};

app.post('/api/movies/ott-providers', async (req, res) => {
  const ids = (req.body?.ids || []).map(Number).filter(Boolean).slice(0, 40);
  if (!ids.length) return res.json({ ok: true, providers: {} });

  const entries = await Promise.all(
    ids.map(async (id) => {
      try {
        const raw = await getWatchProviders(id);
        const flat = raw?.results?.IN?.flatrate || [];
        if (!flat.length) return [String(id), null];
        const p = flat[0];
        const meta = PROVIDER_META[p.provider_id] || {};
        return [
          String(id),
          {
            id: p.provider_id,
            name: meta.name || p.provider_name || '',
            logo: p.logo_path ? `/api/tmdb-img/w92${p.logo_path}` : null,
            color: meta.color || '#334155',
          },
        ];
      } catch {
        return [String(id), null];
      }
    })
  );
  const providers = {};
  for (const [k, v] of entries) {
    if (v) providers[k] = v;
  }
  res.json({ ok: true, providers });
});

// ── Movie & TV Detail + Direct OTT Deep-Link Resolver ────────
const OTT_DIRECT_CACHE = new Map();
const OTT_DIRECT_TTL = 24 * 60 * 60 * 1000;

const OTT_PLATFORM_RULES = [
  {
    match: (p) => [8, 1796].includes(p.id) || /netflix/i.test(p.name),
    site: 'site:netflix.com/title OR site:netflix.com/in/title',
    validUrl: /netflix\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?title\/\d+/i,
    searchUrl: (q) => `https://www.netflix.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => [119, 9, 10, 2100].includes(p.id) || /prime video|amazon video|amazon/i.test(p.name),
    site: 'site:primevideo.com/detail',
    validUrl: /primevideo\.com\/(?:region\/[a-z]+\/)?detail\/[A-Z0-9]+/i,
    searchUrl: (q) => `https://www.primevideo.com/search/ref=atv_sr_sug_4?phrase=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => [122, 337, 2336].includes(p.id) || /hotstar|jiohotstar|disney\+/i.test(p.name),
    site: 'site:hotstar.com/in/movies OR site:hotstar.com/in/shows',
    validUrl: /hotstar\.com\/[a-z]{2}\/(?:movies|shows)\//i,
    searchUrl: (q) => `https://www.hotstar.com/in/explore?search_query=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => [532, 1860].includes(p.id) || /\baha\b/i.test(p.name),
    site: 'site:aha.video/movie OR site:aha.video/webseries',
    validUrl: /aha\.video\/(?:movie|webseries|play)\//i,
    searchUrl: (q) => `https://www.aha.video/search?q=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => [232].includes(p.id) || /zee\s*5/i.test(p.name),
    site: 'site:zee5.com/movies/details OR site:zee5.com/web-series/details',
    validUrl: /zee5\.com\/(?:[a-z]{2}\/)?(?:movies|web-series)\/details\//i,
    searchUrl: (q) => `https://www.zee5.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => [237].includes(p.id) || /sonyliv|sony\s*liv/i.test(p.name),
    site: 'site:sonyliv.com/movies OR site:sonyliv.com/shows',
    validUrl: /sonyliv\.com\/(?:movies|shows)\//i,
    searchUrl: (q) => `https://www.sonyliv.com/search?searchTerm=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => [220].includes(p.id) || /jiocinema|jio\s*cinema/i.test(p.name),
    site: 'site:jiocinema.com/movies OR site:jiocinema.com/tv-shows',
    validUrl: /jiocinema\.com\/(?:movies|tv-shows)\//i,
    searchUrl: (q) => `https://www.jiocinema.com/search/${encodeURIComponent(q)}`,
  },
  {
    match: (p) => [309].includes(p.id) || /sun\s*nxt/i.test(p.name),
    site: 'site:sunnxt.com',
    validUrl: /sunnxt\.com\/.+(?:movie|series|detail)/i,
    searchUrl: (q) => `https://www.sunnxt.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => [2, 350].includes(p.id) || /apple\s*tv/i.test(p.name),
    site: 'site:tv.apple.com',
    validUrl: /tv\.apple\.com\/(?:[a-z]{2}\/)?(?:movie|show)\//i,
    searchUrl: (q) => `https://tv.apple.com/in/search?term=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => [3].includes(p.id) || /google play/i.test(p.name),
    site: 'site:play.google.com/store/movies/details',
    validUrl: /play\.google\.com\/store\/(?:movies|tv)\/details/i,
    searchUrl: (q) => `https://play.google.com/store/search?q=${encodeURIComponent(q)}&c=movies`,
  },
  {
    match: (p) => [192, 188].includes(p.id) || /youtube/i.test(p.name),
    site: 'site:youtube.com/watch',
    validUrl: /youtube\.com\/watch\?v=/i,
    searchUrl: (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q + ' full movie')}`,
  },
  {
    match: (p) => [515].includes(p.id) || /mx\s*player/i.test(p.name),
    site: 'site:mxplayer.in/movie OR site:mxplayer.in/show',
    validUrl: /mxplayer\.in\/(?:movie|show)\//i,
    searchUrl: (q) => `https://www.mxplayer.in/search?q=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => [11].includes(p.id) || /\bmubi\b/i.test(p.name),
    site: 'site:mubi.com/en/films',
    validUrl: /mubi\.com\/(?:[a-z]{2}\/)?films\//i,
    searchUrl: (q) => `https://mubi.com/en/search/films?query=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => [561].includes(p.id) || /lionsgate/i.test(p.name),
    site: 'site:lionsgateplay.com',
    validUrl: /lionsgateplay\.com\/.+\/(?:movie|show|series)\//i,
    searchUrl: (q) => `https://lionsgateplay.com/en/search?q=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => /etv\s*win/i.test(p.name),
    site: 'site:etvwin.com/movies OR site:etvwin.com/shows',
    validUrl: /etvwin\.com\/(?:movies|shows|original-shows)\//i,
    searchUrl: (q) => `https://www.etvwin.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => /manorama\s*max/i.test(p.name),
    site: 'site:manoramamax.com/movies OR site:manoramamax.com/shows',
    validUrl: /manoramamax\.com\/(?:movies|shows)\//i,
    searchUrl: (q) => `https://www.manoramamax.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => /hoichoi/i.test(p.name),
    site: 'site:hoichoi.tv/movies OR site:hoichoi.tv/shows',
    validUrl: /hoichoi\.tv\/(?:movies|shows)\//i,
    searchUrl: (q) => `https://www.hoichoi.tv/search?q=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => /crunchyroll/i.test(p.name),
    site: 'site:crunchyroll.com/series',
    validUrl: /crunchyroll\.com\/(?:series|watch)\//i,
    searchUrl: (q) => `https://www.crunchyroll.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => /hulu/i.test(p.name),
    site: 'site:hulu.com/movie OR site:hulu.com/series',
    validUrl: /hulu\.com\/(?:movie|series)\//i,
    searchUrl: (q) => `https://www.hulu.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    match: (p) => /\bmax\b|hbo/i.test(p.name),
    site: 'site:max.com/movies OR site:max.com/shows',
    validUrl: /max\.com\/(?:movies|shows)\//i,
    searchUrl: (q) => `https://play.max.com/search?q=${encodeURIComponent(q)}`,
  },
];

async function resolveDirectOttUrl(provider, title, fallbackLink, isTV = false) {
  const cleanTitle = String(title || '').trim();
  const norm = { id: provider.provider_id, name: provider.provider_name || '' };
  const rule = OTT_PLATFORM_RULES.find((r) => r.match(norm));

  if (!rule || !cleanTitle) {
    // Unknown platform: fall back cleanly to Google "watch on" link or TMDB link
    return {
      url: fallbackLink || `https://www.google.com/search?q=${encodeURIComponent(`${cleanTitle} watch on ${norm.name}`)}`,
      is_direct: false,
    };
  }

  const cacheKey = `${norm.id}:${cleanTitle.toLowerCase()}:${isTV ? 'tv' : 'm'}`;
  const hit = OTT_DIRECT_CACHE.get(cacheKey);
  if (hit && Date.now() - hit.ts < OTT_DIRECT_TTL) {
    return hit.val;
  }

  // Try exact title page lookup via Serper (opens movie directly on OTT platform!)
  try {
    const q = `"${cleanTitle}" ${isTV ? 'series' : 'movie'} ${rule.site}`;
    const data = await serperSearch(q, 5);
    const organic = data?.organic || [];
    const exactMatch = organic.find((item) => item?.link && rule.validUrl.test(item.link));
    if (exactMatch?.link) {
      const val = { url: exactMatch.link, is_direct: true };
      OTT_DIRECT_CACHE.set(cacheKey, { ts: Date.now(), val });
      return val;
    }
  } catch {
    // Fall through cleanly to direct platform search URL
  }

  const val = { url: rule.searchUrl(cleanTitle), is_direct: false };
  OTT_DIRECT_CACHE.set(cacheKey, { ts: Date.now(), val });
  return val;
}

async function buildOttProviders(list, title, fallbackLink, isTV = false) {
  const items = Array.isArray(list) ? list : [];
  return Promise.all(
    items.map(async (p, idx) => {
      // Resolve top 6 via Serper exact lookup; rest get instant platform search URL
      const resolved =
        idx < 6
          ? await resolveDirectOttUrl(p, title, fallbackLink, isTV)
          : (() => {
              const rule = OTT_PLATFORM_RULES.find((r) =>
                r.match({ id: p.provider_id, name: p.provider_name || '' })
              );
              return {
                url: rule ? rule.searchUrl(title || '') : fallbackLink,
                is_direct: false,
              };
            })();
      return {
        id: p.provider_id,
        name: p.provider_name || '',
        logo: p.logo_path ? `/api/tmdb-img/w92${p.logo_path}` : null,
        url: resolved.url,
        fallback_url: fallbackLink,
        is_direct: resolved.is_direct,
      };
    })
  );
}

function extractRegion(providersData) {
  const results = providersData?.results || {};
  let region = null;
  let country = null;
  if (results.IN) {
    region = results.IN;
    country = 'IN';
  } else if (results.US) {
    region = results.US;
    country = 'US';
  } else {
    for (const [code, data] of Object.entries(results)) {
      if (data?.flatrate?.length || data?.rent?.length || data?.buy?.length) {
        region = data;
        country = code;
        break;
      }
    }
  }
  return { region, country };
}

app.get('/api/movie/:movieId', async (req, res) => {
  try {
    const core = await getMovieCore(Number(req.params.movieId));
    if (!core.details) return res.status(404).json({ ok: false, error: 'Movie not found' });
    const details = { ...core.details };
    delete details.budget;
    delete details.revenue;
    res.json({ ok: true, ...core, details });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get('/api/movie/:movieId/streaming', async (req, res) => {
  const movieId = Number(req.params.movieId);
  const [raw, details] = await Promise.all([
    getWatchProviders(movieId),
    getMovieDetails(movieId).catch(() => null),
  ]);
  const title = details?.title || details?.original_title || '';
  const { region, country } = extractRegion(raw);
  const link = region?.link || `https://www.justwatch.com/in/search?q=${encodeURIComponent(title || 'movie')}`;
  const [stream, rent, buy] = await Promise.all([
    buildOttProviders(region?.flatrate, title, link, false),
    buildOttProviders(region?.rent, title, link, false),
    buildOttProviders(region?.buy, title, link, false),
  ]);
  res.json({ ok: true, stream, rent, buy, country, link, youtube_provider: null });
});

app.get('/api/movie/:movieId/videos', async (req, res) => {
  const movieId = Number(req.params.movieId);
  try {
    const data = await getMovieVideos(movieId);
    const ytAll = (data.results || []).filter((v) => v.site === 'YouTube');
    const trailers = ytAll.filter((v) => v.type === 'Trailer' || v.type === 'Official Trailer');
    const teasers = ytAll.filter((v) => v.type === 'Teaser');
    let best =
      trailers.find((v) => v.name?.toLowerCase().includes('official')) ||
      trailers[0] ||
      teasers[0] ||
      null;

    if (!best) {
      const det = await getMovieDetails(movieId);
      if (det?.title) {
        const ytRes = await searchOfficialTrailer(det.title);
        if (ytRes.length) {
          best = {
            key: ytRes[0].videoId,
            name: ytRes[0].title || 'Official Trailer',
            type: 'Trailer',
            site: 'YouTube',
          };
        }
      }
    }
    res.json({
      ok: true,
      videos: [...trailers, ...teasers],
      trailer: best ? { key: best.key, name: best.name || 'Main Trailer', type: best.type, site: 'YouTube' } : null,
    });
  } catch (e) {
    res.json({ ok: false, videos: [], trailer: null, error: e.message });
  }
});

app.get('/api/movie/:movieId/recommendations', async (req, res) => {
  try {
    const data = await getRecommendationsGrouped(Number(req.params.movieId));
    res.json({ ok: true, ...data });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get('/api/tv/:tvId', async (req, res) => {
  try {
    const core = await getTVCore(Number(req.params.tvId));
    if (!core.details) return res.status(404).json({ ok: false, error: 'TV show not found' });
    res.json({ ok: true, ...core });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get('/api/tv/:tvId/streaming', async (req, res) => {
  const tvId = Number(req.params.tvId);
  const [raw, tvCore, videos] = await Promise.all([
    getTVWatchProviders(tvId),
    getTVCore(tvId).catch(() => null),
    getTVVideos(tvId),
  ]);
  const title = tvCore?.details?.name || tvCore?.details?.title || '';
  const { region, country } = extractRegion(raw);
  const link = region?.link || `https://www.justwatch.com/in/search?q=${encodeURIComponent(title || 'series')}`;
  const [stream, rent, buy] = await Promise.all([
    buildOttProviders(region?.flatrate, title, link, true),
    buildOttProviders(region?.rent, title, link, true),
    buildOttProviders(region?.buy, title, link, true),
  ]);

  let youtube_provider = null;
  const ytAll = (videos?.results || []).filter((v) => v.site === 'YouTube');
  const best =
    ytAll.find((v) => v.type === 'Trailer' && v.name?.toLowerCase().includes('official')) ||
    ytAll.find((v) => v.type === 'Trailer') ||
    ytAll.find((v) => v.type === 'Teaser');
  if (best) {
    youtube_provider = {
      id: 'youtube',
      name: 'YouTube',
      logo: null,
      url: `https://www.youtube.com/watch?v=${best.key}`,
      key: best.key,
      title: best.name || 'Watch on YouTube',
    };
  }
  res.json({ ok: true, stream, rent, buy, country, link, youtube_provider });
});

// ── YouTube ──────────────────────────────────────────────────
app.get('/api/youtube/trailer', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ ok: false, error: 'Missing q' });
  const results = await searchOfficialTrailer(q);
  res.json({ ok: true, results, video: results[0] || null });
});
app.get('/api/youtube/teaser', runList((req) => searchOfficialTeaser(String(req.query.q || ''))));
app.get('/api/youtube/behind', runList((req) => searchBehindTheScenes(String(req.query.q || ''))));
app.get('/api/youtube/interviews', runList((req) => searchCastInterviews(String(req.query.q || ''))));
app.get('/api/youtube/featurettes', runList((req) => searchFeaturettes(String(req.query.q || ''))));
app.get('/api/youtube/deleted', runList((req) => searchDeletedScenes(String(req.query.q || ''))));
app.get('/api/youtube/songs', runList((req) => searchMovieSongs(String(req.query.q || ''))));

// ── News / AI ────────────────────────────────────────────────
app.get('/api/latestnews/:movieName', async (req, res) => {
  const results = await getMovieLatestNews(req.params.movieName);
  res.json({ ok: true, results });
});

app.get('/api/aireview/:movieName', async (req, res) => {
  const data = await aiReviewSummary(req.params.movieName, {
    releaseDate: req.query.release_date,
    status: req.query.status,
    tmdbRating: Number(req.query.tmdb_rating || 0),
  });
  if (!data) return res.json({ ok: false, result: null });
  if (data.unreleased) return res.json({ ok: false, result: null, unreleased: true });
  res.json({ ok: true, result: data });
});

app.post('/api/ai/chat', async (req, res) => {
  const message = String(req.body?.message || '').trim();
  if (!message) return res.status(400).json({ ok: false, error: 'message required' });
  try {
    const result = await aiChatResponse(
      message,
      req.body?.history || [],
      req.body?.lang || null
    );
    res.json({ ok: true, ...result });
  } catch (e) {
    console.error('[AIChat Route Error]', e);
    res.json({
      ok: true,
      reply: "I'm CineMantra AI! Try asking: 'best telugu movies' or 'suggest me best action movies in Hollywood'. 🎬",
      movies: [],
    });
  }
});

app.post('/api/ai/recommend', async (req, res) => {
  const movieId = Number(req.body?.movie_id);
  if (!movieId) return res.status(400).json({ ok: false, error: 'movie_id required' });
  const core = await getMovieCore(movieId);
  if (!core.details) return res.json({ ok: false, result: null });
  const lang = core.details.original_language || 'te';
  const genreIds = (core.details.genres || []).map((g) => g.id).filter(Boolean);
  // Build strictly same-language + same-genre candidate pool for AI recs
  const sameLangPool = genreIds.length
    ? await getLangByGenre(lang, genreIds[0]).catch(() => [])
    : await getLangPopular(lang).catch(() => []);
  const combined = [...(core.similar || []), ...sameLangPool].filter(
    (m, i, a) =>
      m?.id &&
      m.id !== movieId &&
      m.original_language === lang &&
      m.poster_path &&
      a.findIndex((x) => x.id === m.id) === i
  );
  const result = await aiRecommendForMovie(core.details, combined);
  res.json({ ok: Boolean(result), result: result || null });
});

app.post('/api/movie/compare', async (req, res) => {
  const id1 = Number(req.body?.movie_id_1);
  const id2 = Number(req.body?.movie_id_2);
  if (!id1 || !id2) return res.status(400).json({ ok: false, error: 'Two movie IDs required' });
  const [m1, m2] = await Promise.all([getMovieDetails(id1), getMovieDetails(id2)]);
  if (!m1 || !m2) return res.status(404).json({ ok: false, error: 'Movie not found' });

  const slim = (m) => ({
    id: m.id,
    title: m.title || m.name || 'Untitled',
    poster_url: m.poster_url,
    release_date: m.release_date,
    vote_average: m.vote_average,
    vote_count: m.vote_count,
    popularity: m.popularity,
    runtime: m.runtime,
    original_language: m.original_language,
    status: m.status,
    genres: (m.genres || []).map((g) => g.name),
    overview: (m.overview || '').slice(0, 300),
  });
  const s1 = slim(m1);
  const s2 = slim(m2);

  // ── Personalized Taste & Mood Match Scoring ────────────────
  const MOOD_GENRE_MAP = {
    action: ['Action', 'Adventure', 'War', 'Science Fiction'],
    romance: ['Romance', 'Drama', 'Music'],
    comedy: ['Comedy', 'Family', 'Animation'],
    thriller: ['Thriller', 'Mystery', 'Crime', 'Horror'],
    drama: ['Drama', 'History', 'Romance'],
    family: ['Family', 'Comedy', 'Adventure', 'Animation'],
  };

  const mood = String(req.body?.mood || 'auto').toLowerCase();
  const userGenres = Array.isArray(req.body?.user_genres)
    ? req.body.user_genres
        .filter((g) => g && g.name && Number(g.weight) > 0)
        .slice(0, 8)
    : [];

  const tasteWeights = new Map();
  let maxTaste = 0;
  for (const g of userGenres) {
    const key = String(g.name).trim().toLowerCase();
    const w = Number(g.weight) || 0;
    tasteWeights.set(key, w);
    if (w > maxTaste) maxTaste = w;
  }
  const moodGenres = new Set((MOOD_GENRE_MAP[mood] || []).map((g) => g.toLowerCase()));

  const scoreMovie = (m) => {
    const mGenres = (m.genres || []).map((g) => g.toLowerCase());
    // 1. User taste score (0..60)
    let tasteHits = 0;
    const matchedTaste = [];
    for (const g of mGenres) {
      if (tasteWeights.has(g)) {
        tasteHits += tasteWeights.get(g);
        matchedTaste.push(g[0].toUpperCase() + g.slice(1));
      }
    }
    const tasteScore = maxTaste > 0 ? Math.min(60, (tasteHits / (maxTaste * 1.4)) * 60) : 25;

    // 2. Mood match score (0..25)
    let moodHits = 0;
    for (const g of mGenres) {
      if (moodGenres.has(g)) moodHits += 1;
    }
    const moodScore = moodGenres.size > 0 ? Math.min(25, moodHits * 13) : 12;

    // 3. Rating / quality tie-breaker (0..15)
    const ratingScore = Math.min(15, ((Number(m.vote_average) || 5) / 10) * 15);

    return {
      score: Math.round(Math.min(99, Math.max(20, tasteScore + moodScore + ratingScore))),
      matchedTaste,
      moodHits,
    };
  };

  const sc1 = scoreMovie(s1);
  const sc2 = scoreMovie(s2);
  let pickIndex = -1;
  if (sc1.score > sc2.score) pickIndex = 0;
  else if (sc2.score > sc1.score) pickIndex = 1;
  else pickIndex = (s1.vote_average || 0) >= (s2.vote_average || 0) ? 0 : 1;

  const winner = pickIndex === 0 ? s1 : s2;
  const winnerStats = pickIndex === 0 ? sc1 : sc2;

  let pickReason = '';
  if (mood !== 'auto' && winnerStats.moodHits > 0 && winnerStats.matchedTaste.length > 0) {
    pickReason = `Matches your ${mood} mood & watched genres (${winnerStats.matchedTaste.slice(0, 2).join(', ')})`;
  } else if (winnerStats.matchedTaste.length > 0) {
    pickReason = `Matches your most-watched genres: ${winnerStats.matchedTaste.slice(0, 3).join(', ')}`;
  } else if (mood !== 'auto' && winnerStats.moodHits > 0) {
    pickReason = `Best fit for your ${mood} mood right now`;
  } else {
    pickReason = `Higher overall rating & audience appeal (${(winner.vote_average || 0).toFixed(1)}/10)`;
  }

  const aiRaw = await aiCompareMovies(s1, s2, {
    mood,
    userGenres,
    recommendedTitle: winner.title,
  });

  const ai = aiRaw || {
    analysis: `${winner.title} fits your vibe best right now. ${pickReason}.`,
    verdict: `${winner.title} — ${pickReason}!`,
  };

  res.json({
    ok: true,
    movie1: s1,
    movie2: s2,
    ai,
    personal_pick: {
      winner_index: pickIndex,
      winner_id: winner.id,
      winner_title: winner.title,
      match1: sc1.score,
      match2: sc2.score,
      reason: pickReason,
      matched_genres: winnerStats.matchedTaste,
      mood,
    },
  });
});

app.get('/api/recommend/personalized', async (_req, res) => {
  try {
    res.json({ ok: true, results: await getTrendingMovies() });
  } catch (e) {
    res.status(503).json({ ok: false, error: e.message });
  }
});

// ── Person / Birthdays ───────────────────────────────────────
app.get('/api/person/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ ok: false, error: 'Missing q' });
  res.json({ ok: true, results: await searchPerson(q) });
});

app.get('/api/person/:personId', async (req, res) => {
  const details = await getPersonDetails(Number(req.params.personId));
  if (!details) return res.status(404).json({ ok: false, error: 'Person not found' });
  const GENDER = { 0: 'Unknown', 1: 'Female', 2: 'Male', 3: 'Non-binary' };
  res.json({
    ok: true,
    person: {
      id: details.id,
      name: details.name,
      biography: details.biography || '',
      birthday: details.birthday,
      birthplace: details.place_of_birth,
      gender: GENDER[details.gender || 0] || 'Unknown',
      popularity: Math.round((details.popularity || 0) * 10) / 10,
      profile_url: details.profile_url,
      known_for: details.known_for_department,
      also_known_as: details.also_known_as || [],
    },
  });
});

app.get('/api/person/:personId/credits', async (req, res) => {
  const raw = await getPersonCombinedCredits(Number(req.params.personId));
  const seen = new Set();
  const credits = [];
  for (const item of raw.cast || []) {
    const key = `${item.id}_${item.media_type}`;
    if (seen.has(key)) continue;
    seen.add(key);
    credits.push(item);
  }
  res.json({ ok: true, credits });
});

app.get('/api/actors/birthdays-today', async (_req, res) => {
  const today = new Date();
  const mmdd = `${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  try {
    const data = await tmdbFetch('/person/popular', { language: 'en-US', page: 1 });
    const people = (data.results || []).slice(0, 30);
    const matched = await Promise.all(
      people.map(async (p) => {
        try {
          const det = await tmdbFetch(`/person/${p.id}`, { language: 'en-US' });
          if (det.birthday && det.birthday.slice(5) === mmdd) {
            return enrichProfile({ ...p, birthday: det.birthday });
          }
        } catch {
          // ignore
        }
        return null;
      })
    );
    res.json({ ok: true, results: matched.filter(Boolean) });
  } catch {
    res.json({ ok: true, results: [] });
  }
});

// ── Watchlist & Recent ───────────────────────────────────────
app.get('/api/watchlist', (req, res) => {
  res.json({ ok: true, results: wlGetAll(getUid(req)) });
});

app.get('/api/watchlist/status/:movieId', (req, res) => {
  res.json({ ok: true, item: wlGetOne(Number(req.params.movieId), getUid(req)) });
});

app.post('/api/watchlist/add', (req, res) => {
  const d = req.body || {};
  if (!d.movie_id) return res.status(400).json({ ok: false, error: 'movie_id required' });
  const uid = getUid(req);
  const id = Number(d.movie_id);
  const added =
    d.genres || d.language || d.runtime
      ? wlAddFull(id, d.title, d.poster, d.backdrop, d.rating, d.release_date, d.genres, d.language, d.runtime, uid)
      : wlAdd(id, d.title, d.poster, d.backdrop, d.rating, d.release_date, uid);
  res.json({ ok: true, added, item: wlGetOne(id, uid) });
});

app.post('/api/watchlist/remove', (req, res) => {
  const id = Number(req.body?.movie_id);
  if (!id) return res.status(400).json({ ok: false, error: 'movie_id required' });
  wlRemove(id, getUid(req));
  res.json({ ok: true });
});

app.post('/api/watchlist/favorite', (req, res) => {
  const d = req.body || {};
  const id = Number(d.movie_id);
  if (!id) return res.status(400).json({ ok: false, error: 'movie_id required' });
  const uid = getUid(req);
  if (!wlGetOne(id, uid)) {
    wlAdd(id, d.title, d.poster, d.backdrop, d.rating, d.release_date, uid);
  }
  const favorite = wlToggleFavorite(id, uid);
  res.json({ ok: true, favorite, item: wlGetOne(id, uid) });
});

app.post('/api/watchlist/watched', (req, res) => {
  const id = Number(req.body?.movie_id);
  if (!id) return res.status(400).json({ ok: false, error: 'movie_id required' });
  const uid = getUid(req);
  const watched = wlToggleWatched(id, uid);
  res.json({ ok: true, watched, item: wlGetOne(id, uid) });
});

app.post('/api/watchlist/rate', (req, res) => {
  const id = Number(req.body?.movie_id);
  if (!id || req.body?.user_rating === undefined) {
    return res.status(400).json({ ok: false, error: 'movie_id and user_rating required' });
  }
  const uid = getUid(req);
  wlRate(id, req.body.user_rating, uid);
  res.json({ ok: true, item: wlGetOne(id, uid) });
});

app.post('/api/watchlist/notes', (req, res) => {
  const id = Number(req.body?.movie_id);
  if (!id) return res.status(400).json({ ok: false, error: 'movie_id required' });
  const uid = getUid(req);
  wlSetNotes(id, req.body.notes, uid);
  res.json({ ok: true, item: wlGetOne(id, uid) });
});

app.post('/api/watchlist/collection', (req, res) => {
  const id = Number(req.body?.movie_id);
  if (!id) return res.status(400).json({ ok: false, error: 'movie_id required' });
  const uid = getUid(req);
  wlSetCollection(id, req.body.collection, uid);
  res.json({ ok: true, item: wlGetOne(id, uid) });
});

app.get('/api/watchlist/summary', async (req, res) => {
  const uid = getUid(req);
  const items = wlGetAll(uid);
  if (!items.length) return res.json({ ok: false, result: null });
  const result = await aiAnalyzeTaste(items);
  if (result) {
    try {
      prefsSave(
        result.taste_summary,
        result.favorite_genres,
        result.favorite_actors,
        result.favorite_directors,
        result.preferred_runtime,
        result.preferred_years,
        result.mood,
        uid
      );
    } catch {
      // ignore
    }
  }
  res.json({ ok: Boolean(result), result });
});

app.get('/api/watchlist/recommendations', async (req, res) => {
  const lang = getLang(req);
  const [trending, topRated] = await Promise.all([
    getTrendingNow(lang).catch(() => []),
    getLangTopRated(lang).catch(() => []),
  ]);
  const mapMovie = (m, reason) => ({
    movie_id: m.id,
    title: m.title || m.name,
    poster_url: m.poster_url,
    release_date: m.release_date,
    reason,
  });
  res.json({
    ok: true,
    result: {
      because_you_liked: topRated.slice(0, 8).map((m) => mapMovie(m, 'Matches your taste')),
      underrated_telugu: topRated.slice(4, 12).map((m) => mapMovie(m, 'Critically acclaimed pick')),
      trending_for_you: trending.slice(0, 8).map((m) => mapMovie(m, 'Trending right now')),
      weekend_picks: topRated.slice(8, 16).map((m) => mapMovie(m, 'Great weekend watch')),
    },
  });
});

app.get('/api/recent', (req, res) => {
  res.json({ ok: true, results: recentGet(20, getUid(req)) });
});

app.post('/api/recent/add', (req, res) => {
  const d = req.body || {};
  if (!d.movie_id) return res.status(400).json({ ok: false, error: 'movie_id required' });
  recentAdd(Number(d.movie_id), d.title, d.poster, d.backdrop, d.rating, d.release_date, getUid(req));
  res.json({ ok: true });
});

// ── User Reviews ─────────────────────────────────────────────
app.get('/api/movie/:movieId/reviews', (req, res) => {
  const id = Number(req.params.movieId);
  const uid = getUid(req);
  res.json({
    ok: true,
    reviews: reviewGet(id),
    stats: reviewAvg(id),
    my_review: reviewGetByUser(id, uid),
  });
});

app.post('/api/movie/:movieId/reviews', (req, res) => {
  const uid = getUid(req);
  if (uid === 'local') return res.status(401).json({ ok: false, error: 'Login required to post a review' });
  const rating = Number(req.body?.rating);
  if (!rating || rating < 0.5 || rating > 10) {
    return res.status(400).json({ ok: false, error: 'rating must be 0.5–10' });
  }
  const id = Number(req.params.movieId);
  reviewAdd(id, uid, req.body?.display_name || 'Anonymous', rating, req.body?.review_text || '');
  res.json({
    ok: true,
    reviews: reviewGet(id),
    stats: reviewAvg(id),
    my_review: reviewGetByUser(id, uid),
  });
});

app.get('/api/user/reviews', (req, res) => {
  res.json({ ok: true, reviews: reviewsGetByUserAll(getUid(req)) });
});

// ── Serve Built React SPA (non-serverless) ───────────────────
if (!process.env.VERCEL && fs.existsSync(DIST)) {
  app.use(express.static(DIST));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ ok: false, error: 'API route not found' });
    }
    res.sendFile(path.join(DIST, 'index.html'));
  });
}

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🎬 CineMantra Node.js server running at http://localhost:${PORT}`);
  });
}

export default app;
