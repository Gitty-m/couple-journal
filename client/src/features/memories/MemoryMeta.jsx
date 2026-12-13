import { useSpace } from '../../context/SpaceContext.jsx';
import { formatDate } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';

/** Under a memory's title: when, where, whose it is, and how it was (without photos the mood is shown large instead). */
export default function MemoryMeta({ memory }) {
  const label = useSpace().itemLabel(memory);
  return (
    <p className="memory-view-meta">
      <span>{formatDate(memory.date)}</span>
      {memory.place && (
        <span>
          <Icon name="map-pin" size={15} />
          {memory.place}
        </span>
      )}
      {label && <span>{label}</span>}
      {memory.photos.length > 0 && memory.mood && <span className="memory-view-mood">{memory.mood}</span>}
    </p>
  );
}
