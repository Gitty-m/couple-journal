import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

/** The profile in numbers: what it shares, who follows it, and what waits for an answer. */
export default function PrivacyNumbers({ summary }) {
  const { features } = useAuth();
  return (
    <dl className="privacy-numbers">
      <div>
        <dt>חוויות משותפות</dt>
        <dd>{summary.shared.length}</dd>
      </div>
      {features.stories && (
        <div>
          <dt>סטוריז ציבוריים</dt>
          <dd>{summary.publicStories}</dd>
        </div>
      )}
      <div>
        <dt>עוקבים</dt>
        <dd>{summary.followers.length}</dd>
      </div>
      {features.tags && (
        <div className="privacy-number-link">
          <dt>תיוגים לאישור</dt>
          <dd>
            <Link to="/notifications">
              {summary.pendingTags} <span className="sr-only">תיוגים לאישור</span>
            </Link>
          </dd>
        </div>
      )}
    </dl>
  );
}
