import { MEMORY_VISIBILITY } from '../../constants/visibility.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { formatDate } from '../../utils/dates.js';
import PhotoThumbs from '../photos/PhotoThumbs.jsx';

/** A memory in the journal. Tapping the card opens it (`onClick`); tapping a photo shows the photos large. */
export default function MemoryCard({ memory, onClick }) {
  const label = useSpace().itemLabel(memory);
  const visibility = MEMORY_VISIBILITY[memory.visibility ?? 'private'];
  const shared = memory.visibility && memory.visibility !== 'private';

  return (
    <article className="card memory">
      <button type="button" className="memory-open" onClick={onClick}>
        <span className="date">
          {memory.mood} {formatDate(memory.date)}
          {memory.place && ` · 📍 ${memory.place}`}
          {label && ` · ${label}`}
        </span>
        <span className="title">{memory.title}</span>
        {memory.text && <span className="text">{memory.text}</span>}
      </button>
      <PhotoThumbs photos={memory.photos} zoomable caption={memory.title} />
      <span className={`memory-social${shared ? ' shared' : ''}`}>
        <span title={visibility.label}>
          {visibility.emoji} {visibility.label}
        </span>
        {shared && (
          <span>
            ❤️ {memory.likeCount ?? 0} · 💬 {memory.commentCount ?? 0}
          </span>
        )}
      </span>
    </article>
  );
}
