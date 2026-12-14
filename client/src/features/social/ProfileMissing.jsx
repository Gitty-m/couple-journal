import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocial } from '../../context/SocialContext.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';

/** Instead of a profile that doesn't exist, or that the viewer may not see (which must look the same). */
export default function ProfileMissing() {
  const isSignedIn = Boolean(useSocial());
  const { features } = useAuth();
  const [to, label] = wayOn(isSignedIn, features.explore);
  return (
    <EmptyState icon="lock" card>
      <h1 className="empty-title">הפרופיל לא נמצא</h1>
      <p>אולי הכתובת השתנתה, או שהוא פרטי.</p>
      <Link to={to} className="btn small empty-cta">
        {label}
      </Link>
    </EmptyState>
  );
}

function wayOn(isSignedIn, canExplore) {
  if (!isSignedIn) return ['/register', 'הצטרפות ליומן זוגי'];
  return canExplore ? ['/feed?tab=explore', 'לפרופילים שכדאי להכיר'] : ['/feed', 'לפיד'];
}
