import { NavLink } from 'react-router-dom';
import { useSocial } from '../../context/SocialContext.jsx';
import Icon from '../common/Icon.jsx';
import { COMMUNITY_LINKS } from './navigation.js';

/** The community's pages, as links: at the top of its screens, and in the menu that opens from "קהילה". */
export default function CommunityLinks({ iconSize, onClick }) {
  const unread = useSocial()?.unread ?? 0;
  return COMMUNITY_LINKS.map((link) => (
    <NavLink key={link.to} to={link.to} onClick={onClick} className={({ isActive }) => (isActive ? 'on' : undefined)}>
      <Icon name={link.icon} size={iconSize} />
      {link.label}
      {link.badge === 'notifications' && unread > 0 && (
        <span className="count-badge">{unread > 99 ? '99+' : unread}</span>
      )}
    </NavLink>
  ));
}
