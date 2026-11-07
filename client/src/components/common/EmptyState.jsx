import Icon from './Icon.jsx';

/** A quiet "nothing here yet": an icon in a circle (or an emoji), the text, and whatever action comes as children. */
export default function EmptyState({ icon, emoji, children, card = false }) {
  return (
    <div className={card ? 'card empty' : 'empty'}>
      {icon && (
        <span className="empty-icon">
          <Icon name={icon} size={24} />
        </span>
      )}
      {!icon && emoji && <span className="em">{emoji}</span>}
      <div>{children}</div>
    </div>
  );
}
