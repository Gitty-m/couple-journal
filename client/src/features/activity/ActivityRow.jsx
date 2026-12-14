import { Link } from 'react-router-dom';
import { socialApi } from '../../api/social.api.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { formatDate, timeAgo } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import BookmarkButton from './BookmarkButton.jsx';

/** A memory in one of the user's own lists: whose it is, and when they viewed, liked, shared or saved it. */
export default function ActivityRow({ item, withBookmark }) {
  const { currentSpace } = useSpace();
  // Our own opens in the journal, if this is one that lists it; anything else on its shared page.
  const isHere = item.spaceId && (currentSpace.type === 'personal' || item.spaceId === currentSpace.id);

  return (
    <div className="row activity-row">
      {item.coverPhotoId ? (
        <img className="notification-thumb" src={socialApi.photoUrl(item.coverPhotoId)} alt="" />
      ) : (
        <span className="badge" aria-hidden="true">
          {item.mood}
        </span>
      )}
      <Link to={isHere ? `/memories/${item.id}` : `/m/${item.id}`} className="body activity-open">
        <span className="title">{item.title}</span>
        <span className="sub">{item.profile?.displayName ?? (item.place || formatDate(item.date))}</span>
      </Link>
      <span className="activity-when">{timeAgo(item.at)}</span>
      {withBookmark ? (
        <BookmarkButton memory={item} isSaved />
      ) : (
        <Icon name="chevron-left" size={18} className="chevron" />
      )}
    </div>
  );
}
