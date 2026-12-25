import { Link } from 'react-router-dom';
import { timeAgo } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import Avatar, { asWriter } from './Avatar.jsx';
import HiddenNote from './HiddenNote.jsx';
import ProfileName from './ProfileName.jsx';
import ReportButton from './ReportButton.jsx';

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
 * One comment: who wrote it and when, its likes, and like / reply / delete / report for the signed in.
 * Its replies and the reply box come in as children, under it. `betweenUs`: others see the memory, but not this comment.
 */
export default function CommentItem({ comment, betweenUs, signedIn, onLike, onReply, onDelete, onBlocked, children }) {
  const liked = comment.likedByMe;
  return (
    <li className="comment">
      <Avatar profile={comment.writer ? asWriter(comment.author, comment.writer) : comment.author} size="xs" />
      <div className="comment-main">
        <div className="comment-body">
          <div className="comment-head">
            {/* Between the two of them, the one who wrote it; to anyone else, their journal's profile */}
            {comment.writer ? (
              <span className="profile-name">
                <span className="pn-name">{comment.writer.name || (comment.writer.isMe ? 'אני' : 'בן/בת הזוג')}</span>
              </span>
            ) : (
              <ProfileName profile={comment.author} />
            )}
            <span className="post-meta">{timeAgo(comment.createdAt)}</span>
          </div>
          <p>{withMentions(comment.text)}</p>
          {comment.hidden && <HiddenNote />}
          {betweenUs && <p className="muted small-note">נכתבה כשהחוויה הייתה פרטית, ורק אתם רואים אותה.</p>}
        </div>
        <div className="comment-actions">
          <button type="button" className={liked ? 'liked' : undefined} aria-pressed={liked} onClick={onLike}>
            <Icon name="heart" size={14} filled={liked} />
            {comment.likeCount > 0 && <span className="like-count">{comment.likeCount}</span>}
            <span className="sr-only">לייק לתגובה</span>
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
          {!comment.isMine && !comment.byPartner && (
            <ReportButton
              targetType="comment"
              targetId={comment.id}
              profile={comment.author}
              className=""
              onBlocked={onBlocked}
            >
              דיווח
            </ReportButton>
          )}
        </div>
        {children}
      </div>
    </li>
  );
}
