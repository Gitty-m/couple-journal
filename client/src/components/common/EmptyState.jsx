import { hueOf } from './hues.js';
import Icon from './Icon.jsx';

/** A quiet "nothing here yet": an icon in its bubble (or an emoji), the text, and whatever action comes as children. */
export default function EmptyState({ icon, emoji, children, card = false }) {
  return (
    <div className={card ? 'card empty' : 'empty'}>
      {icon && (
        <span className={`empty-icon bubble ${hueOf(icon)}`}>
          <Icon name={icon} size={24} />
        </span>
      )}
      {!icon && emoji && <span className="em">{emoji}</span>}
      <div>{children}</div>
    </div>
  );
}
