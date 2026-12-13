import { Link } from 'react-router-dom';
import { socialApi } from '../../api/social.api.js';
import { timeAgo } from '../../utils/dates.js';
import Avatar from './Avatar.jsx';
import { notificationLink, notificationText } from './notificationText.js';

/** One notification: who, what, when, and the memory it's about. */
export default function NotificationItem({ notification: n, me }) {
  return (
    <Link to={notificationLink(n)} className={`row notification${n.read ? '' : ' unread'}`}>
      <Avatar profile={n.actor} size="sm" />
      <span className="body">
        <span className="notification-text">
          <b>{n.actor.displayName}</b> {notificationText(n, me)}
        </span>
        <span className="sub">{timeAgo(n.createdAt)}</span>
      </span>
      {n.memory?.coverPhotoId && (
        <img className="notification-thumb" src={socialApi.photoUrl(n.memory.coverPhotoId)} alt="" />
      )}
    </Link>
  );
}
