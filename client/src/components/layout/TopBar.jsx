import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocial } from '../../context/SocialContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import Icon from '../common/Icon.jsx';
import Logo from '../common/Logo.jsx';

/**
 * The app's name and whose journal this is (the area names say which journal: "המרחב שלנו" or "המרחב שלי").
 * On phones (`actions`) also the notifications bell.
 */
export default function TopBar({ actions = false }) {
  const { user } = useAuth();
  const { coupleSpace, partner, isPrivate } = useSpace();
  const unread = useSocial()?.unread ?? 0;
  // Pairing may have filled in the name on the server before the local user was reloaded.
  const myName = user.name || coupleSpace?.members.find((m) => m.id === user.id)?.name;
  // The personal journal is just yours; the shared one (or the only one, before pairing) is both of you.
  const names = isPrivate ? [myName] : [myName, partner?.name ?? user.partnerName];
  const hello = names.filter(Boolean).join(' & ');

  return (
    <header className="topbar">
      <div className="brand">
        <Logo />
        <span>יומן זוגי</span>
      </div>
      <div className="topbar-end">
        {hello && <div className="hello">{hello}</div>}
        {actions && (
          <Link to="/notifications" className="bell" aria-label={unread ? `התראות (${unread} חדשות)` : 'התראות'}>
            <Icon name="bell" size={20} />
            {unread > 0 && <span className="count-badge">{unread > 9 ? '9+' : unread}</span>}
          </Link>
        )}
      </div>
    </header>
  );
}
