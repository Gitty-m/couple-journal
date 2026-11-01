import { NavLink } from 'react-router-dom';
import SpaceSwitch from '../../features/spaces/SpaceSwitch.jsx';
import TopBar from './TopBar.jsx';
import { MAIN_LINKS, MORE_LINKS } from './navigation.js';

function SideLinks({ links }) {
  return (
    <div className="side-links">
      {links.map((link) => (
        <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => (isActive ? 'on' : undefined)}>
          <span className="em" aria-hidden="true">
            {link.emoji}
          </span>
          {link.label}
        </NavLink>
      ))}
    </div>
  );
}

/** Desktop navigation, fixed to the side of the screen. Hidden on phones, where <BottomNav> takes over. */
export default function Sidebar({ onAdd }) {
  return (
    <aside className="sidebar">
      <TopBar />
      <SpaceSwitch />
      <button type="button" className="btn block" onClick={onAdd}>
        + הוספה
      </button>
      <nav className="side-nav" aria-label="ניווט ראשי">
        <SideLinks links={MAIN_LINKS} />
        <SideLinks links={MORE_LINKS} />
      </nav>
    </aside>
  );
}
