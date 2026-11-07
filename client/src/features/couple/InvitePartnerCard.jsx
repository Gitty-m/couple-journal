import { Link } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';

/** Home-page prompt for users who haven't connected their partner yet. */
export default function InvitePartnerCard() {
  return (
    <Link to="/couple" className="row invite-partner">
      <span className="badge">
        <Icon name="mail" size={20} />
      </span>
      <span className="body">
        <span className="title">הזמינו את בן/בת הזוג</span>
        <span className="sub">כדי ששניכם תראו ותעדכנו את אותו יומן</span>
      </span>
      <Icon name="chevron-left" size={18} className="chevron" />
    </Link>
  );
}
