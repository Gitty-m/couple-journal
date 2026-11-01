import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import Logo from '../common/Logo.jsx';

export default function TopBar() {
  const { user } = useAuth();
  const { coupleSpace, partner, isPrivate } = useSpace();
  // Pairing may have filled in the name on the server before the local user was reloaded.
  const myName = user.name || coupleSpace?.members.find((m) => m.id === user.id)?.name;
  // The personal journal is just yours; the shared one (or the only one, before pairing) is both of you.
  const names = isPrivate ? [myName] : [myName, partner?.name ?? user.partnerName];
  const hello = names.filter(Boolean).join(' & ');

  return (
    <header className="topbar">
      <div className="brand">
        <Logo />
        <span>{isPrivate ? 'היומן שלי' : 'היומן שלנו'}</span>
      </div>
      {hello && <div className="hello">{hello}</div>}
    </header>
  );
}
