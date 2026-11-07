import { Link } from 'react-router-dom';
import { socialApi } from '../../api/social.api.js';
import Avatar from './Avatar.jsx';
import FollowButton from './FollowButton.jsx';
import ProfileName from './ProfileName.jsx';

/** A profile in the directory: who they are, a peek at their latest photos, and a follow button. */
export default function ProfileCard({ profile, compact = false }) {
  return (
    <article className={`card profile-card${compact ? ' compact' : ''}`}>
      <Link to={`/u/${profile.handle}`} className="profile-card-top">
        <Avatar profile={profile} size="md" ring={profile.stories?.unseen ? 'unseen' : 'none'} />
        <span className="profile-card-names">
          <ProfileName profile={profile} link={false} />
          <span className="post-meta">
            {profile.stats.followers} עוקבים · {profile.stats.memories} חוויות
          </span>
        </span>
      </Link>
      {!compact && profile.bio && <p className="profile-card-bio">{profile.bio}</p>}
      {!compact && profile.previewPhotoIds.length > 0 && (
        <Link to={`/u/${profile.handle}`} className="profile-card-photos" aria-label={`החוויות של ${profile.displayName}`}>
          {profile.previewPhotoIds.map((id) => (
            <img key={id} src={socialApi.photoUrl(id)} alt="" loading="lazy" />
          ))}
        </Link>
      )}
      <FollowButton profile={profile} small />
    </article>
  );
}
