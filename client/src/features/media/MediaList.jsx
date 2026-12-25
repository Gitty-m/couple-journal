import { mediaApi } from '../../api/media.api.js';

/**
 * A memory's recordings and videos, each with the browser's own player. In its form, `onRemove` adds a button to take
 * one out, and `onRetry` one to send again what didn't get to the server (useMediaField).
 */
export default function MediaList({ media = [], onRemove, onRetry }) {
  if (media.length === 0) return null;
  return (
    <ul className="media-list">
      {media.map((item, i) => {
        const src = item.id ? mediaApi.fileUrl(item) : item.previewUrl;
        return (
          <li key={item.key ?? item.id}>
            {item.kind === 'video' ? (
              <video controls playsInline preload="metadata" src={src} aria-label={`סרטון ${i + 1}`} />
            ) : (
              <audio controls preload="metadata" src={src} aria-label={`הקלטה ${i + 1}`} />
            )}
            {item.status === 'failed' && (
              <button type="button" className="btn small" onClick={() => onRetry(item)}>
                לא עלתה, לנסות שוב
              </button>
            )}
            {onRemove && (
              <button type="button" className="btn small ghost" onClick={() => onRemove(item)}>
                הסרת {item.kind === 'video' ? 'הסרטון' : 'ההקלטה'}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
