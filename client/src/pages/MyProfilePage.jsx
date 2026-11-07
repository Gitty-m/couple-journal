import { Navigate } from 'react-router-dom';
import { useSocial } from '../context/SocialContext.jsx';

/** /profile: the current journal's own profile page (its handle can change, so this link never does). */
export default function MyProfilePage() {
  const { profile } = useSocial();
  return profile ? <Navigate to={`/u/${profile.handle}`} replace /> : null;
}
