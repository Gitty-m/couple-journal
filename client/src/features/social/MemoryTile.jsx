import { Link } from 'react-router-dom';
import { socialApi } from '../../api/social.api.js';
import Icon from '../../components/common/Icon.jsx';

/** A memory in a profile's grid: its first photo (or its mood), its title, and how many liked it. */
export default function MemoryTile({ memory }) {
  const cover = memory.photos[0];
  return (
    <Link to={`/m/${memory.id}`} className="memory-tile">
      {cover ? (
        <img src={socialApi.photoUrl(cover.id)} alt="" loading="lazy" />
      ) : (
        <span className="memory-tile-mood" aria-hidden="true">
          {memory.mood}
        </span>
      )}
      <span className="memory-tile-info">
        <span className="memory-tile-title">{memory.title}</span>
        <span>
          <Icon name="heart" size={12} filled /> {memory.likeCount} · <Icon name="message" size={12} filled />{' '}
          {memory.commentCount}
        </span>
      </span>
      {memory.photos.length > 1 && (
        <span className="memory-tile-many" aria-label={`${memory.photos.length} תמונות`}>
          <Icon name="copy" size={16} />
        </span>
      )}
    </Link>
  );
}
