import { NavLink } from 'react-router-dom';
import { useSocial } from '../../context/SocialContext.jsx';
import SpaceSwitch from '../../features/spaces/SpaceSwitch.jsx';
import TopBar from './TopBar.jsx';
import { MAIN_LINKS, MORE_LINKS, SOCIAL_LINKS } from './navigation.js';

function SideLinks({ links, unread }) {
  return (
    <div className="side-links">
      {links.map((link) => (
        <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => (isActive ? 'on' : undefined)}>
          <span className="em" aria-hidden="true">
            {link.emoji}
          </span>
          {link.label}
          {link.badge === 'notifications' && unread > 0 && <span className="count-badge">{unread > 99 ? '99+' : unread}</span>}
        </NavLink>
      ))}
    </div>
  );
}

/** Desktop navigation, fixed to the side of the screen. Hidden on phones, where <BottomNav> takes over. */
export default function Sidebar({ onAdd }) {
  const unread = useSocial()?.unread ?? 0;
  return (
    <aside className="sidebar">
      <TopBar />
      <SpaceSwitch />
      <button type="button" className="btn block" onClick={onAdd}>
        + הוספה
      </button>
      <nav className="side-nav" aria-label="ניווט ראשי">
        <SideLinks links={MAIN_LINKS} />
        <SideLinks links={SOCIAL_LINKS} unread={unread} />
        <SideLinks links={MORE_LINKS} />
      </nav>
    </aside>
  );
}
