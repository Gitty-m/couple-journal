import Avatar from '../social/Avatar.jsx';
import ProfileName from '../social/ProfileName.jsx';

/** Profiles in a list, each with the same one thing to do, or `empty` when there are none. */
export default function ProfileRows({ profiles, empty, action, onAction, link = true }) {
  if (profiles.length === 0) return <p className="muted">{empty}</p>;
  return (
    <div className="list">
      {profiles.map((profile) => (
        <div key={profile.id} className="row">
          <Avatar profile={profile} size="sm" />
          <span className="body">
            <ProfileName profile={profile} link={link} />
          </span>
          <button type="button" className="btn ghost small" onClick={() => onAction(profile)}>
            {action}
          </button>
        </div>
      ))}
    </div>
  );
}
