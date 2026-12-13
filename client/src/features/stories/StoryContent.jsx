import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { socialApi } from '../../api/social.api.js';
import { STORY_BACKGROUNDS } from '../../constants/stories.js';
import { formatDate } from '../../utils/dates.js';
import Avatar from '../social/Avatar.jsx';
import Icon from '../../components/common/Icon.jsx';

/** In the composer, before something was chosen. */
function Empty({ icon }) {
  return (
    <div className="story-empty">
      <Icon name={icon} size={48} />
    </div>
  );
}

function PhotoBody({ story, onReady }) {
  const src = story.photoUrl ?? (story.photoId && socialApi.photoUrl(story.photoId, 'full'));
  if (!src) return <Empty icon="camera" />;
  return <img className="story-photo" src={src} alt="" onLoad={onReady} onError={onReady} />;
}

function TextBody({ story }) {
  return <p className="story-big-text">{story.text || 'כתבו משהו...'}</p>;
}

function ProfileBody({ story: { refProfile: profile }, linkTo }) {
  if (!profile) return <Empty icon="user-plus" />;
  return (
    <div className="story-card">
      <span className="story-card-kicker">ממליצים על</span>
      <Avatar profile={profile} size="lg" />
      <b className="story-card-title">{profile.displayName}</b>
      <span dir="ltr" className="story-card-sub">
        @{profile.handle}
      </span>
      {profile.bio && <span className="story-card-sub">{profile.bio}</span>}
      {linkTo(`/u/${profile.handle}`, 'לפרופיל', { className: 'btn light' })}
    </div>
  );
}

function MemoryBody({ story: { refMemory: memory }, linkTo }) {
  if (!memory) return <Empty icon="image" />;
  return (
    <div className="story-card story-memory">
      {memory.coverPhotoId && <img src={socialApi.photoUrl(memory.coverPhotoId, 'full')} alt="" />}
      <b className="story-card-title">{memory.title}</b>
      <span className="story-card-sub">
        {formatDate(memory.date)}
        {memory.place && ` · ${memory.place}`}
      </span>
      {linkTo(`/m/${memory.id}`, 'לחוויה', { className: 'btn light' })}
    </div>
  );
}

const BODIES = { photo: PhotoBody, text: TextBody, profile: ProfileBody, memory: MemoryBody };

/**
 * What a story shows, by kind. Used by the viewer and, with a draft, as the composer's live preview
 * (`photoUrl` then points at the picked file; links are inert).
 */
export default function StoryContent({ story, onNavigate, onReady, preview = false }) {
  const Body = BODIES[story.kind];
  const linkTo = (to, label, props) =>
    preview ? (
      <span {...props}>{label}</span>
    ) : (
      <Link to={to} onClick={onNavigate} {...props}>
        {label}
      </Link>
    );

  return (
    <div className={`story-content kind-${story.kind}`} style={{ background: STORY_BACKGROUNDS[story.background] }}>
      {Body && <Body story={story} linkTo={linkTo} onReady={onReady} />}
      {story.text && story.kind !== 'text' && <p className="story-caption">{story.text}</p>}
      {story.tags?.length > 0 && (
        <p className="story-tags">
          עם{' '}
          {story.tags.map((t) => (
            <Fragment key={t.id}>{linkTo(`/u/${t.handle}`, `@${t.handle}`, { dir: 'ltr' })}</Fragment>
          ))}
        </p>
      )}
    </div>
  );
}
