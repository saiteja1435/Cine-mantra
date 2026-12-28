import { enrichMovie, tmdbFetch, getLangPopular, getTrendingMovies, searchPerson } from './tmdb.js';

const MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];

export async function callGemini({ contents, systemInstruction, temperature = 0.5, maxTokens = 500, timeoutMs = 12000 }) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  // Gemini REST API requires contents to start with 'user' and alternate roles cleanly
  const normalized = [];
  for (const turn of contents || []) {
    const text = turn?.parts?.[0]?.text?.trim();
    if (!text) continue;
    const role = turn.role === 'model' ? 'model' : 'user';
    if (normalized.length === 0 && role !== 'user') continue;
    if (normalized.length > 0 && normalized[normalized.length - 1].role === role) {
      normalized[normalized.length - 1].parts[0].text += `\n${text}`;
    } else {
      normalized.push({ role, parts: [{ text }] });
    }
  }
  if (!normalized.length) return null;

  for (const model of MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const body = {
        contents: normalized,
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
        },
      };
      if (systemInstruction) {
        body.systemInstruction = { parts: [{ text: systemInstruction }] };
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        console.warn(`[Gemini] ${model} HTTP ${res.status}: ${errText.slice(0, 160)}`);
        continue;
      }
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return text.trim();
    } catch (e) {
      console.warn(`[Gemini] ${model} error:`, e.message);
      continue;
    }
  }
  return null;
}

export function parseJsonSafe(raw) {
  if (!raw) return null;
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

const CHAT_SYSTEM = `You are CineMantra AI, a warm, witty, friendly conversational assistant inside the CineMantra app.
You can chat naturally about ANYTHING (general conversation, greetings, jokes, daily life, tech, study tips, advice, fun banter) AND you are also a cinema expert (movies, web series, actors, directors, OTT platforms, trailers, plots).
- Match the user's exact language and tone:
  * If they write Tenglish (e.g. "ela unnav", "em chesthunnav", "cheppu", "kavali", "manchi", "lanti", "naku"), reply naturally in friendly Tenglish.
  * If they write Telugu script, reply in Telugu.
  * If they write Hindi/Hinglish, reply in Hindi/Hinglish.
  * Otherwise reply in crisp, friendly English.
- Keep replies concise, helpful, and natural (under 140 words).
- For casual/general conversation, just chat like a smart friend — do NOT force movie recommendations unless the user asks about movies.
- For cinema questions, wrap EVERY movie/show title in **bold**.
- CRITICAL: When LIVE TMDB DATA is provided, ONLY recommend movies from that live list with their real release dates/ratings. Do NOT swap them for old movies from memory.`;

const OTT_PROVIDER_IDS = {
  netflix: '8',
  prime: '119',
  amazon: '119',
  hotstar: '122',
  jiohotstar: '122',
  disney: '122',
  aha: '532',
  zee5: '232',
  sonyliv: '237',
  jiocinema: '220',
  sunnxt: '309',
  appletv: '350',
  mubi: '11',
};

const OTT_PATTERNS = [
  { regex: /\bnetflix\b/i, key: 'netflix', label: 'Netflix' },
  { regex: /\b(prime ?video|amazon ?prime|prime)\b/i, key: 'prime', label: 'Prime Video' },
  { regex: /\b(jio ?hotstar|hotstar|disney\+?)\b/i, key: 'hotstar', label: 'Hotstar' },
  { regex: /\baha\b/i, key: 'aha', label: 'Aha' },
  { regex: /\bzee ?5\b/i, key: 'zee5', label: 'ZEE5' },
  { regex: /\bsony ?liv\b/i, key: 'sonyliv', label: 'SonyLIV' },
  { regex: /\bjio ?cinema\b/i, key: 'jiocinema', label: 'JioCinema' },
  { regex: /\bsun ?nxt\b/i, key: 'sunnxt', label: 'Sun NXT' },
  { regex: /\bmubi\b/i, key: 'mubi', label: 'MUBI' },
];

const LANG_PATTERNS = [
  { regex: /\b(hollywood|english|american|usa|us)\b/i, code: 'en', label: 'Hollywood' },
  { regex: /\b(tollywood|telugu)\b/i, code: 'te', label: 'Telugu' },
  { regex: /\b(bollywood|hindi)\b/i, code: 'hi', label: 'Hindi' },
  { regex: /\b(kollywood|tamil)\b/i, code: 'ta', label: 'Tamil' },
  { regex: /\b(mollywood|malayalam)\b/i, code: 'ml', label: 'Malayalam' },
  { regex: /\b(sandalwood|kannada)\b/i, code: 'kn', label: 'Kannada' },
  { regex: /\b(bengali)\b/i, code: 'bn', label: 'Bengali' },
  { regex: /\b(marathi)\b/i, code: 'mr', label: 'Marathi' },
  { regex: /\b(korean|kdrama|k-drama)\b/i, code: 'ko', label: 'Korean' },
  { regex: /\b(japanese|anime)\b/i, code: 'ja', label: 'Japanese' },
];

const GENRE_PATTERNS = [
  { regex: /\b(action|fight|mass|stunt|superhero|elevation)\b/i, id: 28, label: 'Action' },
  { regex: /\b(comedy|funny|laugh|humor|hilarious|navv\w*|bore|bored)\b/i, id: 35, label: 'Comedy' },
  { regex: /\b(horror|scary|ghost|spooky|slasher|bhoot|dayyam|bhayam)\b/i, id: 27, label: 'Horror' },
  { regex: /\b(romance|romantic|love story|love|feel.?good|prem\w*)\b/i, id: 10749, label: 'Romantic' },
  { regex: /\b(thriller|suspense|mystery|mind.?bend|twist|edge.?of.?seat)\b/i, id: 53, label: 'Thriller' },
  { regex: /\b(crime|gangster|mafia|detective|heist|murder)\b/i, id: 80, label: 'Crime' },
  { regex: /\b(sci[- ]?fi|science fiction|space|time travel|alien|cyber)\b/i, id: 878, label: 'Sci-Fi' },
  { regex: /\b(drama|emotional|heart.?touching|crying|sad)\b/i, id: 18, label: 'Drama' },
  { regex: /\b(family|kids|wholesome|parents|intlo)\b/i, id: 10751, label: 'Family' },
  { regex: /\b(adventure|epic|quest)\b/i, id: 12, label: 'Adventure' },
  { regex: /\b(fantasy|magic|mytholog)\b/i, id: 14, label: 'Fantasy' },
  { regex: /\b(animation|animated|cartoon|anime)\b/i, id: 16, label: 'Animation' },
  { regex: /\b(war|military|soldier|army)\b/i, id: 10752, label: 'War' },
  { regex: /\b(history|historical|period|biopic)\b/i, id: 36, label: 'Historical' },
];

const GENRE_NAME_TO_ID = {
  action: 28,
  adventure: 12,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  fantasy: 14,
  history: 36,
  historical: 36,
  horror: 27,
  music: 10402,
  mystery: 9648,
  romance: 10749,
  romantic: 10749,
  'sci-fi': 878,
  scifi: 878,
  thriller: 53,
  war: 10752,
  western: 37,
};

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

function parseChatIntentFallback(message) {
  const qLow = String(message || '').trim().toLowerCase();
  const currentYear = new Date().getFullYear();
  const langMatch = LANG_PATTERNS.find((l) => l.regex.test(qLow)) || null;
  const ottMatch = OTT_PATTERNS.find((o) => o.regex.test(qLow)) || null;
  const matchedGenres = GENRE_PATTERNS.filter((g) => g.regex.test(qLow));
  const yearMatch = qLow.match(/\b(19\d\d|20[0-3]\d)\b/);
  const explicitYear = yearMatch ? Number(yearMatch[1]) : null;

  const isUpcoming =
    /\b(up+com+ing|coming ?soon|high ?hype|hyped|hype|anticipat\w*|awaited|unreleased|releasing ?soon|next ?releases?|next ?film|next ?movie|future|to ?be ?released|next ?year|pan ?india ?upcoming|big ?releases?|eppudu ?release)\b/i.test(
      qLow
    ) || Boolean(explicitYear && explicitYear > currentYear);
  const isTopRated = /\b(best|top|top.?rated|highest|greatest|masterpiece|must.?watch|superhit|blockbuster|manchi)\b/i.test(qLow);
  const isLatest =
    !isUpcoming &&
    /\b(latest|new|recent|current|trending|this ?year|in theat(?:er|re)s?|now ?playing|now|kotha)\b/i.test(qLow);
  const isTV = /\b(web ?series|series|tv ?shows?|shows?|season)\b/i.test(qLow);

  // Detect "movies like X" / "X lanti movies"
  let referenceTitle = null;
  const likeMatch = message.match(/(?:movies?\s+like|similar\s+to|like)\s+["']?([A-Za-z0-9 :&-]{2,40})["']?/i);
  const lantiMatch = message.match(/["']?([A-Za-z0-9 :&-]{2,40})["']?\s+(?:lanti|laanti|type|jaisi|jaise|maari)\s+(?:movies?|films?|series|cinemalu)/i);
  if (lantiMatch?.[1]) referenceTitle = lantiMatch[1].trim();
  else if (likeMatch?.[1] && !/^(this|that|action|comedy|horror|telugu|hindi|english|tamil)$/i.test(likeMatch[1].trim())) {
    referenceTitle = likeMatch[1].trim();
  }

  // Detect Q&A about a movie ending/plot/cast/director
  const isQA = /\b(explain|ending|climax|story|plot|who directed|who is|meaning|review|verdict|worth watching|box office|ardham|cheppu gurinchi|gurinchi)\b/i.test(qLow);

  // Casual greetings / general conversation should stay in pure 'chat' mode (no random movie cards!)
  const isGeneralChat =
    /^(hi+|hlo+|hello+|hey+|hai+|namaste|good ?(morning|afternoon|evening|night)|gm|gn|bye+|tq|thanks?|thank ?you|ok+|okay|cool|nice|super|haha+|lol|wow|hmm+|yo|sup|whats? ?up)\b/i.test(
      qLow
    ) ||
    /\b(how ?are ?you|ela ?unnav|ela ?unnaru|em ?chesthunnav|em ?chestunnav|who ?are ?you|what ?is ?your ?name|nuvvu ?evaru|peru ?enti|tell ?me ?a ?joke|joke ?cheppu|bore ?kottadam|how ?is ?the ?day)\b/i.test(
      qLow
    );
  const mentionsCinemaWord = /\b(movie|movies|film|films|cinema|series|show|shows|ott|trailer|actor|hero|director|rating)\b/i.test(
    qLow
  );

  let mode = 'chat';
  if (isGeneralChat && !mentionsCinemaWord && !langMatch && !ottMatch && !matchedGenres.length && !isUpcoming) {
    mode = 'chat';
  } else if (referenceTitle && !isQA) {
    mode = 'similar';
  } else if (isQA && mentionsCinemaWord) {
    mode = 'movie_qa';
  } else if (langMatch || ottMatch || matchedGenres.length || isUpcoming || isTopRated || isLatest || explicitYear) {
    mode = 'discover';
  } else if (mentionsCinemaWord) {
    // Only treat as a movie title search when the user actually refers to a movie/film/series
    const stripped = String(message || '')
      .replace(/\b(movie|movies|film|films|web ?series|series|about|tell|me|show|find|search|watch|link|where|to|please|plz|gurinchi|cheppu)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (stripped.length >= 2 && stripped.split(' ').length <= 4) {
      mode = 'title';
      referenceTitle = stripped;
    }
  }

  return {
    mode,
    lang: langMatch?.code || null,
    langLabel: langMatch?.label || null,
    ott: ottMatch?.key || null,
    ottLabel: ottMatch?.label || null,
    genres: matchedGenres,
    isUpcoming,
    isTopRated,
    isLatest,
    timeScope: isUpcoming ? 'upcoming' : isLatest ? 'latest' : isTopRated ? 'top_rated' : 'any',
    year: explicitYear ? String(explicitYear) : null,
    maxRuntime: /\b(under ?2 ?h|short|less than 2)\b/i.test(qLow) ? 125 : null,
    isTV,
    referenceTitle,
    personName: null,
  };
}

async function planWithGemini(message, history = [], userLang = null) {
  const todayStr = isoDate(new Date());
  const recentCtx = (Array.isArray(history) ? history : [])
    .slice(-4)
    .map((h) => `${h.role === 'user' ? 'User' : 'AI'}: ${String(h.text || '').slice(0, 120)}`)
    .join('\n');

  const plannerPrompt = `Analyze this user message (may be English, Tenglish, Telugu, Hindi, casual slang, or typos) and return ONLY compact JSON.
Today's date: ${todayStr}
Active app language code: ${userLang || 'te'}
Recent context:
${recentCtx || '(none)'}

User message: "${message}"

Return JSON with exact keys:
{
  "mode": "discover" | "title" | "similar" | "person" | "movie_qa" | "chat",
  "lang": "en"|"te"|"hi"|"ta"|"ml"|"kn"|"bn"|"mr"|"ko"|"ja"|null,
  "genres": ["action"|"comedy"|"horror"|"romance"|"thriller"|"crime"|"sci-fi"|"drama"|"family"|"adventure"|"fantasy"|"animation"|"war"|"history"],
  "ott": "netflix"|"prime"|"hotstar"|"aha"|"zee5"|"sonyliv"|"jiocinema"|"sunnxt"|"mubi"|null,
  "time_scope": "upcoming"|"latest"|"top_rated"|"any",
  "year": "YYYY"|null,
  "max_runtime": number|null,
  "is_tv": boolean,
  "reference_title": string|null,
  "person_name": string|null
}
Rules:
- General conversation, greetings, jokes, non-cinema questions, tech/study/life chat ("hi", "ela unnav", "em chesthunnav", "tell me a joke", "how to focus on study", "good night") -> mode: "chat", reference_title: null, person_name: null, genres: [], lang: null.
- Specific movie/show name queries (e.g. "om movie", "OG movie", "Salaar", "Mirchi", "Up", "It", "Kalki") -> mode: "title", reference_title: exact title WITHOUT the word "movie".
- "upcomming", "high hype", "most awaited", "next release" -> time_scope: "upcoming", mode: "discover" (or "person" if actor/director named).
- "RRR lanti movies", "movies like Interstellar" -> mode: "similar", reference_title: movie name.
- "Prabhas upcoming", "Nani best movies", "Rajamouli films" -> mode: "person", person_name: name.
- "Interstellar ending explain", "is Kalki worth watching", "who directed Baahubali" -> mode: "movie_qa", reference_title: movie name if mentioned.
- Only set "lang" if the user explicitly mentions a language/industry (Hollywood=en, Tollywood=te, Bollywood=hi, Kollywood=ta, Mollywood=ml, Sandalwood=kn) OR clearly asks for regional content; leave null for generic "upcoming high hype movies".`;

  const raw = await callGemini({
    contents: [{ role: 'user', parts: [{ text: plannerPrompt }] }],
    temperature: 0.1,
    maxTokens: 220,
    timeoutMs: 5000,
  }).catch(() => null);

  const parsed = parseJsonSafe(raw);
  if (!parsed || typeof parsed !== 'object') return null;

  const langMatch = LANG_PATTERNS.find((l) => l.code === parsed.lang) || null;
  const ottKey = parsed.ott && OTT_PROVIDER_IDS[String(parsed.ott).toLowerCase()] ? String(parsed.ott).toLowerCase() : null;
  const ottMeta = OTT_PATTERNS.find((o) => o.key === ottKey) || null;
  const genres = (Array.isArray(parsed.genres) ? parsed.genres : [])
    .map((g) => String(g).toLowerCase().trim())
    .map((name) => (GENRE_NAME_TO_ID[name] ? { id: GENRE_NAME_TO_ID[name], label: name[0].toUpperCase() + name.slice(1) } : null))
    .filter(Boolean);

  const timeScope = ['upcoming', 'latest', 'top_rated', 'any'].includes(parsed.time_scope)
    ? parsed.time_scope
    : 'any';

  return {
    mode: ['discover', 'title', 'similar', 'person', 'movie_qa', 'chat'].includes(parsed.mode)
      ? parsed.mode
      : 'discover',
    lang: langMatch?.code || null,
    langLabel: langMatch?.label || null,
    ott: ottKey,
    ottLabel: ottMeta?.label || null,
    genres,
    isUpcoming: timeScope === 'upcoming',
    isTopRated: timeScope === 'top_rated',
    isLatest: timeScope === 'latest',
    timeScope,
    year: parsed.year ? String(parsed.year).slice(0, 4) : null,
    maxRuntime: Number(parsed.max_runtime) > 0 ? Number(parsed.max_runtime) : null,
    isTV: Boolean(parsed.is_tv),
    referenceTitle: parsed.reference_title ? String(parsed.reference_title).trim() : null,
    personName: parsed.person_name ? String(parsed.person_name).trim() : null,
  };
}

async function discoverFromIntent(intent) {
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);
  const tomorrowStr = isoDate(tomorrow);
  const todayStr = isoDate(today);
  const dateField = intent.isTV ? 'first_air_date' : 'primary_release_date';

  const params = {
    include_adult: 'false',
    page: 1,
  };
  if (intent.lang) params.with_original_language = intent.lang;
  if (intent.genres.length) params.with_genres = intent.genres.map((g) => g.id).join(',');
  if (intent.ott && OTT_PROVIDER_IDS[intent.ott]) {
    params.with_watch_providers = OTT_PROVIDER_IDS[intent.ott];
    params.watch_region = 'IN';
  }
  if (intent.maxRuntime && !intent.isTV) {
    params['with_runtime.lte'] = String(intent.maxRuntime);
    params['with_runtime.gte'] = '60';
  }

  if (intent.isUpcoming) {
    const horizon = new Date(today.getTime() + 540 * 86400000);
    if (intent.year && Number(intent.year) > today.getFullYear()) {
      params[`${dateField}.gte`] = `${intent.year}-01-01`;
      params[`${dateField}.lte`] = `${intent.year}-12-31`;
    } else {
      params[`${dateField}.gte`] = tomorrowStr;
      params[`${dateField}.lte`] = isoDate(horizon);
    }
    params.sort_by = 'popularity.desc';
  } else {
    if (intent.year) {
      params[intent.isTV ? 'first_air_date_year' : 'primary_release_year'] = intent.year;
    }
    if (intent.isTopRated) {
      params.sort_by = 'vote_average.desc';
      params['vote_count.gte'] = intent.lang === 'en' || !intent.lang ? '400' : '40';
    } else if (intent.isLatest) {
      params.sort_by = 'popularity.desc';
      const from = new Date(today.getTime() - 120 * 86400000);
      params[`${dateField}.lte`] = todayStr;
      params[`${dateField}.gte`] = isoDate(from);
    } else {
      params.sort_by = 'popularity.desc';
    }
  }

  const endpoint = intent.isTV ? '/discover/tv' : '/discover/movie';
  try {
    const pages = intent.isUpcoming ? [1, 2] : [1];
    const responses = await Promise.all(
      pages.map((p) => tmdbFetch(endpoint, { ...params, page: p }).catch(() => ({ results: [] })))
    );
    const seen = new Set();
    let results = [];
    for (const data of responses) {
      for (const m of data.results || []) {
        if (!m?.id || !m.poster_path || seen.has(m.id)) continue;
        seen.add(m.id);
        results.push(m);
      }
    }

    if (intent.isUpcoming) {
      results = results
        .filter((m) => {
          const rd = m.release_date || m.first_air_date || '';
          return rd && rd >= tomorrowStr;
        })
        .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    }

    if (results.length < 3 && params['vote_count.gte']) {
      params['vote_count.gte'] = '12';
      const retry = await tmdbFetch(endpoint, params);
      results = (retry.results || []).filter((m) => m.poster_path);
    }

    return results.slice(0, 6).map(enrichMovie);
  } catch (e) {
    console.warn('[AIChat] discoverFromIntent error:', e.message);
    return [];
  }
}

async function fetchSimilarMovies(refTitle, langHint = null) {
  if (!refTitle) return [];
  try {
    const search = await tmdbFetch('/search/movie', { query: refTitle, language: 'en-US', page: 1 });
    const seed = (search.results || []).find((m) => m.id) || null;
    if (!seed) return [];
    const targetLang = langHint || seed.original_language;
    const [recs, sim] = await Promise.all([
      tmdbFetch(`/movie/${seed.id}/recommendations`, { page: 1 }).catch(() => ({ results: [] })),
      tmdbFetch(`/movie/${seed.id}/similar`, { page: 1 }).catch(() => ({ results: [] })),
    ]);
    const seen = new Set([seed.id]);
    const combined = [...(recs.results || []), ...(sim.results || [])].filter((m) => {
      if (!m?.id || !m.poster_path || seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });
    // Prefer same-language recommendations first
    combined.sort((a, b) => {
      const la = a.original_language === targetLang ? 1 : 0;
      const lb = b.original_language === targetLang ? 1 : 0;
      if (lb !== la) return lb - la;
      return (b.popularity || 0) - (a.popularity || 0);
    });
    return combined.slice(0, 6).map(enrichMovie);
  } catch {
    return [];
  }
}

async function fetchPersonMovies(personName, intent) {
  if (!personName) return [];
  try {
    const people = await searchPerson(personName);
    if (!people.length) return [];
    const person = people[0];
    const credits = await tmdbFetch(`/person/${person.id}/movie_credits`).catch(() => ({
      cast: [],
      crew: [],
    }));
    const todayStr = isoDate(new Date());
    const combined = [
      ...(credits.cast || []),
      ...(credits.crew || []).filter((c) => c.job === 'Director'),
    ];
    const seen = new Set();
    let movies = combined.filter((m) => {
      if (!m?.id || !m.poster_path || seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });

    if (intent.isUpcoming) {
      movies = movies
        .filter((m) => m.release_date && m.release_date > todayStr)
        .sort((a, b) => (a.release_date || '').localeCompare(b.release_date || ''));
    } else if (intent.isLatest) {
      movies = movies
        .filter((m) => m.release_date && m.release_date <= todayStr)
        .sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));
    } else if (intent.isTopRated) {
      movies = movies
        .filter((m) => (m.vote_count || 0) >= 20)
        .sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
    } else {
      movies.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    }
    return movies.slice(0, 6).map(enrichMovie);
  } catch {
    return [];
  }
}

async function searchMoviesByTitleStrict(rawTitle, langHint = null) {
  const title = String(rawTitle || '').trim();
  if (title.length < 2) return [];
  const qLow = title.toLowerCase();
  const wordRegex = new RegExp(`\\b${qLow.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');

  try {
    const [mRes, tvRes] = await Promise.all([
      tmdbFetch('/search/movie', { query: title, language: 'en-US', include_adult: 'false', page: 1 }).catch(() => ({ results: [] })),
      tmdbFetch('/search/tv', { query: title, language: 'en-US', include_adult: 'false', page: 1 }).catch(() => ({ results: [] })),
    ]);

    const combined = [
      ...(mRes.results || []).map((m) => ({ ...m, media_type: 'movie' })),
      ...(tvRes.results || []).map((t) => ({ ...t, media_type: 'tv' })),
    ];

    const seen = new Set();
    const matched = combined.filter((item) => {
      if (!item?.id || !item.poster_path) return false;
      const key = `${item.media_type}_${item.id}`;
      if (seen.has(key)) return false;
      const titles = [item.title, item.name, item.original_title, item.original_name]
        .filter(Boolean)
        .map((t) => String(t).trim());
      // Strict word-boundary match so "om" matches "Om" / "Om Shanti Om" / "Om Bheem Bush", NOT "Tom" or "Avengers"!
      const ok = titles.some((t) => t.toLowerCase() === qLow || wordRegex.test(t));
      if (ok) seen.add(key);
      return ok;
    });

    const scoreOf = (item) => {
      const titles = [item.title, item.name, item.original_title, item.original_name]
        .filter(Boolean)
        .map((t) => String(t).trim().toLowerCase());
      if (titles.some((t) => t === qLow)) return 4;
      if (titles.some((t) => t.startsWith(`${qLow} `) || t.startsWith(`${qLow}:`))) return 3;
      if (titles.some((t) => wordRegex.test(t))) return 2;
      return 0;
    };

    matched.sort((a, b) => {
      const sd = scoreOf(b) - scoreOf(a);
      if (sd !== 0) return sd;
      const la = langHint && a.original_language === langHint ? 1 : 0;
      const lb = langHint && b.original_language === langHint ? 1 : 0;
      if (lb !== la) return lb - la;
      return (b.popularity || 0) - (a.popularity || 0);
    });

    return matched.slice(0, 6).map(enrichMovie);
  } catch {
    return [];
  }
}

async function resolveTitleCard(title, langHint = null) {
  if (!title) return null;
  const strict = await searchMoviesByTitleStrict(title, langHint);
  if (strict.length) return strict[0];
  try {
    const data = await tmdbFetch('/search/movie', { query: title, language: 'en-US', page: 1 });
    const candidates = data.results || [];
    if (!candidates.length) return null;
    const pick =
      (langHint && candidates.find((c) => c.original_language === langHint && c.poster_path)) ||
      candidates.find((c) => c.poster_path) ||
      candidates[0];
    return pick ? enrichMovie(pick) : null;
  } catch {
    return null;
  }
}

async function resolveBoldTitles(reply, langHint = null) {
  const titles = [...reply.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1].trim()).slice(0, 6);
  if (!titles.length) return [];

  const movies = [];
  const seen = new Set();
  for (const t of titles) {
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    const pick = await resolveTitleCard(t, langHint);
    if (pick && !movies.some((m) => m.id === pick.id)) {
      movies.push(pick);
    }
  }
  return movies;
}

export async function aiChatResponse(message, history = [], userLang = null) {
  const todayStr = isoDate(new Date());

  // 1. Understand ANY natural-language query using Gemini planner (with instant regex fallback)
  const fallbackIntent = parseChatIntentFallback(message);
  const aiIntent = await planWithGemini(message, history, userLang);
  const intent = aiIntent || fallbackIntent;

  // 2. Fetch LIVE TMDB data matching the understood intent
  let liveMovies = [];
  if (intent.mode === 'title' && intent.referenceTitle) {
    liveMovies = await searchMoviesByTitleStrict(intent.referenceTitle, intent.lang || userLang);
  } else if (intent.mode === 'similar' && intent.referenceTitle) {
    liveMovies = await fetchSimilarMovies(intent.referenceTitle, intent.lang);
  } else if (intent.mode === 'person' && intent.personName) {
    liveMovies = await fetchPersonMovies(intent.personName, intent);
  } else if (intent.mode === 'discover') {
    const hasFilter = Boolean(
      intent.lang || intent.genres.length || intent.ott || intent.isUpcoming || intent.isLatest || intent.isTopRated || intent.year
    );
    if (hasFilter) {
      liveMovies = await discoverFromIntent(intent);
      if (!liveMovies.length && intent.isUpcoming) {
        liveMovies = await discoverFromIntent({ ...intent, lang: null, genres: [], ott: null });
      }
      if (!liveMovies.length && intent.ott) {
        liveMovies = await discoverFromIntent({ ...intent, ott: null });
      }
    } else {
      // No actual filter was extracted — treat as a strict title search instead of returning global Avengers!
      const stripped = fallbackIntent.referenceTitle || message.replace(/\b(movie|movies|film|films)\b/gi, '').trim();
      if (stripped.length >= 2) {
        liveMovies = await searchMoviesByTitleStrict(stripped, userLang);
      }
    }
  } else if (intent.mode === 'movie_qa' && intent.referenceTitle) {
    const card = await resolveTitleCard(intent.referenceTitle, intent.lang || userLang);
    if (card) liveMovies = [card];
  }

  // 3. Build clean conversation history (never starting with 'model' or duplicating message)
  const contents = [];
  for (const h of (Array.isArray(history) ? history : []).slice(-6)) {
    const t = String(h?.text || '').trim();
    if (!t) continue;
    contents.push({
      role: h.role === 'user' ? 'user' : 'model',
      parts: [{ text: t }],
    });
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  // 4. Ground Gemini on today's date + exact live TMDB results
  let systemInstruction = `${CHAT_SYSTEM}\nToday's date: ${todayStr}.`;
  if (userLang) systemInstruction += `\nUser's active app language code: ${userLang}.`;
  if (liveMovies.length && intent.mode !== 'movie_qa') {
    const liveList = liveMovies
      .map(
        (m, i) =>
          `${i + 1}. "${m.title || m.name}" (${m.release_date || m.first_air_date || 'TBA'}, lang: ${m.original_language || 'n/a'}, rating: ${m.vote_average ? Number(m.vote_average).toFixed(1) : 'TBA'})`
      )
      .join('\n');
    systemInstruction += `\n\nLIVE TMDB RESULTS (ONLY recommend from this exact list, wrap titles in **bold**, mention release dates if upcoming):\n${liveList}`;
  }

  const geminiReply = await callGemini({
    contents,
    systemInstruction,
    temperature: liveMovies.length && intent.mode !== 'movie_qa' ? 0.5 : 0.72,
    maxTokens: 340,
  }).catch(() => null);

  let reply = geminiReply || '';
  let movies = liveMovies;

  // Only attach bold-title movie cards or fallback searches when NOT in pure general conversation mode
  if (!movies.length && reply && intent.mode !== 'chat') {
    movies = await resolveBoldTitles(reply, intent.lang || userLang).catch(() => []);
  }

  // Final safety search fallback — strict title match FIRST (never hijack general chat!)
  if (!movies.length && intent.mode !== 'movie_qa' && intent.mode !== 'chat') {
    const cleaned = message
      .replace(/\b(suggest|me|some|best|top|good|great|movies?|films?|about|tell|show|list|give|in|of|for|the|watch|recommend|please|plz|naku|cheppu|kavali|manchi|lanti|bore|kodthundhi|undha)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length >= 2) {
      movies = await searchMoviesByTitleStrict(cleaned, intent.lang || userLang);
      if (!movies.length && cleaned.length >= 4) {
        const people = await searchPerson(cleaned);
        const exactPerson = people.find((p) => {
          const pn = (p.name || '').toLowerCase();
          return pn === cleaned.toLowerCase() || pn.startsWith(`${cleaned.toLowerCase()} `);
        });
        if (exactPerson) {
          movies = await fetchPersonMovies(exactPerson.name, intent);
        }
      }
    }
  }

  // Only fall back to trending when user explicitly asked for discovery (not general chat or specific title!)
  if (!movies.length && intent.mode === 'discover') {
    movies = (await (intent.lang ? getLangPopular(intent.lang) : getTrendingMovies()).catch(() => []))
      .filter((m) => m.poster_path)
      .slice(0, 5);
  }

  if (!reply && intent.mode === 'title') {
    reply = movies.length
      ? `Found **${movies.map((m) => m.title || m.name).slice(0, 4).join('**, **')}**! Tap any card below for details & trailer. 🎬`
      : `Sorry, "${intent.referenceTitle || message}" tho exact movie dorakaledhu. Spelling check chesi malli try cheyyandi! 🎬`;
  } else if (!reply && intent.mode === 'chat') {
    reply = "Hey! Nenu bagunnanu 😊 Em maatlaadukundham? Movies gurinchi kaakunda general chat kuda cheyyachu!";
  } else if (!reply && movies.length) {
    const labelParts = [];
    if (intent.isUpcoming) labelParts.push('upcoming high-hype');
    else if (intent.isTopRated) labelParts.push('best');
    else if (intent.isLatest) labelParts.push('latest');
    if (intent.genres.length) labelParts.push(intent.genres.map((g) => g.label).join(' & '));
    if (intent.langLabel) labelParts.push(intent.langLabel);
    labelParts.push(intent.isTV ? 'web series' : 'movies');
    if (intent.ottLabel) labelParts.push(`on ${intent.ottLabel}`);
    if (intent.year) labelParts.push(`(${intent.year})`);

    const names = movies
      .slice(0, 5)
      .map((m) => {
        const rd = m.release_date || m.first_air_date;
        return intent.isUpcoming && rd ? `**${m.title || m.name}** (${rd})` : `**${m.title || m.name}**`;
      })
      .join(', ');
    reply = `Here are live ${labelParts.join(' ')}: ${names}. Tap any card below for details & trailer! 🎬`;
  } else if (!reply) {
    reply =
      "I'm CineMantra AI! Ask me naturally in English, Tenglish, or Hindi — like 'naku bore kodthundhi manchi comedy movie cheppu', 'RRR lanti movies', or 'upcoming high hype movies'. 🎬";
  }

  return { reply, movies: movies.slice(0, 6) };
}

export async function aiReviewSummary(movieName, { releaseDate, status, tmdbRating }) {
  if (releaseDate && new Date(releaseDate) > new Date() && status !== 'Released') {
    return { unreleased: true };
  }
  const prompt = `Summarize audience and critic reception for the movie "${movieName}" (TMDB rating: ${tmdbRating || 'N/A'}).
Return ONLY valid JSON:
{
  "summary": "2-3 sentence overview",
  "overall_sentiment": "Positive" | "Mixed" | "Negative",
  "rating_estimate": 7.8,
  "pros": ["point 1", "point 2", "point 3"],
  "cons": ["point 1", "point 2"],
  "highlights": ["highlight 1", "highlight 2", "highlight 3"],
  "audience_verdict": "one crisp verdict sentence",
  "recommended_for": ["audience type 1", "audience type 2", "audience type 3"]
}`;
  const raw = await callGemini({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    temperature: 0.3,
    maxTokens: 500,
  });
  return parseJsonSafe(raw);
}

export async function aiRecommendForMovie(details, similar = []) {
  const candidates = similar.slice(0, 12).map((m) => ({
    id: m.id,
    title: m.title || m.name,
    year: (m.release_date || '').slice(0, 4),
    rating: m.vote_average,
  }));
  const prompt = `Given movie "${details.title}" (${(details.release_date || '').slice(0, 4)}), genres: ${(details.genres || []).map((g) => g.name).join(', ')}.
Pick up to 6 best matching movies from this list: ${JSON.stringify(candidates)}.
Return ONLY JSON:
{ "reason": "short intro sentence", "recommendations": [ { "movie_id": 123, "title": "...", "match_score": 92, "why": "one crisp line" } ] }`;

  const raw = await callGemini({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    temperature: 0.35,
    maxTokens: 600,
  });
  const parsed = parseJsonSafe(raw);
  if (!parsed?.recommendations) return null;

  const byId = new Map(similar.map((m) => [m.id, m]));
  parsed.recommendations = parsed.recommendations.map((r) => ({
    ...r,
    poster_url: byId.get(r.movie_id)?.poster_url || null,
  }));
  return parsed;
}

export async function aiCompareMovies(m1, m2, context = {}) {
  const { mood = '', userGenres = [], recommendedTitle = '' } = context;
  const tasteLine = userGenres.length
    ? `User's top watched/favorite genres on CineMantra: ${userGenres.map((g) => `${g.name} (${g.weight})`).join(', ')}.`
    : 'User has limited watch history yet.';
  const moodLine = mood && mood !== 'auto'
    ? `User's current mood: ${mood}.`
    : 'User wants a pick automatically matching their watch taste.';
  const pickHint = recommendedTitle
    ? `Based on genre match, strongly lean toward picking: "${recommendedTitle}" (explain clearly why it fits their taste/mood).`
    : '';

  const prompt = `You are CineMantra's personalized movie picker. Compare these two movies and pick ONE specifically for this user.
${tasteLine}
${moodLine}
${pickHint}

Movie 1: ${m1.title} (${(m1.release_date || '').slice(0, 4)}) — Rating: ${m1.vote_average}/10, Genres: ${(m1.genres || []).join(', ')}, Overview: ${m1.overview || ''}
Movie 2: ${m2.title} (${(m2.release_date || '').slice(0, 4)}) — Rating: ${m2.vote_average}/10, Genres: ${(m2.genres || []).join(', ')}, Overview: ${m2.overview || ''}

Keep analysis crisp (2-3 sentences). Give a one-sentence verdict starting with the picked winner's title explaining why it matches the user's mood/history.
Return JSON only: {"analysis": "...", "verdict": "..."}`;

  const raw = await callGemini({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    temperature: 0.35,
    maxTokens: 320,
  });
  return parseJsonSafe(raw);
}

export async function aiAnalyzeTaste(items) {
  const titles = items.slice(0, 20).map((i) => `${i.title} (${(i.release_date || '').slice(0, 4)}, rating ${i.rating})`);
  const prompt = `Analyze this user's movie watchlist taste: ${titles.join('; ')}.
Return ONLY JSON:
{
  "mood": "short vibe label",
  "taste_summary": "2 crisp sentences",
  "favorite_genres": ["Genre1", "Genre2"],
  "favorite_actors": [],
  "favorite_directors": [],
  "preferred_runtime": "e.g. 2h - 2h 30m",
  "preferred_years": "e.g. 2015-2025"
}`;
  const raw = await callGemini({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    temperature: 0.4,
    maxTokens: 400,
  });
  return parseJsonSafe(raw);
}
