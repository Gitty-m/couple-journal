import { NavLink } from 'react-router-dom';
import { useSocial } from '../../context/SocialContext.jsx';
import Icon from '../common/Icon.jsx';
import { COMMUNITY_LINKS } from './navigation.js';

/** The community's own navigation on phones, at the top of its screens (computers have it in the sidebar). */
export default function CommunityNav() {
  const unread = useSocial()?.unread ?? 0;
  return (
    <nav className="community-nav" aria-label="קהילה">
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
