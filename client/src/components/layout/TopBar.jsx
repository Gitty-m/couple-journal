import { useAuth } from '../../context/AuthContext.jsx';
import Logo from '../common/Logo.jsx';

export default function TopBar() {
  const { user } = useAuth();
  const couple = [user.name, user.partnerName].filter(Boolean).join(' & ');

  return (
    <header className="topbar">
      <div className="brand">
        <Logo />
        <span>היומן שלנו</span>
      </div>
      {couple && <div className="hello">{couple}</div>}
    </header>
  );
}
