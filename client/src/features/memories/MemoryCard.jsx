import { Link } from 'react-router-dom';
import { MEMORY_VISIBILITY } from '../../constants/visibility.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { formatDate } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import BookmarkButton from '../activity/BookmarkButton.jsx';
import { auroraOf } from '../motion/aurora.js';
import MediaMark from '../media/MediaMark.jsx';
import PhotoThumbs from '../photos/PhotoThumbs.jsx';

/** A memory in the journal, as a page: its photos as a collage, then the story. Tapping it opens it to read; a photo shows large.
 * Memories are private unless it says otherwise. */
export default function MemoryCard({ memory }) {
  const label = useSpace().itemLabel(memory);
  const visibility = MEMORY_VISIBILITY[memory.visibility ?? 'private'];
  const shared = memory.visibility && memory.visibility !== 'private';

  return (
    <article className="card memory">
      {memory.photos?.length > 0 ? (
        <PhotoThumbs photos={memory.photos} layout="mosaic" max={3} zoomable caption={memory.title} />
      ) : (
        <div className={`memory-cover ${auroraOf(memory.id)}`} aria-hidden="true">
          <span className="memory-cover-mood">{memory.mood || <Icon name="heart" size={20} />}</span>
        </div>
      )}
      <div className="memory-body">
        <Link to={`/memories/${memory.id}`} state={{ fromList: true }} className="memory-open">
          <span className="date">
            <span>{formatDate(memory.date)}</span>
            {memory.place && (
              <span>
                <Icon name="map-pin" size={13} />
                {memory.place}
              </span>
            )}
            {label && <span>{label}</span>}
            <MediaMark media={memory.media} />
          </span>
          <span className="title">
            {memory.title}
            {memory.mood && <span className="mood">{memory.mood}</span>}
          </span>
          {memory.text && <span className="text">{memory.text}</span>}
        </Link>
        <BookmarkButton memory={memory} isSaved={memory.savedByMe} />
      </div>
      {shared && (
        <span className="memory-social">
          <span className="vis" title={visibility.label}>
            <Icon name={visibility.icon} size={14} />
            {visibility.label}
          </span>
          <span>
            <Icon name="heart" size={14} /> {memory.likeCount ?? 0}
            <Icon name="message" size={14} /> {memory.commentCount ?? 0}
          </span>
        </span>
      )}
    </article>
  );
}
