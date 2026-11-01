import { NavLink, useLocation } from 'react-router-dom';
import { MAIN_LINKS, MORE_LINKS } from './navigation.js';

const [home, events, memories] = MAIN_LINKS;
const more = { to: '/more', emoji: '☰', label: 'עוד', match: ['/more', ...MORE_LINKS.map((l) => l.to)] };
const LINKS = [home, events, null /* add button slot */, memories, more];

/** Phone navigation, fixed to the bottom of the screen. Hidden on desktop, where <Sidebar> takes over. */
export default function BottomNav({ onAdd }) {
  const { pathname } = useLocation();

  return (
    <nav className="nav" aria-label="ניווט ראשי">
      <div className="nav-inner">
        {LINKS.map((link) =>
          link ? (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => (isActive || link.match?.includes(pathname) ? 'on' : undefined)}
            >
              <span className="em" aria-hidden="true">
                {link.emoji}
              </span>
              {link.label}
            </NavLink>
          ) : (
            <button key="add" type="button" className="fab" onClick={onAdd} aria-label="הוספה">
              +
            </button>
          ),
        )}
      </div>
    </nav>
  );
}
