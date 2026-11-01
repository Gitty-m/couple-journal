import { Link } from 'react-router-dom';

/** Page title with an optional action button and/or back link. */
export default function PageHeader({ title, action, onAction, backTo }) {
  return (
    <div className="section-title page-header">
      <h1>{title}</h1>
      {action && (
        <button type="button" className="link-btn" onClick={onAction}>
          {action}
        </button>
      )}
      {backTo && (
        <Link to={backTo} className="back-link">
          חזרה
        </Link>
      )}
    </div>
  );
}
