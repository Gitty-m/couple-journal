import { Link } from 'react-router-dom';
import { socialApi } from '../../api/social.api.js';
import { STORY_BACKGROUNDS } from '../../constants/stories.js';
import { formatDate } from '../../utils/dates.js';
import Avatar from '../social/Avatar.jsx';
import Icon from '../../components/common/Icon.jsx';

/**
 * What a story shows, by kind. Used by the viewer and, with a draft, as the composer's live preview
 * (`photoUrl` then points at the picked file; links are inert).
 */
export default function StoryContent({ story, onNavigate, onReady, preview = false }) {
  const LinkOrSpan = preview ? 'span' : Link;
  const linkProps = (to) => (preview ? {} : { to, onClick: onNavigate });
  const caption = story.text && story.kind !== 'text' && <p className="story-caption">{story.text}</p>;
  const photoSrc = story.photoUrl ?? (story.photoId && socialApi.photoUrl(story.photoId, 'full'));

  let body;
  if (story.kind === 'photo') {
    body = photoSrc ? (
      <img className="story-photo" src={photoSrc} alt="" onLoad={onReady} onError={onReady} />
    ) : (
      <div className="story-empty">
        <Icon name="camera" size={48} />
      </div>
    );
  } else if (story.kind === 'text') {
    body = <p className="story-big-text">{story.text || 'כתבו משהו...'}</p>;
  } else if (story.kind === 'profile') {
    const p = story.refProfile;
    body = p ? (
      <div className="story-card">
        <span className="story-card-kicker">ממליצים על</span>
        <Avatar profile={p} size="lg" />
        <b className="story-card-title">{p.displayName}</b>
        <span dir="ltr" className="story-card-sub">
          @{p.handle}
        </span>
        {p.bio && <span className="story-card-sub">{p.bio}</span>}
        <LinkOrSpan className="btn light" {...linkProps(`/u/${p.handle}`)}>
          לפרופיל
        </LinkOrSpan>
      </div>
    ) : (
      <div className="story-empty">
        <Icon name="user-plus" size={48} />
      </div>
    );
  } else if (story.kind === 'memory') {
    const m = story.refMemory;
    body = m ? (
      <div className="story-card story-memory">
        {m.coverPhotoId && <img src={socialApi.photoUrl(m.coverPhotoId, 'full')} alt="" />}
        <b className="story-card-title">{m.title}</b>
        <span className="story-card-sub">
          {formatDate(m.date)}
          {m.place && ` · ${m.place}`}
        </span>
        <LinkOrSpan className="btn light" {...linkProps(`/m/${m.id}`)}>
          לחוויה
        </LinkOrSpan>
      </div>
    ) : (
      <div className="story-empty">
        <Icon name="image" size={48} />
      </div>
    );
  }

  return (
    <div className={`story-content kind-${story.kind}`} style={{ background: STORY_BACKGROUNDS[story.background] }}>
      {body}
      {caption}
      {story.tags?.length > 0 && (
        <p className="story-tags">
          עם{' '}
          {story.tags.map((t) => (
            <LinkOrSpan key={t.id} {...linkProps(`/u/${t.handle}`)} dir="ltr">
              @{t.handle}
            </LinkOrSpan>
          ))}
        </p>
      )}
    </div>
  );
}
