import { Link, useLocation } from 'react-router-dom';
import { DOCUMENTS } from '../../features/documents/documents.js';
import { problemUrl } from '../../features/problems/problemDetails.js';

/**
 * At the bottom of the pages that open signed out: what must be reachable without an account. `state` goes along,
 * so whoever came with an invitation still has it on the way back (PlainPage).
 */
export default function SiteFooter() {
  const { pathname, state } = useLocation();
  return (
    <footer className="site-footer">
      <Link to={problemUrl(pathname)} state={state}>
        דיווח על בעיה
      </Link>
      {DOCUMENTS.map(([path, title]) => (
        <Link key={path} to={path} state={state}>
          {title}
        </Link>
      ))}
    </footer>
  );
}
