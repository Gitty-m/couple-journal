import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import Icon from './Icon.jsx';

/** Page title with an optional action button (adding, by default: `actionIcon`) and/or a back link. */
export default function PageHeader({ title, action, actionIcon = 'plus', onAction, backTo }) {
  useDocumentTitle(typeof title === 'string' ? title : null);
  return (
    <div className="page-header">
      <h1>{title}</h1>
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
