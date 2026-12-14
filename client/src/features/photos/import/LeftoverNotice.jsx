import { countLabel } from '../../../utils/text.js';

/** An import that was cut off before anything was saved (a reload, a closed tab): going on from where it stopped. */
export default function LeftoverNotice({ flow }) {
  const count = flow.leftover.photoIds.length;
  return (
    <div className="card import-leftover" role="status">
      <p>
        <b>{countLabel(count, 'תמונה אחת עלתה', 'תמונות עלו')} בייבוא הקודם, ועוד לא נכנסו ליומן.</b> אפשר להמשיך איתן.
        אם חסרות תמונות, בחרו שוב את אותן תמונות, ונעלה רק את מה שחסר.
      </p>
      <div className="import-leftover-actions">
        <button type="button" className="btn small" onClick={flow.goOnWithLeftover}>
          להמשיך איתן
        </button>
        <button type="button" className="btn small ghost" onClick={flow.cancel}>
          למחוק אותן
        </button>
      </div>
    </div>
  );
}
