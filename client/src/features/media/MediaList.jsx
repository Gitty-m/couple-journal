import { mediaApi } from '../../api/media.api.js';

/** A memory's recordings and videos, each with the browser's own player. `onRemove` adds a button to take one out. */
export default function MediaList({ media = [], onRemove }) {
  if (media.length === 0) return null;
  return (
    <ul className="media-list">
      {media.map((item, i) => (
        <li key={item.id}>
          {item.kind === 'video' ? (
            <video controls playsInline preload="metadata" src={mediaApi.fileUrl(item)} aria-label={`סרטון ${i + 1}`} />
          ) : (
            <audio controls preload="metadata" src={mediaApi.fileUrl(item)} aria-label={`הקלטה ${i + 1}`} />
          )}
          {onRemove && (
            <button type="button" className="btn small ghost" onClick={() => onRemove(item)}>
              הסרת {item.kind === 'video' ? 'הסרטון' : 'ההקלטה'}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
