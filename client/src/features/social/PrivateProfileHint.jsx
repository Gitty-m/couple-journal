import { Link } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';

/** Above the feed while our own profile is private. */
export default function PrivateProfileHint({ profile }) {
  const isCouple = profile.kind === 'couple';
  return (
    <p className="privacy-hint">
      <Icon name="lock" size={16} />
      <span>
        הפרופיל {isCouple ? 'שלכם' : 'שלך'} פרטי: {isCouple ? 'אתם רואים' : 'רואים'} את הפיד, אבל אף אחד לא{' '}
        {isCouple ? 'רואה אתכם' : 'רואה אותך'}. <Link to="/privacy">מרכז הפרטיות</Link>
      </span>
    </p>
  );
}
