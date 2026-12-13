import { Link } from 'react-router-dom';
import EmptyState from '../../components/common/EmptyState.jsx';

/** A feed with nothing in it yet, and where to go from here. `onExplore` is null when exploring is switched off. */
export default function EmptyFeed({ tab, onExplore }) {
  if (tab === 'explore')
    return (
      <EmptyState icon="globe" card>
        עוד אף אחד לא שיתף חוויה ציבורית. אולי תהיו הראשונים?
        <br />
        <Link to="/memories" className="btn small empty-cta">
          לחוויות שלנו
        </Link>
      </EmptyState>
    );
  return (
    <EmptyState icon="users" card>
      עוד אין כאן כלום. עקבו אחרי פרופילים, והחוויות שהם משתפים יופיעו כאן.
      {onExplore && (
        <>
          <br />
          <button type="button" className="btn small empty-cta" onClick={onExplore}>
            לפרופילים שכדאי להכיר
          </button>
        </>
      )}
    </EmptyState>
  );
}
