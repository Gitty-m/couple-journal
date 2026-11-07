import { Link } from 'react-router-dom';
import { timeAgo } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import Avatar from './Avatar.jsx';
import ProfileName from './ProfileName.jsx';

// An @handle at the start or after a space (so an email address isn't one).
const MENTION = /(^|\s)@([a-z0-9._]{3,30})/gi;

/** The text with its @handles linked to their profiles. */
function withMentions(text) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(MENTION)) {
    const handle = match[2].replace(/[._]+$/, ''); // a handle never ends with "." or "_": that's punctuation
    const start = match.index + match[1].length;
    parts.push(
      text.slice(last, start),
      <Link key={start} to={`/u/${handle.toLowerCase()}`} className="mention">
        @{handle}
      </Link>,
    );
    last = start + 1 + handle.length;
  }
  parts.push(text.slice(last));
  return parts;
}

/**
 * One comment: who wrote it and when, its likes, and like / reply / delete for the signed in.
 * Its replies and the reply box come in as children, under it.
 */
export default function CommentItem({ comment, signedIn, onLike, onReply, onDelete, children }) {
  const liked = comment.likedByMe;
  return (
    <li className="comment">
      <Avatar profile={comment.author} size="xs" />
      <div className="comment-main">
        <div className="comment-body">
          <div className="comment-head">
            <ProfileName profile={comment.author} />
            <span className="post-meta">{timeAgo(comment.createdAt)}</span>
          </div>
          <p>{withMentions(comment.text)}</p>
        </div>
        <div className="comment-actions">
          <button
            type="button"
            className={liked ? 'liked' : undefined}
            aria-pressed={liked}
            aria-label={liked ? 'ביטול לייק לתגובה' : 'לייק לתגובה'}
            onClick={onLike}
          >
            <Icon name="heart" size={14} filled={liked} />
            {comment.likeCount > 0 && <span className="like-count">{comment.likeCount}</span>}
          </button>
          {signedIn && (
            <button type="button" onClick={onReply}>
              השבה
            </button>
          )}
          {signedIn && comment.canDelete && (
            <button type="button" onClick={onDelete}>
              מחיקה
            </button>
          )}
        </div>
        {children}
      </div>
    </li>
  );
}
