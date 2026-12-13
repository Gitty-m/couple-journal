import { countLabel } from '../../../utils/text.js';
import ErrorMessage from '../../../components/common/ErrorMessage.jsx';
import Icon from '../../../components/common/Icon.jsx';

/** The server takes no more photos: going on with those it has. */
export default function StoppedStep({ flow }) {
  return (
    <div className="card import-progress">
      <span className="empty-icon import-icon">
        <Icon name="image-plus" size={26} />
      </span>
      <h2>
        {countLabel(flow.uploadedIds.length, 'תמונה אחת עלתה', 'תמונות עלו')} מתוך {flow.total}
      </h2>
      <ErrorMessage error={flow.error} />
      <button type="button" className="btn block" onClick={flow.goOn}>
        להמשיך עם מה שעלה
      </button>
    </div>
  );
}
