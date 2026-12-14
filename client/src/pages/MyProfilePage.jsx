import { Navigate } from 'react-router-dom';
import LoadStatus from '../components/common/LoadStatus.jsx';
import { useSocial } from '../context/SocialContext.jsx';

/** /profile: the current journal's own profile page (its handle can change, so this link never does). */
export default function MyProfilePage() {
  const { profile, loadedProfile } = useSocial();
  if (!profile) return <LoadStatus of={loadedProfile} title="הפרופיל לא נטען" shape="page" asPage />;
  return <Navigate to={`/u/${profile.handle}`} replace />;
}
