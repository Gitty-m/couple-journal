import { Link } from 'react-router-dom';
import Avatar from './Avatar.jsx';
import FollowButton from './FollowButton.jsx';
import ProfileName from './ProfileName.jsx';

/** A profile to discover: who they are, how many follow them, and a follow button. */
export default function ProfileCard({ profile }) {
  return (
    <article className="card profile-card">
      <Link to={`/u/${profile.handle}`} className="profile-card-top">
        <Avatar profile={profile} size="md" ring={profile.stories?.unseen ? 'unseen' : 'none'} />
        <span className="profile-card-names">
          <ProfileName profile={profile} link={false} />
          <span className="post-meta">
            {profile.stats.followers} עוקבים · {profile.stats.memories} חוויות
          </span>
        </span>
      </Link>
      <FollowButton profile={profile} small />
    </article>
  );
}
