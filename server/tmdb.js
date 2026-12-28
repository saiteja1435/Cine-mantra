const TMDB_BASE = 'https://api.themoviedb.org/3';
const CACHE_TTL = 30 * 60 * 1000;
const cache = new Map();

function getKey() {
  return (process.env.TMDB_API_KEY || '').trim();
}

function cacheGet(k) {
  const entry = cache.get(k);
  if (entry && Date.now() - entry.ts < CACHE_TTL) return entry.data;
  return null;
}

function cacheSet(k, data) {
  cache.set(k, { data, ts: Date.now() });
  if (cache.size > 250) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].ts - b[1].ts).slice(0, 60);
    for (const [key] of oldest) cache.delete(key);
  }
}

export function clearCache() {
  cache.clear();
}

export async function tmdbFetch(endpoint, params = {}) {
  const apiKey = getKey();
  if (!apiKey) throw new Error('TMDB_API_KEY is missing — add it to .env and restart');

  const url = new URL(`${TMDB_BASE}${endpoint}`);
  const merged = { ...params, api_key: apiKey };
  Object.keys(merged)
    .sort()
    .forEach((k) => {
      if (merged[k] !== undefined && merged[k] !== null && merged[k] !== '') {
        url.searchParams.set(k, String(merged[k]));
      }
    });

  const key = url.toString();
  const cached = cacheGet(key);
  if (cached !== null) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(key, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`TMDB HTTP ${res.status}: ${txt.slice(0, 300)}`);
    }
    const data = await res.json();
    cacheSet(key, data);
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export function enrichMovie(m) {
  if (!m) return m;
  const out = { ...m };
  out.poster_url = out.poster_path ? `/api/tmdb-img/w342${out.poster_path}` : null;
  out.backdrop_url = out.backdrop_path ? `/api/tmdb-img/w1280${out.backdrop_path}` : null;
  if (!out.title && out.name) out.title = out.name;
  if (!out.release_date && out.first_air_date) out.release_date = out.first_air_date;
  return out;
}

export function enrichProfile(p) {
  if (!p) return p;
  return {
    ...p,
    profile_url: p.profile_path ? `/api/tmdb-img/w185${p.profile_path}` : null,
  };
}

async function list(endpoint, params = {}) {
  const data = await tmdbFetch(endpoint, params);
  return (data.results || []).map(enrichMovie);
}

async function discover(lang, extra = {}, pages = 1, isTv = false) {
  const base = {
    with_original_language: lang,
    sort_by: 'popularity.desc',
    include_adult: 'false',
    ...extra,
  };
  const endpoint = isTv ? '/discover/tv' : '/discover/movie';
  const all = [];
  for (let p = 1; p <= pages; p++) {
    try {
      const data = await tmdbFetch(endpoint, { ...base, page: p });
      all.push(...(data.results || []).map(enrichMovie));
    } catch {
      break;
    }
  }
  return all.filter((m) => m.original_language === lang);
}

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

export const getTrendingMovies = () => list('/trending/movie/week');
export const getPopularMovies = () => list('/movie/popular');
export const getTopRatedMovies = () => list('/movie/top_rated');
export const getUpcomingMovies = () => list('/movie/upcoming');
export const getNowPlayingMovies = () => list('/movie/now_playing');
export const searchMovies = (q) =>
  list('/search/movie', { query: q, language: 'en-US', include_adult: 'false', page: 1 });
export const searchMulti = async (q) => {
  const data = await tmdbFetch('/search/multi', {
    query: q,
    language: 'en-US',
    include_adult: 'false',
    page: 1,
  });
  return (data.results || [])
    .filter((i) => i.media_type === 'movie' || i.media_type === 'tv')
    .map(enrichMovie);
};

const daysAgo = (n) => isoDate(new Date(Date.now() - n * 86400000));

async function discoverRecent(lang, extra = {}, windows = [90, 180, 365], isTV = false, minCount = 10) {
  const todayStr = isoDate(new Date());
  const dateKey = isTV ? 'first_air_date' : 'primary_release_date';
  for (const w of windows) {
    const items = await discover(
      lang,
      {
        [`${dateKey}.gte`]: daysAgo(w),
        [`${dateKey}.lte`]: todayStr,
        sort_by: 'popularity.desc',
        ...extra,
      },
      2,
      isTV
    );
    if (items.length >= minCount) return items;
  }
  return discover(lang, { [`${dateKey}.lte`]: todayStr, sort_by: 'popularity.desc', ...extra }, 1, isTV);
}

export async function getTrendingNow(lang = 'te') {
  return discoverRecent(lang, {}, [90, 180, 365], false, 10);
}

export const getLangPopular = (lang) =>
  discoverRecent(lang, {}, [365, 730], false, 10);

export async function getLangTopRated(lang) {
  const recent = await discoverRecent(
    lang,
    { sort_by: 'vote_average.desc', 'vote_count.gte': '25' },
    [1095, 1825],
    false,
    8
  );
  if (recent.length >= 8) return recent;
  return discover(lang, { sort_by: 'vote_average.desc', 'vote_count.gte': '80' }, 1);
}

export function getLangNowPlaying(lang) {
  const todayStr = isoDate(new Date());
  return discover(
    lang,
    {
      'primary_release_date.gte': daysAgo(45),
      'primary_release_date.lte': todayStr,
      sort_by: 'popularity.desc',
    },
    1
  );
}

export function getLangUpcoming(lang) {
  const tomorrow = new Date(Date.now() + 86400000);
  const far = new Date(Date.now() + 120 * 86400000);
  return discover(
    lang,
    {
      'primary_release_date.gte': isoDate(tomorrow),
      'primary_release_date.lte': isoDate(far),
      sort_by: 'primary_release_date.asc',
    },
    1
  );
}

export const getLangWebSeries = (lang) =>
  discoverRecent(lang, {}, [730, 1460], true, 8);

export const getLangClassics = (lang) =>
  discover(
    lang,
    { 'primary_release_date.lte': '2000-12-31', sort_by: 'vote_average.desc', 'vote_count.gte': '50' },
    1
  );

export const getLangByGenre = (lang, genreId) =>
  discoverRecent(lang, { with_genres: String(genreId) }, [730, 1460], false, 8);

export const getLangWsTopRated = (lang = 'te') =>
  discover(lang, { sort_by: 'vote_average.desc', 'vote_count.gte': '20' }, 1, true);
export const getLangWsNew = (lang = 'te') =>
  discover(lang, { sort_by: 'first_air_date.desc' }, 1, true);
export const getLangWsByGenre = (lang = 'te', genreId) =>
  discover(lang, { with_genres: String(genreId) }, 1, true);
export const getLangOTT = (lang = 'te') =>
  discover(lang, { with_watch_monetization_types: 'flatrate|free' }, 1, true);

export const getTeluguOTT = () => getLangOTT('te');
export const getTeluguWsTopRated = () => getLangWsTopRated('te');
export const getTeluguWsNew = () => getLangWsNew('te');
export const getTeluguWsByGenre = (genreId) => getLangWsByGenre('te', genreId);

export async function getOTTTrending(lang = 'te') {
  const todayStr = isoDate(new Date());
  const minDate = daysAgo(540);
  const providers = [8, 119, 122, 237, 220, 532];
  const seen = new Set();
  const out = [];
  for (const pid of providers) {
    try {
      const items = await discover(lang, {
        with_watch_providers: String(pid),
        watch_region: 'IN',
        'primary_release_date.gte': minDate,
        'primary_release_date.lte': todayStr,
        sort_by: 'popularity.desc',
      });
      for (const m of items) {
        if (!seen.has(m.id)) {
          seen.add(m.id);
          out.push(m);
        }
      }
    } catch {
      // ignore
    }
  }
  if (out.length >= 6) {
    return out.sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 30);
  }
  return discoverRecent(
    lang,
    { with_watch_monetization_types: 'flatrate', watch_region: 'IN' },
    [730, 1460],
    false,
    8
  );
}

export function getLangCalendar(lang, year, month) {
  const lastDay = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, '0');
  return discover(
    lang,
    {
      'primary_release_date.gte': `${year}-${mm}-01`,
      'primary_release_date.lte': `${year}-${mm}-${String(lastDay).padStart(2, '0')}`,
      sort_by: 'primary_release_date.asc',
    },
    3
  );
}

export async function getMovieDetails(movieId) {
  try {
    return enrichMovie(await tmdbFetch(`/movie/${movieId}`));
  } catch {
    return null;
  }
}

export async function getMovieCredits(movieId) {
  try {
    return await tmdbFetch(`/movie/${movieId}/credits`);
  } catch {
    return {};
  }
}

export async function getMovieImages(movieId) {
  try {
    return await tmdbFetch(`/movie/${movieId}/images`, { include_image_language: 'en,null' });
  } catch {
    return {};
  }
}

export async function getWatchProviders(movieId) {
  try {
    return await tmdbFetch(`/movie/${movieId}/watch/providers`);
  } catch {
    return {};
  }
}

export async function getMovieSimilar(movieId) {
  try {
    return await list(`/movie/${movieId}/similar`);
  } catch {
    return [];
  }
}

export async function getMovieRecommendations(movieId) {
  try {
    return await list(`/movie/${movieId}/recommendations`);
  } catch {
    return [];
  }
}

export async function getMovieVideos(movieId) {
  try {
    const data = await tmdbFetch(`/movie/${movieId}/videos`, { language: 'en-US' });
    const results = data.results || [];
    const hasYt = results.some((v) => v.site === 'YouTube');
    if (!hasYt) {
      const data2 = await tmdbFetch(`/movie/${movieId}/videos`);
      const seen = new Set(results.map((v) => v.key));
      for (const v of data2.results || []) {
        if (v.key && !seen.has(v.key)) {
          results.push(v);
          seen.add(v.key);
        }
      }
      data.results = results;
    }
    return data;
  } catch {
    return { results: [] };
  }
}

export async function getMovieCore(movieId) {
  const [details, credits, images, providers, similar] = await Promise.all([
    getMovieDetails(movieId),
    getMovieCredits(movieId),
    getMovieImages(movieId),
    getWatchProviders(movieId),
    getMovieSimilar(movieId),
  ]);
  return { details, credits, images, providers, similar };
}

export async function getTVCore(tvId) {
  const [details, credits, images, videos, providers, similar, recommended] = await Promise.all([
    tmdbFetch(`/tv/${tvId}`).then(enrichMovie).catch(() => null),
    tmdbFetch(`/tv/${tvId}/credits`).catch(() => ({})),
    tmdbFetch(`/tv/${tvId}/images`, { include_image_language: 'en,null' }).catch(() => ({})),
    tmdbFetch(`/tv/${tvId}/videos`).catch(() => ({ results: [] })),
    tmdbFetch(`/tv/${tvId}/watch/providers`).catch(() => ({})),
    list(`/tv/${tvId}/similar`).catch(() => []),
    list(`/tv/${tvId}/recommendations`).catch(() => []),
  ]);
  return { details, credits, images, videos, providers, similar, recommended };
}

export async function getTVWatchProviders(tvId) {
  try {
    return await tmdbFetch(`/tv/${tvId}/watch/providers`);
  } catch {
    return {};
  }
}

export async function getTVVideos(tvId) {
  try {
    return await tmdbFetch(`/tv/${tvId}/videos`);
  } catch {
    return { results: [] };
  }
}

export async function getPersonDetails(personId) {
  try {
    return enrichProfile(await tmdbFetch(`/person/${personId}`));
  } catch {
    return null;
  }
}

export async function getPersonCombinedCredits(personId) {
  try {
    const raw = await tmdbFetch(`/person/${personId}/combined_credits`);
    return {
      ...raw,
      cast: (raw.cast || []).map(enrichMovie),
      crew: (raw.crew || []).map(enrichMovie),
    };
  } catch {
    return { cast: [], crew: [] };
  }
}

export async function searchPerson(query) {
  try {
    const data = await tmdbFetch('/search/person', { query, language: 'en-US', page: 1 });
    return (data.results || []).map(enrichProfile);
  } catch {
    return [];
  }
}

export async function getRecommendationsGrouped(movieId) {
  const core = await getMovieCore(movieId);
  const details = core.details || {};
  const credits = core.credits || {};
  const cast = credits.cast || [];
  const crew = credits.crew || [];
  const lang = details.original_language || 'te';
  const genres = details.genres || [];
  const genreIds = genres.map((g) => g.id).filter(Boolean);
  const genreIdSet = new Set(genreIds);
  const director = crew.find((p) => p.job === 'Director');
  const leadActor = cast[0];

  const [recs, genreMoviesOr, actorRaw, dirRaw] = await Promise.all([
    getMovieRecommendations(movieId).catch(() => []),
    genreIds.length
      ? discover(lang, { with_genres: genreIds.slice(0, 2).join('|'), sort_by: 'popularity.desc' }, 2)
      : discover(lang, { sort_by: 'popularity.desc' }, 1),
    leadActor ? tmdbFetch(`/person/${leadActor.id}/movie_credits`).catch(() => ({ cast: [] })) : Promise.resolve({ cast: [] }),
    director ? tmdbFetch(`/person/${director.id}/movie_credits`).catch(() => ({ crew: [] })) : Promise.resolve({ crew: [] }),
  ]);

  const overlapScore = (m) =>
    (m.genre_ids || []).reduce((acc, gid) => acc + (genreIdSet.has(gid) ? 1 : 0), 0);

  const sameLangWithPoster = (arr) =>
    arr
      .filter((m) => m?.id && m.id !== Number(movieId) && m.original_language === lang && m.poster_path)
      .map(enrichMovie);

  const rankByGenreAndRating = (arr) =>
    [...arr].sort((a, b) => {
      const ov = overlapScore(b) - overlapScore(a);
      if (ov !== 0) return ov;
      const rDiff = (b.vote_average || 0) - (a.vote_average || 0);
      if (Math.abs(rDiff) > 0.8) return rDiff;
      return (b.popularity || 0) - (a.popularity || 0);
    });

  // 1. Recommended: STRICTLY same language + overlapping genre first
  const sameLangRecs = sameLangWithPoster([...recs, ...(core.similar || [])]);
  const sameLangGenrePool = sameLangWithPoster(genreMoviesOr);

  const usedGlobal = new Set([Number(movieId)]);
  const pickUnique = (arr, limit = 12, sharedSet = null) => {
    const out = [];
    const localSeen = sharedSet || new Set([Number(movieId)]);
    for (const m of arr) {
      if (m?.id && !localSeen.has(m.id)) {
        localSeen.add(m.id);
        out.push(m);
      }
      if (out.length >= limit) break;
    }
    return out;
  };

  // Same language + same genre prioritized!
  const recommendedList = pickUnique(
    rankByGenreAndRating([...sameLangRecs.filter((m) => overlapScore(m) > 0), ...sameLangGenrePool]),
    14,
    usedGlobal
  );

  // Same Genre tab (same language + same genre)
  const genreTabList = pickUnique(rankByGenreAndRating(sameLangGenrePool), 14);

  // Same Actor tab (same language only, sorted by popularity)
  const actorTabList = pickUnique(
    sameLangWithPoster(actorRaw.cast || []).sort((a, b) => (b.popularity || 0) - (a.popularity || 0)),
    14
  );

  // Same Director tab (same language only, sorted by popularity)
  const directorTabList = pickUnique(
    sameLangWithPoster((dirRaw.crew || []).filter((c) => c.job === 'Director')).sort(
      (a, b) => (b.popularity || 0) - (a.popularity || 0)
    ),
    14
  );

  return {
    recommended: {
      label: `Similar ${lang.toUpperCase()} Movies`,
      movies: recommendedList,
    },
    genre: {
      label: genres.slice(0, 2).map((g) => g.name).join(' / ') || 'Same Genre',
      movies: genreTabList,
    },
    actor: {
      label: leadActor?.name || 'Same Cast',
      movies: actorTabList,
    },
    director: {
      label: director?.name || 'Same Director',
      movies: directorTabList,
    },
  };
}

export async function smartSearch(query) {
  const q = query.trim();
  const qLow = q.toLowerCase();

  // 1. Exact/strong genre query only (e.g. "action", "action movies", "comedy films")
  const genreMap = {
    action: 28, comedy: 35, drama: 18, thriller: 53, romance: 10749,
    horror: 27, 'sci-fi': 878, scifi: 878, family: 10751, crime: 80,
  };
  const stripped = qLow.replace(/\b(movies?|films?|cinema|telugu|hindi|tamil|english|best|top|latest|new)\b/g, '').trim();
  if (genreMap[stripped]) {
    const results = await discover('te', { with_genres: String(genreMap[stripped]) }, 2);
    if (results.length) return { intent: 'discover', results };
  }

  // 2. General keyword discovery
  if (stripped === 'trending' || qLow === 'trending movies') {
    return { intent: 'discover', results: await getTrendingMovies() };
  }
  if (stripped === 'popular' || qLow === 'popular movies') {
    return { intent: 'discover', results: await getPopularMovies() };
  }
  if (stripped === 'top rated' || qLow === 'top rated movies') {
    return { intent: 'discover', results: await getTopRatedMovies() };
  }

  // 3. Search movies/TV first and keep ONLY genuine title matches!
  const multiResults = await searchMulti(q);
  const titleMatches = multiResults
    .filter((m) => {
      const titles = [m.title, m.name, m.original_title, m.original_name]
        .filter(Boolean)
        .map((t) => String(t).toLowerCase());
      return titles.some((t) => t.includes(qLow));
    })
    .sort((a, b) => {
      const ta = (a.title || a.name || '').toLowerCase();
      const tb = (b.title || b.name || '').toLowerCase();
      const sa = ta === qLow ? 3 : ta.startsWith(qLow) ? 2 : 1;
      const sb = tb === qLow ? 3 : tb.startsWith(qLow) ? 2 : 1;
      if (sb !== sa) return sb - sa;
      return (b.popularity || 0) - (a.popularity || 0);
    });

  if (titleMatches.length > 0) {
    return { intent: 'search', results: titleMatches };
  }

  // 4. Only treat as person search when NO movie title matches (e.g. "Prabhas", "Mahesh Babu")
  const people = await searchPerson(q);
  const exactPerson = people.find((p) => {
    const name = (p.name || '').toLowerCase();
    return name === qLow || (qLow.length >= 4 && name.startsWith(qLow));
  });
  if (exactPerson) {
    const credits = await tmdbFetch(`/person/${exactPerson.id}/movie_credits`).catch(() => ({ cast: [] }));
    const movies = (credits.cast || [])
      .map(enrichMovie)
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 24);
    if (movies.length) return { intent: 'person', results: movies };
  }

  return { intent: 'search', results: [] };
}
