import { Link, useLocation } from 'react-router-dom';
import { problemUrl } from '../../features/problems/problemDetails.js';

/** At the bottom of the pages that open signed out: what must be reachable without an account. */
export default function SiteFooter() {
  const { pathname } = useLocation();
  return (
    <footer className="site-footer">
      <Link to={problemUrl(pathname)}>דיווח על בעיה</Link>
    </footer>
  );
}
