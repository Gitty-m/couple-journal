import Icon from '../../../components/common/Icon.jsx';
import CouplePicker from '../CouplePicker.jsx';

function whatGoesIn({ couple, moments }) {
  if (couple.length === 0) return 'בלי סימון ייכנסו כל הרגעים.';
  const count = moments.filter((m) => m.include).length;
  if (count === 1) return `ייכנס רגע אחד שאתם מופיעים בו, מתוך ${moments.length}.`;
  return `ייכנסו ${count} רגעים שאתם מופיעים בהם, מתוך ${moments.length}.`;
}

/** Confirming who the couple is, before the journal is built by itself. */
export default function WhoStep({ flow, onCancel }) {
  return (
    <div className="card import-progress">
      <span className="empty-icon import-icon">
        <Icon name="users" size={26} />
      </span>
      <h2>אלה אתם?</h2>
      <p className="muted">סימנו את מי שמופיע הכי הרבה. אפשר ללחוץ כדי לתקן.</p>
      <CouplePicker people={flow.people} couple={flow.couple} onChange={flow.setCouple} />
      <p className="muted">{whatGoesIn(flow)}</p>
      <button type="button" className="btn block" onClick={flow.build}>
        כן, לבנות את היומן
      </button>
      <button type="button" className="btn danger block" onClick={onCancel}>
        ביטול
      </button>
    </div>
  );
}
