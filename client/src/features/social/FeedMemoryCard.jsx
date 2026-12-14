import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { engagementApi } from '../../api/engagement.api.js';
import { MEMORY_VISIBILITY } from '../../constants/visibility.js';
import { useSocial } from '../../context/SocialContext.jsx';
import { formatDate, timeAgo } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import BookmarkButton from '../activity/BookmarkButton.jsx';
import Avatar from './Avatar.jsx';
import HiddenNote from './HiddenNote.jsx';
import PhotoCarousel from './PhotoCarousel.jsx';
import ProfileName from './ProfileName.jsx';
import ReportButton from './ReportButton.jsx';
import ShareButton from './ShareButton.jsx';

/**
 * A memory as a post: who shared it, its photos, likes (double-tap too), comments and a share link.
 * `asPage`: it's what the page is about, so its title is the page's heading and not a link to it.
 */
export default function FeedMemoryCard({ memory, asPage = false, children }) {
  const social = useSocial();
  const navigate = useNavigate();
  const location = useLocation();
  const [liked, setLiked] = useState(memory.likedByMe);
  const [likes, setLikes] = useState(memory.likeCount);
  const [burst, setBurst] = useState(0);
  const visibility = MEMORY_VISIBILITY[memory.visibility];
  const title = `${memory.mood ?? ''} ${memory.title}`.trim();

  const setLike = async (next) => {
    if (!social) {
      navigate('/register', { state: { from: location } });
      return;
    }
    setLiked(next);
    setLikes((n) => n + (next ? 1 : -1));
    try {
      await (next ? engagementApi.like : engagementApi.unlike)(social.spaceId, memory.id);
    } catch {
      setLiked(!next);
      setLikes((n) => n + (next ? -1 : 1));
    }
  };

  const onDoubleTap = () => {
    setBurst((n) => n + 1);
    if (!liked) setLike(true);
  };

  return (
    <article className="card post">
      {memory.profile && (
        <header className="post-head">
          <Link to={`/u/${memory.profile.handle}`} aria-hidden="true" tabIndex={-1}>
            <Avatar profile={memory.profile} size="sm" />
          </Link>
          <div className="post-who">
            <ProfileName profile={memory.profile} />
            <span className="post-meta">
              {memory.publishedAt ? timeAgo(memory.publishedAt) : formatDate(memory.date)} ·{' '}
              <span title={visibility.label}>
                <Icon name={visibility.icon} size={13} />
              </span>
            </span>
          </div>
          {memory.visibility !== 'private' && <ShareButton path={`/m/${memory.id}`} title={memory.title} />}
        </header>
      )}
      {memory.hidden && <HiddenNote />}

      {memory.photos.length > 0 && (
        <div className="post-media">
          <PhotoCarousel photos={memory.photos} onDoubleTap={onDoubleTap} />
          {burst > 0 && (
            <span key={burst} className="heart-burst" aria-hidden="true">
              <Icon name="heart" size={88} filled />
            </span>
          )}
        </div>
      )}

      <div className="post-body">
        {asPage ? (
          <h1 className="post-title">{title}</h1>
        ) : (
          <Link to={`/m/${memory.id}`} className="post-title">
            {title}
          </Link>
        )}
        <span className="post-meta">
          {formatDate(memory.date)}
          {memory.place && ` · ${memory.place}`}
        </span>
        {memory.text && <p className="post-text">{memory.text}</p>}
        {memory.tags.length > 0 && (
          <p className="post-tags">
            עם{' '}
            {memory.tags.map((t) => (
              <Link key={t.tagId} to={`/u/${t.handle}`} className={t.status === 'pending' ? 'pending' : undefined}>
                @{t.handle}
                {t.status === 'pending' && ' (ממתין)'}
              </Link>
            ))}
          </p>
        )}
      </div>

      <footer className="post-actions">
        <button
          type="button"
          className={`post-action${liked ? ' liked' : ''}`}
          aria-pressed={liked}
          onClick={() => setLike(!liked)}
        >
          <Icon name="heart" size={21} filled={liked} /> {likes} <span className="sr-only">לייקים</span>
        </button>
        <Link to={`/m/${memory.id}`} className="post-action">
          <Icon name="message" size={20} /> {memory.commentCount} <span className="sr-only">תגובות</span>
        </Link>
        {social && <BookmarkButton memory={memory} isSaved={memory.savedByMe} className="icon-btn post-end" />}
        {!memory.isMine && memory.profile && (
          <ReportButton
            targetType="memory"
            targetId={memory.id}
            profile={memory.profile}
            className="icon-btn post-report"
          />
        )}
      </footer>
      {children}
    </article>
  );
}
