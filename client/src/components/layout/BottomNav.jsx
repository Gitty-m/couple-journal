import { NavLink, useLocation } from 'react-router-dom';
import { useSocial } from '../../context/SocialContext.jsx';
import Icon from '../common/Icon.jsx';
import { FEED_LINK, HOME_LINK, MAIN_LINKS, MEMORIES_LINK, MORE_LINKS, SOCIAL_LINKS } from './navigation.js';

const inMain = new Set([HOME_LINK.to, FEED_LINK.to, MEMORIES_LINK.to]);
// "עוד" lights up for every destination that isn't in the bar itself.
const more = {
  to: '/more',
  icon: 'grid',
  label: 'עוד',
  match: ['/more', ...[...MAIN_LINKS, ...SOCIAL_LINKS, ...MORE_LINKS].map((l) => l.to).filter((to) => !inMain.has(to))],
};
const LINKS = [HOME_LINK, FEED_LINK, null /* add button slot */, MEMORIES_LINK, more];

/** Phone navigation, fixed to the bottom of the screen. Hidden on desktop, where <Sidebar> takes over. */
export default function BottomNav({ onAdd }) {
  const { pathname } = useLocation();
  const unread = useSocial()?.unread ?? 0;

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
              <Icon name={link.icon} size={22} />
              {link.label}
              {link === more && unread > 0 && <span className="dot-badge" aria-label={`${unread} התראות חדשות`} />}
            </NavLink>
          ) : (
            <button key="add" type="button" className="fab" onClick={onAdd} aria-label="הוספה">
              <Icon name="plus" size={24} />
            </button>
          ),
        )}
      </div>
    </nav>
  );
}
