import { Link } from 'react-router-dom';
import { hueOf } from '../../components/common/hues.js';
import Icon from '../../components/common/Icon.jsx';

/** One line of a menu: its icon, what it is and a word on it, leading to its page. */
export default function MenuRow({ to, icon, title, sub, tone }) {
  return (
    <Link to={to} className={`row${tone ? ` ${tone}` : ''}`}>
      <span className={`badge bubble ${hueOf(icon)}`} aria-hidden="true">
        <Icon name={icon} size={21} />
      </span>
      <span className="body">
        <span className="title">{title}</span>
        {sub && <span className="sub">{sub}</span>}
      </span>
      <Icon name="chevron-left" size={18} className="chevron" />
    </Link>
  );
}
