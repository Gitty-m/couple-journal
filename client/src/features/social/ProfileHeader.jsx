import Icon from '../../components/common/Icon.jsx';
import Avatar from './Avatar.jsx';

function ringOf({ stories, isMine }) {
  if (stories.count === 0) return 'none';
  if (isMine) return 'own';
  return stories.unseen ? 'unseen' : 'seen';
}

/** The top of a profile page: picture (with a story ring when there are stories), names, bio, numbers. */
export default function ProfileHeader({ profile, onOpenStories, children }) {
  const hasStories = profile.stories.count > 0;

  return (
    <header className="card profile-header">
      <div className="profile-cover" aria-hidden="true" />
      <div className="profile-main">
        <button
          type="button"
          className="profile-avatar-btn"
          disabled={!hasStories}
          onClick={onOpenStories}
          aria-label={hasStories ? `הסטוריז של ${profile.displayName}` : undefined}
        >
          <Avatar profile={profile} size="lg" ring={ringOf(profile)} />
        </button>
        <div className="profile-names">
          <h1>{profile.displayName}</h1>
          <span className="pn-handle" dir="ltr">
            @{profile.handle}
          </span>
          {profile.visibility === 'private' && (
            <span className="pill">
              <Icon name="lock" size={12} />
              פרופיל פרטי
            </span>
          )}
        </div>
      </div>
      {profile.bio && <p className="profile-bio">{profile.bio}</p>}
      <dl className="profile-stats">
        <div>
          <dt>חוויות</dt>
          <dd>{profile.stats.memories}</dd>
        </div>
        <div>
          <dt>עוקבים</dt>
          <dd>{profile.stats.followers}</dd>
        </div>
        <div>
          <dt>במעקב</dt>
          <dd>{profile.stats.following}</dd>
        </div>
      </dl>
      {children && <div className="profile-actions">{children}</div>}
    </header>
  );
}
