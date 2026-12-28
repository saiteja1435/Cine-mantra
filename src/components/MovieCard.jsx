import { useNavigate } from 'react-router-dom';
import {
  PLACEHOLDER,
  formatRating,
  formatYear,
  posterURL,
  trackGenres,
  cacheMovieForOffline,
} from '../utils/constants';
import { useApp } from '../context/AppContext';
import { PlayIcon, PlusIcon, HeartIcon, CompareIcon, StarIcon } from './Icons';

export function MovieCardSkeleton() {
  return (
    <div className="ref-card">
      <div className="ref-card-poster-wrap skeleton" />
      <div className="ref-card-info">
        <div className="card-title-skel skeleton" style={{ height: 13, width: '80%', borderRadius: 4 }} />
        <div className="card-genre-skel skeleton" style={{ height: 10, width: '55%', borderRadius: 4, marginTop: 6 }} />
      </div>
    </div>
  );
}

const OTT_COLORS = {
  netflix: '#e50914',
  prime: '#00a8e1',
  'prime video': '#00a8e1',
  hotstar: '#1f80e0',
  aha: '#ff6b00',
  zee5: '#8b2fc9',
  sonyliv: '#ff4500',
  jiohotstar: '#1f80e0',
};

function getOttColor(name, fallback) {
  if (!name) return fallback || '#ff1744';
  const low = name.toLowerCase();
  for (const [k, v] of Object.entries(OTT_COLORS)) {
    if (low.includes(k)) return v;
  }
  return fallback || '#2563eb';
}

export default function MovieCard({
  movie,
  isTV = false,
  isDbItem = false,
  ottProvider = null,
  showCompare = true,
  rank = null,
}) {
  const navigate = useNavigate();
  const { pickCompareMovie, wlMap, toggleWatchlistCard, toggleFavoriteCard } = useApp();

  const id = isDbItem ? movie.movie_id : movie.id;
  const wlEntry = wlMap?.get(Number(id));
  const inWatchlist = Boolean(wlEntry);
  const isFav = Boolean(wlEntry?.favorite);
  const title = movie.title || movie.name || 'Untitled';
  const posterSrc = posterURL(movie);
  const year = formatYear(movie.release_date || movie.first_air_date);
  const rating = formatRating(movie.vote_average ?? movie.rating);
  const typeLabel = isTV ? 'Series' : 'Movie';

  const handleClick = () => {
    if (!isDbItem) {
      trackGenres(movie.genre_ids || []);
      cacheMovieForOffline(movie);
    }
    navigate(isTV ? `/webseries/${id}` : `/movie/${id}`);
  };

  return (
    <div
      className={`ref-card${rank ? ' ref-card-ranked' : ''}`}
      data-movie-id={id}
      onClick={handleClick}
    >
      {rank !== null && (
        <span className={`ref-rank-num${rank >= 10 ? ' is-double' : ''}`}>{rank}</span>
      )}

      <div className="ref-card-poster-wrap">
        <img
          src={posterSrc}
          alt={title}
          loading={rank && rank <= 5 ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={rank && rank <= 3 ? 'high' : 'auto'}
          onError={(e) => {
            if (e.currentTarget.dataset.fallback) return;
            e.currentTarget.dataset.fallback = '1';
            e.currentTarget.src = PLACEHOLDER;
          }}
        />

        <span className="ref-card-rating">
          <StarIcon size={10} color="#090b14" /> {rating}
        </span>

        {ottProvider?.name && (
          <span
            className="ref-card-ott"
            style={{ background: getOttColor(ottProvider.name, ottProvider.color) }}
          >
            {ottProvider.name}
          </span>
        )}

        <div className="ref-card-hover">
          <button
            className="ref-card-play"
            aria-label="Play"
            onClick={(e) => {
              e.stopPropagation();
              handleClick();
            }}
          >
            <PlayIcon />
          </button>
          {!isDbItem && (
            <div className="ref-card-actions">
              <button
                className={inWatchlist ? 'active-wl' : ''}
                aria-label={inWatchlist ? 'Remove from Watchlist' : 'Add to Watchlist'}
                title={inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleWatchlistCard(movie);
                }}
              >
                {inWatchlist ? <span style={{ fontSize: '0.8rem', fontWeight: 900 }}>✓</span> : <PlusIcon size={14} />}
              </button>
              <button
                className={isFav ? 'active-fav' : ''}
                aria-label={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
                title={isFav ? 'Favorited' : 'Add to Favorites'}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavoriteCard(movie);
                }}
              >
                <HeartIcon size={14} filled={isFav} />
              </button>
              {showCompare && !isTV && (
                <button
                  aria-label="Compare"
                  title="Compare"
                  onClick={(e) => {
                    e.stopPropagation();
                    pickCompareMovie(movie);
                  }}
                >
                  <CompareIcon size={14} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="ref-card-info">
        <h3 className="ref-card-title">{title}</h3>
        <div className="ref-card-meta">
          <span className="ref-card-type">{typeLabel}</span> • {year} •
        </div>
        {ottProvider?.name ? (
          <div className="ref-card-stream">Streams on {ottProvider.name}</div>
        ) : (
          <div className="ref-card-stream">
            {isDbItem && movie.favorite
              ? '♥ Favorite'
              : isDbItem && movie.watched
                ? '✓ Watched'
                : 'Watch on CineMantra'}
          </div>
        )}
      </div>
    </div>
  );
}
