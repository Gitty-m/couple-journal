import { Link, useLocation } from 'react-router-dom';
import { ACCOUNT_LINKS, COMMUNITY_LINKS, SPACE_LINKS } from '../layout/navigation.js';
import { hueOf } from './hues.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import Icon from './Icon.jsx';

const PLACES = [
  ...SPACE_LINKS,
  ...COMMUNITY_LINKS,
  ...ACCOUNT_LINKS,
  { to: '/trash', icon: 'trash' },
  { to: '/search', icon: 'search' },
];
/** The place a page belongs to, for the bubble beside its title: the link whose path starts it. */
const placeOf = (pathname) => PLACES.find((link) => pathname === link.to || pathname.startsWith(`${link.to}/`));

/** Page title with an optional action button (adding, by default: `actionIcon`) and/or a back link. */
export default function PageHeader({ title, action, actionIcon = 'plus', onAction, backTo }) {
  useDocumentTitle(typeof title === 'string' ? title : null);
  const place = placeOf(useLocation().pathname);
  return (
    <div className="page-header">
      <h1>
        {place && (
          <span className={`bubble bubble-full page-bubble ${hueOf(place.icon)}`} aria-hidden="true">
            <Icon name={place.icon} size={22} />
          </span>
        )}
        {title}
      </h1>
      {action && (
        <button type="button" className="btn small ghost page-action" onClick={onAction}>
          <Icon name={actionIcon} size={16} />
          {action}
        </button>
      )}
      {backTo && (
        <Link to={backTo} className="back-link">
          חזרה
          <Icon name="chevron-left" size={16} />
        </Link>
      )}
    </div>
  );
}
