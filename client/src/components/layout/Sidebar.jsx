import { NavLink, useLocation } from 'react-router-dom';
import { useSocial } from '../../context/SocialContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import SpaceSwitch from '../../features/spaces/SpaceSwitch.jsx';
import Icon from '../common/Icon.jsx';
import TopBar from './TopBar.jsx';
import { ACCOUNT_LINKS, COMMUNITY_LINK, COMMUNITY_LINKS, SPACE_LINKS, areaOf, spaceTitle } from './navigation.js';

const linkClass =
  (base) =>
  ({ isActive }) =>
    [base, isActive && 'on'].filter(Boolean).join(' ') || undefined;

function SideLinks({ links, unread, className = 'side-links' }) {
  return (
    <div className={className}>
      {links.map((link) => (
        <NavLink key={link.to} to={link.to} end={link.end} className={linkClass()}>
          <Icon name={link.icon} size={19} />
          {link.label}
          {link.badge === 'notifications' && unread > 0 && (
            <span className="count-badge">{unread > 99 ? '99+' : unread}</span>
          )}
        </NavLink>
      ))}
    </div>
  );
}

/** An area of the app: its entry (the area's home) and its pages under it. The area the user is in is tinted. */
function SideArea({ area, here, entry, links, unread }) {
  return (
    <div className={`side-area ${area}${here ? ' here' : ''}`}>
      <NavLink to={entry.to} end={entry.end} className={linkClass('side-area-head')}>
        <span className="area-icon">
          <Icon name={entry.icon} size={18} />
        </span>
        {entry.label}
      </NavLink>
      <SideLinks links={links} unread={unread} />
    </div>
  );
}

/** Desktop navigation, fixed to the side of the screen. Hidden on phones, where <BottomNav> takes over. */
export default function Sidebar({ onAdd }) {
  const unread = useSocial()?.unread ?? 0;
  const { isPrivate } = useSpace();
  const area = areaOf(useLocation().pathname);
  return (
    <aside className="sidebar">
      <TopBar />
      <SpaceSwitch />
      <button type="button" className="btn block" onClick={onAdd}>
        <Icon name="plus" size={18} />
        הוספה
      </button>
      <nav className="side-nav" aria-label="ניווט ראשי">
        <SideArea
          area="space"
          here={area === 'space'}
          entry={{ to: '/', end: true, icon: 'heart', label: spaceTitle(isPrivate) }}
          links={SPACE_LINKS}
        />
        <SideArea
          area="community"
          here={area === 'community'}
          entry={COMMUNITY_LINK}
          // The entry is the feed itself.
          links={COMMUNITY_LINKS.filter((l) => l.to !== COMMUNITY_LINK.to)}
          unread={unread}
        />
      </nav>
      <SideLinks links={ACCOUNT_LINKS} className="side-links side-foot" />
    </aside>
  );
}
