import { enrichMovie, tmdbFetch, getLangPopular, getTrendingMovies, searchPerson } from './tmdb.js';

const MODELS = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-flash-8b'];

export async function callGemini({ contents, systemInstruction, temperature = 0.5, maxTokens = 500 }) {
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
        signal: AbortSignal.timeout(12000),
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

const CHAT_SYSTEM = `You are CineMantra AI, a cinema-only assistant for the CineMantra app.
You ONLY answer questions about movies, web series, actors, directors, and cinema.
- Match the user's language style (Tenglish if they write Tenglish/Telugu, English if English, Hindi if Hindi).
- Keep replies under 130 words and wrap EVERY movie title in **bold**.
- CRITICAL: When LIVE TMDB DATA is provided, ONLY recommend movies from that live list with their real release dates/ratings. Do NOT replace them with older movies from memory.
- If non-cinema, politely redirect to movies.`;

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
  { regex: /\b(action|fight|mass|stunt|superhero)\b/i, id: 28, label: 'Action' },
  { regex: /\b(comedy|funny|laugh|humor|hilarious)\b/i, id: 35, label: 'Comedy' },
  { regex: /\b(horror|scary|ghost|spooky|slasher|bhoot)\b/i, id: 27, label: 'Horror' },
  { regex: /\b(romance|romantic|love story|love)\b/i, id: 10749, label: 'Romantic' },
  { regex: /\b(thriller|suspense|mystery|mind.?bend|twist)\b/i, id: 53, label: 'Thriller' },
  { regex: /\b(crime|gangster|mafia|detective|heist)\b/i, id: 80, label: 'Crime' },
  { regex: /\b(sci[- ]?fi|science fiction|space|time travel|alien|cyber)\b/i, id: 878, label: 'Sci-Fi' },
  { regex: /\b(drama|emotional|feel.?good|heart.?touching)\b/i, id: 18, label: 'Drama' },
  { regex: /\b(family|kids|wholesome)\b/i, id: 10751, label: 'Family' },
  { regex: /\b(adventure|epic|quest)\b/i, id: 12, label: 'Adventure' },
  { regex: /\b(fantasy|magic|mytholog)\b/i, id: 14, label: 'Fantasy' },
  { regex: /\b(animation|animated|cartoon|anime)\b/i, id: 16, label: 'Animation' },
  { regex: /\b(war|military|soldier|army)\b/i, id: 10752, label: 'War' },
  { regex: /\b(history|historical|period|biopic)\b/i, id: 36, label: 'Historical' },
];

function parseChatIntent(message) {
  const qLow = String(message || '').trim().toLowerCase();
  const currentYear = new Date().getFullYear();
  const langMatch = LANG_PATTERNS.find((l) => l.regex.test(qLow)) || null;
  const matchedGenres = GENRE_PATTERNS.filter((g) => g.regex.test(qLow));
  const yearMatch = qLow.match(/\b(19\d\d|20[0-3]\d)\b/);
  const explicitYear = yearMatch ? Number(yearMatch[1]) : null;
  const isUpcoming =
    /\b(up+com+ing|coming ?soon|high ?hype|hyped|hype|anticipat\w*|awaited|unreleased|releasing ?soon|next ?releases?|future|to ?be ?released|next ?year|pan ?india ?upcoming|big ?releases?)\b/i.test(
      qLow
    ) || Boolean(explicitYear && explicitYear > currentYear);
  const isTopRated = /\b(best|top|top.?rated|highest|greatest|masterpiece|must.?watch)\b/i.test(qLow);
  const isLatest = !isUpcoming && /\b(latest|new|recent|current|trending|this ?year|in theat(?:er|re)s?|now ?playing|now)\b/i.test(qLow);
  const isTV = /\b(web ?series|series|tv ?shows?|shows?)\b/i.test(qLow);

  return {
    lang: langMatch?.code || null,
    langLabel: langMatch?.label || null,
    genres: matchedGenres,
    isUpcoming,
    isTopRated,
    isLatest,
    year: explicitYear ? String(explicitYear) : null,
    isTV,
  };
}

function isoDate(d) {
  return d.toISOString().slice(0, 10);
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

  if (intent.isUpcoming) {
    // Strictly future releases from tomorrow onward (live TMDB upcoming)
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
      params['vote_count.gte'] = intent.lang === 'en' || !intent.lang ? '500' : '50';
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
      // Strictly keep ONLY unreleased future movies with valid future dates
      results = results
        .filter((m) => {
          const rd = m.release_date || m.first_air_date || '';
          return rd && rd >= tomorrowStr;
        })
        .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    }

    if (results.length < 3 && params['vote_count.gte']) {
      params['vote_count.gte'] = '15';
      const retry = await tmdbFetch(endpoint, params);
      results = (retry.results || []).filter((m) => m.poster_path);
    }

    return results.slice(0, 6).map(enrichMovie);
  } catch (e) {
    console.warn('[AIChat] discoverFromIntent error:', e.message);
    return [];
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
    try {
      const data = await tmdbFetch('/search/movie', { query: t, language: 'en-US', page: 1 });
      const candidates = data.results || [];
      if (!candidates.length) continue;
      const pick =
        (langHint && candidates.find((c) => c.original_language === langHint && c.poster_path)) ||
        candidates.find((c) => c.poster_path) ||
        candidates[0];
      if (pick && !movies.some((m) => m.id === pick.id)) {
        movies.push(enrichMovie(pick));
      }
    } catch {
      // ignore
    }
  }
  return movies;
}

export async function aiChatResponse(message, history = [], userLang = null) {
  const intent = parseChatIntent(message);
  const hasDiscoverIntent = Boolean(
    intent.lang || intent.genres.length || intent.isUpcoming || intent.isTopRated || intent.isLatest || intent.year
  );
  const todayStr = isoDate(new Date());

  // 1. Fetch LIVE TMDB results FIRST (RAG grounding — prevents stale/old movie replies!)
  let discoveredMovies = hasDiscoverIntent ? await discoverFromIntent(intent) : [];

  // Fallback to current trending if no specific intent matched
  if (hasDiscoverIntent && !discoveredMovies.length && intent.isUpcoming) {
    // Broaden upcoming query without language constraint if narrow language had 0 future hits
    discoveredMovies = await discoverFromIntent({ ...intent, lang: null, genres: [] });
  }

  // Build clean history WITHOUT duplicating the current message and without starting with 'model'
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

  // Inject TODAY's date + LIVE TMDB catalog into system instruction so Gemini NEVER hallucinates old movies
  let systemInstruction = `${CHAT_SYSTEM}\nToday's date: ${todayStr}.`;
  if (userLang) {
    systemInstruction += `\nUser's selected app language code: ${userLang}.`;
  }
  if (discoveredMovies.length) {
    const liveList = discoveredMovies
      .map(
        (m, i) =>
          `${i + 1}. "${m.title || m.name}" (${m.release_date || m.first_air_date || 'TBA'}, lang: ${m.original_language || 'n/a'}, rating: ${m.vote_average ? Number(m.vote_average).toFixed(1) : 'TBA'})`
      )
      .join('\n');
    systemInstruction += `\n\nLIVE TMDB RESULTS (use ONLY these movies, wrap titles in **bold**, mention release dates if upcoming):\n${liveList}`;
  }

  const geminiReply = await callGemini({
    contents,
    systemInstruction,
    temperature: discoveredMovies.length ? 0.45 : 0.7,
    maxTokens: 320,
  }).catch(() => null);

  let reply = geminiReply || '';
  let movies = [];

  // Always prefer LIVE TMDB discovered movies directly so cards are 100% live & accurate
  if (discoveredMovies.length) {
    movies = discoveredMovies;
  } else if (reply) {
    movies = await resolveBoldTitles(reply, intent.lang || userLang).catch(() => []);
  }

  if (!movies.length) {
    const cleaned = message
      .replace(/\b(suggest|me|some|best|top|good|great|movies?|films?|about|tell|show|list|give|in|of|for|the|watch|recommend|please|plz|naku|cheppu|kavali|manchi)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length >= 3) {
      try {
        const people = await searchPerson(cleaned);
        if (people.length && people[0].name?.toLowerCase().includes(cleaned.toLowerCase().split(' ')[0])) {
          const credits = await tmdbFetch(`/person/${people[0].id}/movie_credits`).catch(() => ({ cast: [] }));
          movies = (credits.cast || [])
            .filter((m) => m.poster_path)
            .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
            .slice(0, 6)
            .map(enrichMovie);
        }
      } catch {
        // ignore
      }

      if (!movies.length) {
        try {
          const direct = await tmdbFetch('/search/movie', { query: cleaned, language: 'en-US', page: 1 });
          movies = (direct.results || []).filter((m) => m.poster_path).slice(0, 6).map(enrichMovie);
        } catch {
          // ignore
        }
      }
    }
  }

  if (!movies.length) {
    movies = (await (intent.lang ? getLangPopular(intent.lang) : getTrendingMovies()).catch(() => []))
      .filter((m) => m.poster_path)
      .slice(0, 5);
  }

  if (!reply && movies.length) {
    const labelParts = [];
    if (intent.isUpcoming) labelParts.push('upcoming high-hype');
    else if (intent.isTopRated) labelParts.push('best');
    else if (intent.isLatest) labelParts.push('latest');
    if (intent.genres.length) labelParts.push(intent.genres.map((g) => g.label).join(' & '));
    if (intent.langLabel) labelParts.push(intent.langLabel);
    labelParts.push(intent.isTV ? 'web series' : 'movies');
    if (intent.year) labelParts.push(`(${intent.year})`);

    const names = movies
      .slice(0, 5)
      .map((m) => {
        const rd = m.release_date || m.first_air_date;
        return intent.isUpcoming && rd ? `**${m.title || m.name}** (${rd})` : `**${m.title || m.name}**`;
      })
      .join(', ');
    reply = `Here are live ${labelParts.join(' ')} from TMDB: ${names}. Tap any card below for details & trailer! 🎬`;
  } else if (!reply) {
    reply = "I'm CineMantra AI! Try asking: 'upcoming high hype movies', 'latest Telugu movies', or 'best action movies in Hollywood'. 🎬";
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

export async function aiCompareMovies(m1, m2) {
  const prompt = `Compare these two movies briefly (3-4 sentences). Focus on rating, genre, audience appeal, and which to watch first. End with a one-sentence verdict starting with the winner's title.

Movie 1: ${m1.title} (${(m1.release_date || '').slice(0, 4)}) — Rating: ${m1.vote_average}/10, Genres: ${(m1.genres || []).join(', ')}, Overview: ${m1.overview || ''}
Movie 2: ${m2.title} (${(m2.release_date || '').slice(0, 4)}) — Rating: ${m2.vote_average}/10, Genres: ${(m2.genres || []).join(', ')}, Overview: ${m2.overview || ''}

Return JSON only: {"analysis": "...", "verdict": "..."}`;

  const raw = await callGemini({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    temperature: 0.3,
    maxTokens: 350,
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
