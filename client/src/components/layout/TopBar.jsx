import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { Link } from 'react-router-dom';
import Icon from '../common/Icon.jsx';
import Logo from '../common/Logo.jsx';

/**
 * The app's name and whose journal this is (the area names say which journal: "המרחב שלנו" or "המרחב שלי").
 * `children` take the place of the names. `search`: a small magnifier to the search page, beside the name (the sidebar).
 */
export default function TopBar({ children, search = false }) {
  const { user } = useAuth();
  const { coupleSpace, partner, isPrivate } = useSpace();
  // Pairing may have filled in the name on the server before the local user was reloaded.
  const myName = user.name || coupleSpace?.members.find((m) => m.id === user.id)?.name;
  // The personal journal is just yours; the shared one (or the only one, before pairing) is both of you.
  const names = isPrivate ? [myName] : [myName, partner?.name ?? user.partnerName];
  const hello = names.filter(Boolean).join(' & ');

  return (
    <div className="topbar">
      <div className="brand">
        <Logo />
        <span>יומן זוגי</span>
        {search && (
          <Link to="/search" className="icon-btn topbar-search" aria-label="חיפוש" title="חיפוש">
            <Icon name="search" size={18} />
          </Link>
        )}
      </div>
      {children ?? (hello && <div className="hello">{hello}</div>)}
    </div>
  );
}
