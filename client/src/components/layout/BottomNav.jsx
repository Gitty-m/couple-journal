import { NavLink, useLocation } from 'react-router-dom';

const LINKS = [
  { to: '/', emoji: '🏠', label: 'בית', end: true },
  { to: '/events', emoji: '📅', label: 'אירועים' },
  null, // add button slot
  { to: '/memories', emoji: '📸', label: 'חוויות' },
  { to: '/more', emoji: '☰', label: 'עוד', match: ['/more', '/ideas', '/settings'] },
];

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
