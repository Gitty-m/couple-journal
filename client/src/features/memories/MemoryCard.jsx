import { MEMORY_VISIBILITY } from '../../constants/visibility.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { formatDate } from '../../utils/dates.js';
import PhotoThumbs from '../photos/PhotoThumbs.jsx';

export default function MemoryCard({ memory, onClick }) {
  const label = useSpace().itemLabel(memory);
  const visibility = MEMORY_VISIBILITY[memory.visibility ?? 'private'];
  const shared = memory.visibility && memory.visibility !== 'private';

  return (
    <button type="button" className="card memory" onClick={onClick}>
      <span className="date">
        {memory.mood} {formatDate(memory.date)}
        {memory.place && ` · 📍 ${memory.place}`}
        {label && ` · ${label}`}
      </span>
      <span className="title">{memory.title}</span>
      {memory.text && <span className="text">{memory.text}</span>}
      <PhotoThumbs photos={memory.photos} />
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
    </button>
  );
}
