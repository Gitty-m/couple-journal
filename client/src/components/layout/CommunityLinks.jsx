import { NavLink } from 'react-router-dom';
import { useSocial } from '../../context/SocialContext.jsx';
import Icon from '../common/Icon.jsx';
import { hueOf } from '../common/hues.js';
import { COMMUNITY_LINKS } from './navigation.js';

/** The community's pages, as links: at the top of its screens, and in the menu that opens from "קהילה". */
export default function CommunityLinks({ iconSize, onClick }) {
  const unread = useSocial()?.unread ?? 0;
  return COMMUNITY_LINKS.map((link) => (
    <NavLink
      key={link.to}
      to={link.to}
      onClick={onClick}
      className={({ isActive }) => (isActive ? `${hueOf(link.icon)} on` : hueOf(link.icon))}
    >
      <span className="bubble" aria-hidden="true">
        <Icon name={link.icon} size={iconSize} />
      </span>
      {link.label}
      {link.badge === 'notifications' && unread > 0 && (
        <span className="count-badge">{unread > 99 ? '99+' : unread}</span>
      )}
    </NavLink>
  ));
}
