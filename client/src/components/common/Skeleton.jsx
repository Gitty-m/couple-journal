const COUNT = { rows: 4, cards: 3, page: 1 };

/**
 * The shape of what is being loaded: `rows` of a list, `cards` of memories, or one large block (`page`). It comes up only
 * after a moment, so what loads quickly doesn't flicker.
 */
export default function Skeleton({ shape = 'rows' }) {
  const className = { rows: 'list', cards: 'timeline', page: '' }[shape];
  return (
    <div className={`skeletons ${className}`} role="status" aria-label="טוען">
      {Array.from({ length: COUNT[shape] }, (_, i) => (
        <span key={i} className={`skeleton skeleton-${shape}`} />
      ))}
    </div>
  );
}
