import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { hueOf } from '../common/hues.js';
import Icon from '../common/Icon.jsx';

const OPTIONS = [
  { kind: 'memory', icon: 'image', title: 'חוויה', ours: 'חוויה משותפת', sub: 'לתעד רגע שלא רוצים לשכוח' },
  { kind: 'event', icon: 'calendar', title: 'אירוע / תאריך חשוב', sub: 'יום נישואין, יום הולדת...' },
  { kind: 'date', icon: 'wine', title: 'דייט או יציאה', sub: 'נזכיר לכם כשזה מתקרב' },
  { kind: 'idea', icon: 'lightbulb', title: 'רעיון', sub: 'לדייט, למתנה או לברכה' },
  { kind: 'story', icon: 'sparkles', title: 'סטורי', sub: 'ל־24 שעות: תמונה, טקסט או המלצה' },
];

export default function AddMenu({ onPick }) {
  const { features } = useAuth();
  const { isShared } = useSpace();
  const options = OPTIONS.filter((o) => o.kind !== 'story' || features.stories);
  return (
    <div className="list grouped menu-list">
      {options.map((o) => (
        <button key={o.kind} type="button" className="row" onClick={() => onPick(o.kind)}>
          <span className={`badge bubble ${hueOf(o.icon)}`} aria-hidden="true">
            <Icon name={o.icon} size={21} />
          </span>
          <span className="body">
            <span className="title">{(isShared && o.ours) || o.title}</span>
            <span className="sub">{o.sub}</span>
          </span>
          <Icon name="chevron-left" size={18} className="chevron" />
        </button>
      ))}
    </div>
  );
}
