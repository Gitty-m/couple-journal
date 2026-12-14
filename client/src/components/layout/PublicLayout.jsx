import { useMemo } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ConfirmProvider } from '../../context/ConfirmContext.jsx';
import ErrorBoundary from '../common/ErrorBoundary.jsx';
import Logo from '../common/Logo.jsx';
import OfflineBar from '../common/OfflineBar.jsx';
import SiteFooter from './SiteFooter.jsx';
import SkipLink, { skipTarget } from './SkipLink.jsx';

/**
 * The frame of shared pages (a profile or a memory) opened signed out. Pages inside get the same outlet
 * context as in <AppLayout>; anything that needs an account leads to signing up and back here.
 */
export default function PublicLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const outletContext = useMemo(
    () => ({
      openDialog: () => navigate('/register', { state: { from: location } }),
      refreshData: () => {},
      dataVersion: 0,
    }),
    [navigate, location],
  );

  return (
    <div className="public-shell">
      <SkipLink />
      <header className="public-bar">
        <Link to="/register" className="brand">
          <Logo />
          <span>יומן זוגי</span>
        </Link>
        <div className="public-bar-actions">
          <Link to="/login" state={{ from: location }} className="btn ghost small">
            כניסה
          </Link>
          <Link to="/register" state={{ from: location }} className="btn small">
            הצטרפות
          </Link>
        </div>
      </header>
      <main className="shell public-main fade-in" {...skipTarget}>
        <OfflineBar />
        <ErrorBoundary resetKey={location.pathname}>
          <ConfirmProvider>
            <Outlet context={outletContext} />
          </ConfirmProvider>
        </ErrorBoundary>
      </main>
      <SiteFooter />
    </div>
  );
}
