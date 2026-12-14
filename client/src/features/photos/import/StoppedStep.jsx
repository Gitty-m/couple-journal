import { countLabel } from '../../../utils/text.js';
import ErrorMessage from '../../../components/common/ErrorMessage.jsx';
import Icon from '../../../components/common/Icon.jsx';

const SHOWN = 5;

/** Some photos didn't get to the server: sending only those again, or going on with the ones it has. */
export default function StoppedStep({ flow, onCancel }) {
  const names = flow.missing.slice(0, SHOWN).map((file) => file.name);
  const more = flow.missing.length - names.length;
  return (
    <div className="card import-progress">
      <span className="empty-icon import-icon">
        <Icon name="image-plus" size={26} />
      </span>
      <h2>
        {countLabel(flow.uploadedIds.length, 'תמונה אחת עלתה', 'תמונות עלו')} מתוך {flow.total}
      </h2>
      <ErrorMessage error={flow.error} />
      <p className="muted import-missing">
        לא עלו: <bdi>{names.join(', ')}</bdi>
        {more > 0 && ` ועוד ${more}`}. מה שכבר עלה לא יישלח שוב.
      </p>
      <button type="button" className="btn block" onClick={flow.retry}>
        לשלוח שוב את מה שחסר
      </button>
      {flow.uploadedIds.length > 0 && (
        <button type="button" className="btn ghost block" onClick={flow.goOn}>
          להמשיך עם מה שעלה
        </button>
      )}
      <button type="button" className="btn danger quiet block" onClick={onCancel}>
        ביטול הייבוא
      </button>
    </div>
  );
}
