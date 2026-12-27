import { mediaApi } from '../../api/media.api.js';

/** The same file would be refused again: only what the way there stopped is worth another try. */
const canRetry = (error) => !error?.status || error.status >= 500 || error.status === 429;

/** On its way to the server: how much of it is there. */
function Sending({ item }) {
  const percent = Math.floor((item.sent ?? 0) * 100);
  return (
    <span className="media-sending">
      <progress max="100" value={percent} aria-label={item.kind === 'video' ? 'העלאת הסרטון' : 'העלאת ההקלטה'} />
      <span className="muted">{percent < 100 ? `מעלה ${percent}%` : 'עוד רגע נשמר…'}</span>
    </span>
  );
}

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
            {item.status === 'uploading' && <Sending item={item} />}
            {item.status === 'failed' && canRetry(item.error) && (
              <button type="button" className="btn small" onClick={() => onRetry(item)}>
                {item.kind === 'video' ? 'לא עלה, לנסות שוב' : 'לא עלתה, לנסות שוב'}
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
