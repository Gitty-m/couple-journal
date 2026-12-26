import { useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useSocial } from '../../context/SocialContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useHold } from '../../hooks/useHold.js';
import SpaceSwitch from '../../features/spaces/SpaceSwitch.jsx';
import { useGlide } from '../../features/motion/useGlide.js';
import Icon from '../common/Icon.jsx';
import { hueOf } from '../common/hues.js';
import CommunityLinks from './CommunityLinks.jsx';
import TopBar from './TopBar.jsx';
import { ACCOUNT_LINKS, COMMUNITY_LINK, SPACE_LINKS, areaOf, spaceTitle } from './navigation.js';

const onClass =
  (icon) =>
  ({ isActive }) =>
    isActive ? `${hueOf(icon)} on` : hueOf(icon);

function SideLinks({ links, className = 'side-links' }) {
  return (
    <div className={className}>
      {links.map((link) => (
        <NavLink key={link.to} to={link.to} end={link.end} className={onClass(link.icon)}>
          <span className="bubble" aria-hidden="true">
            <Icon name={link.icon} size={17} />
          </span>
          {link.label}
        </NavLink>
      ))}
    </div>
  );
}

/** An area of the app: its entry (the area's home), and under it whatever is given. The area the user is in is tinted. */
function SideArea({ area, here, entry, linkProps, after, children }) {
  return (
    <div className={`side-area ${area}${here ? ' here' : ''}`}>
      <div className="side-area-top">
        <NavLink
          to={entry.to}
          end={entry.end}
          className={({ isActive }) => `side-area-head ${hueOf(entry.icon)}${isActive ? ' on' : ''}`}
          {...linkProps}
        >
          <span className="area-icon bubble" aria-hidden="true">
            <Icon name={entry.icon} size={18} />
          </span>
          {entry.label}
        </NavLink>
        {after}
      </div>
      {children}
    </div>
  );
}

/**
 * Desktop navigation, fixed to the side of the screen. Hidden on phones, where <BottomNav> takes over. The community
 * is one line, since its screens have links of their own; right-clicking or holding it (or its arrow) lists them here.
 */
export default function Sidebar({ onAdd }) {
  const unread = useSocial()?.unread ?? 0;
  const { isPrivate } = useSpace();
  const { pathname } = useLocation();
  const area = areaOf(pathname);
  const navRef = useRef(null);
  const [communityOpen, setCommunityOpen] = useState(false);
  const toggleCommunity = () => setCommunityOpen((open) => !open);
  useGlide(navRef, `${pathname} ${communityOpen}`);
  const holdCommunity = useHold(toggleCommunity);

  return (
    <aside ref={navRef} className="sidebar">
      <span className="side-glide" aria-hidden="true" />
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
        >
          <SideLinks links={SPACE_LINKS} />
        </SideArea>
        <SideArea
          area="community"
          here={area === 'community'}
          entry={COMMUNITY_LINK}
          linkProps={holdCommunity}
          after={
            <>
              {unread > 0 && !communityOpen && <span className="side-dot" role="img" aria-label="יש התראות חדשות" />}
              <button
                type="button"
                className={communityOpen ? 'side-toggle open' : 'side-toggle'}
                aria-expanded={communityOpen}
                aria-label="עמודי הקהילה"
                onClick={toggleCommunity}
              >
                <Icon name="chevron-down" size={16} />
              </button>
            </>
          }
        >
          {communityOpen && (
            <div className="side-links">
              <CommunityLinks iconSize={19} />
            </div>
          )}
        </SideArea>
      </nav>
      <SideLinks links={ACCOUNT_LINKS} className="side-links side-foot" />
    </aside>
  );
}
