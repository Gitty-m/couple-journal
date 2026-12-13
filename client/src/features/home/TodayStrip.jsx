import { Link } from 'react-router-dom';
import { photosApi } from '../../api/photos.api.js';
import Icon from '../../components/common/Icon.jsx';
import { agoLabel, memoryOfTheDay } from '../../utils/onThisDay.js';

/** One slim row on the home page: a memory from this day in the past. Nothing on a day without one. */
export default function TodayStrip({ memories }) {
  const found = memoryOfTheDay(memories ?? []);
  if (!found) return null;
  const { memory, ago } = found;

  return (
    <Link to={`/memories/${memory.id}`} className="row today-strip">
      <MemoryPicture memory={memory} />
      <span className="body">
        <span className="sub">{agoLabel(ago)}</span>
        <span className="title">{memory.title}</span>
      </span>
      <Icon name="chevron-left" size={18} className="chevron" />
    </Link>
  );
}

function MemoryPicture({ memory }) {
  const [cover] = memory.photos ?? [];
  if (cover) return <img className="today-strip-picture" src={photosApi.fileUrl(cover, 'thumb')} alt="" />;
  return (
    <span className="badge" aria-hidden="true">
      {memory.mood || <Icon name="heart" size={26} />}
    </span>
  );
}
