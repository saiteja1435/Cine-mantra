import { useRef } from 'react';
import { Link } from 'react-router-dom';
import MovieCard, { MovieCardSkeleton } from './MovieCard';
import { ChevronLeftIcon, ChevronRightIcon } from './Icons';

export default function HorizontalRow({
  id,
  title,
  tag = null,
  movies = [],
  loading = false,
  error = '',
  ottProviders = {},
  isTV = false,
  isDbItem = false,
  viewAllTo = null,
  skeletonCount = 8,
  hideIfEmpty = false,
  ranked = false,
}) {
  const rowRef = useRef(null);

  if (hideIfEmpty && !loading && !movies.length) return null;

  const scrollBy = (delta) => {
    rowRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <section className="ref-row" id={id}>
      <div className="ref-row-header">
        <div className="ref-row-title-wrap">
          <span className="ref-row-bar" />
          <h2 className="ref-row-title">{title}</h2>
          {tag && <span className="ref-row-tag">{tag}</span>}
        </div>
        {viewAllTo && (
          <Link to={viewAllTo} className="ref-view-all">
            View All <ChevronRightIcon size={14} />
          </Link>
        )}
      </div>

      <div className="cards-scroll-wrapper">
        <button className="scroll-btn scroll-left" aria-label="Scroll left" onClick={() => scrollBy(-520)}>
          <ChevronLeftIcon />
        </button>

        <div className={`cards-row${ranked ? ' is-ranked' : ''}`} ref={rowRef}>
          {loading &&
            Array.from({ length: skeletonCount }).map((_, idx) => <MovieCardSkeleton key={idx} />)}

          {!loading && error && (
            <p style={{ color: 'var(--text-muted)', padding: '1rem', fontSize: '0.85rem' }}>{error}</p>
          )}

          {!loading && !error && !movies.length && (
            <p style={{ color: 'var(--text-muted)', padding: '1rem', fontSize: '0.85rem' }}>
              Nothing to show right now.
            </p>
          )}

          {!loading &&
            !error &&
            movies.map((m, idx) => (
              <MovieCard
                key={`${isDbItem ? m.movie_id : m.id}`}
                movie={m}
                isTV={isTV}
                isDbItem={isDbItem}
                ottProvider={ottProviders[String(m.id)] || null}
                rank={ranked ? idx + 1 : null}
              />
            ))}
        </div>

        <button className="scroll-btn scroll-right" aria-label="Scroll right" onClick={() => scrollBy(520)}>
          <ChevronRightIcon />
        </button>
      </div>
    </section>
  );
}
