import { Link } from 'react-router-dom';

/** "גיטי ושרוליק @gitty_srulik", linking to the profile. */
export default function ProfileName({ profile, link = true, onNavigate }) {
  const content = (
    <>
      <span className="pn-name">{profile.displayName}</span>
      <span className="pn-handle" dir="ltr">
        @{profile.handle}
      </span>
    </>
  );
  return link ? (
    <Link to={`/u/${profile.handle}`} className="profile-name" onClick={onNavigate}>
      {content}
    </Link>
  ) : (
    <span className="profile-name">{content}</span>
  );
}
