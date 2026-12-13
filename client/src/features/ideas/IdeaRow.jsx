import Icon from '../../components/common/Icon.jsx';

/** One idea, with what can be done with it. */
export default function IdeaRow({ text, label, onCopy, onShare, onDelete }) {
  return (
    <div className="row">
      <span className="body">
        <span className="title light">{text}</span>
        {label && <span className="sub">{label}</span>}
      </span>
      {onCopy && (
        <button type="button" className="icon-btn" onClick={onCopy} aria-label="העתקה">
          <Icon name="copy" size={18} />
        </button>
      )}
      {onShare && (
        <button type="button" className="icon-btn" onClick={onShare} aria-label="שיתוף ביומן הזוגי">
          <Icon name="users" size={18} />
        </button>
      )}
      {onDelete && (
        <button type="button" className="icon-btn" onClick={onDelete} aria-label="מחיקה">
          <Icon name="trash" size={18} />
        </button>
      )}
    </div>
  );
}
