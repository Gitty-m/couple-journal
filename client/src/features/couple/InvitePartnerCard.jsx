import { Link } from 'react-router-dom';

/** Home-page prompt for users who haven't connected their partner yet. */
export default function InvitePartnerCard() {
  return (
    <Link to="/couple" className="row invite-partner">
      <span className="badge">💌</span>
      <span className="body">
        <span className="title">הזמינו את בן/בת הזוג</span>
        <span className="sub">כדי ששניכם תראו ותעדכנו את אותו יומן</span>
      </span>
      <span className="chevron" aria-hidden="true">‹</span>
    </Link>
  );
}
