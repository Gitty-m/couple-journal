import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { hasSignedInBefore } from '../utils/returningVisitor.js';
import LoadingScreen from '../components/common/LoadingScreen.jsx';

/** Only signed-in users. First-time visitors are sent to signup, returning ones to login. */
export function RequireAuth() {
  const { user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) return <LoadingScreen />;
  if (!user) {
    return <Navigate to={hasSignedInBefore() ? '/login' : '/register'} replace state={{ from: location }} />;
  }
  return <Outlet />;
}

/**
 * Only signed-out users (login / register). Once someone signs in here, this is the
 * single place that decides where they go: new users to /welcome to fill in their
 * profile, returning users back to the page they asked for (or home).
 */
export function GuestOnly() {
  const { user, initializing, isNewUser } = useAuth();
  const location = useLocation();

  if (initializing) return <LoadingScreen />;
  if (user) {
    const destination = isNewUser ? '/welcome' : (location.state?.from?.pathname ?? '/');
    return <Navigate to={destination} replace />;
  }
  return <Outlet />;
}
