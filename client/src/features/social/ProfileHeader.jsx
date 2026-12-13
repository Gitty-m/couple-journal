import Icon from '../../components/common/Icon.jsx';
import Avatar from './Avatar.jsx';

/** The top of a profile page: picture (with a story ring when there are stories), names, bio, numbers. */
export default function ProfileHeader({ profile, onOpenStories, children }) {
  const hasStories = profile.stories.count > 0;
  const ring = !hasStories ? 'none' : profile.isMine ? 'own' : profile.stories.unseen ? 'unseen' : 'seen';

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
          <Avatar profile={profile} size="lg" ring={ring} />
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
          <dd>{profile.stats.memories}</dd>
          <dt>חוויות</dt>
        </div>
        <div>
          <dd>{profile.stats.followers}</dd>
          <dt>עוקבים</dt>
        </div>
        <div>
          <dd>{profile.stats.following}</dd>
          <dt>במעקב</dt>
        </div>
      </dl>
      {children && <div className="profile-actions">{children}</div>}
    </header>
  );
}
