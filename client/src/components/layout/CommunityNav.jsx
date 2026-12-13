import { useLayoutEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useSocial } from '../../context/SocialContext.jsx';
import Icon from '../common/Icon.jsx';
import { COMMUNITY_LINKS } from './navigation.js';

/** The community's own navigation on phones, at the top of its screens (computers have it in the sidebar). */
export default function CommunityNav() {
  const unread = useSocial()?.unread ?? 0;
  const { pathname } = useLocation();
  const ref = useRef(null);

  // The links are wider than a phone: the one for this page is always in view. Only the row moves, never the page.
  useLayoutEffect(() => {
    ref.current.querySelector('a.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [pathname]);

  return (
    <nav ref={ref} className="community-nav" aria-label="קהילה">
      {COMMUNITY_LINKS.map((link) => (
        <NavLink key={link.to} to={link.to} className={({ isActive }) => (isActive ? 'on' : undefined)}>
          <Icon name={link.icon} size={16} />
          {link.label}
          {link.badge === 'notifications' && unread > 0 && (
            <span className="count-badge">{unread > 99 ? '99+' : unread}</span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
