import { useCallback, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useSocial } from '../../context/SocialContext.jsx';
import { useHold } from '../../hooks/useHold.js';
import Icon from '../common/Icon.jsx';
import { hueOf } from '../common/hues.js';
import CommunityMenu from './CommunityMenu.jsx';
import { ACCOUNT_LINKS, COMMUNITY_LINK, HOME_LINK, MEMORIES_LINK, SPACE_LINKS, areaOf } from './navigation.js';

const inBar = new Set([HOME_LINK.to, MEMORIES_LINK.to]);
// "עוד" lights up for the rest of our space and the account pages; "קהילה" for every community screen.
const more = {
  to: '/more',
  icon: 'grid',
  label: 'עוד',
  match: ['/more', '/trash', ...[...SPACE_LINKS, ...ACCOUNT_LINKS].map((l) => l.to).filter((to) => !inBar.has(to))],
};
const LINKS = [HOME_LINK, MEMORIES_LINK, null /* add button slot */, COMMUNITY_LINK, more];

/**
 * Phone navigation, fixed to the bottom of the screen. Hidden on desktop, where <Sidebar> takes over.
 * Holding "קהילה" lists its pages.
 */
export default function BottomNav({ onAdd }) {
  const { pathname } = useLocation();
  const unread = useSocial()?.unread ?? 0;
  const inCommunity = areaOf(pathname) === 'community';
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const holdCommunity = useHold(() => setMenuOpen(true));
  // Also a page inside one of them (/settings/data), and the search, which opens from the memories
  const isIn = (to) => pathname === to || pathname.startsWith(`${to}/`);
  const isOn = (link, isActive) =>
    isActive ||
    Boolean(link.match?.some(isIn)) ||
    (link === MEMORIES_LINK && isIn('/search')) ||
    (link === COMMUNITY_LINK && inCommunity);

  return (
    <nav className="nav" aria-label="ניווט ראשי">
      {menuOpen && <CommunityMenu onClose={closeMenu} />}
      <div className="nav-inner">
        {LINKS.map((link) =>
          link ? (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              data-area={link === COMMUNITY_LINK ? 'community' : undefined}
              className={({ isActive }) => (isOn(link, isActive) ? `${hueOf(link.icon)} on` : hueOf(link.icon))}
              {...(link === COMMUNITY_LINK && holdCommunity)}
            >
              <span className="bubble" aria-hidden="true">
                <Icon name={link.icon} size={21} />
              </span>
              {link.label}
              {link === COMMUNITY_LINK && unread > 0 && (
                <span className="dot-badge" aria-label={`${unread} התראות חדשות`} />
              )}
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
