import { useAuth } from '../../context/AuthContext.jsx';
import Icon from '../common/Icon.jsx';

const OPTIONS = [
  { kind: 'memory', icon: 'image', tone: 'g-violet', title: 'חוויה משותפת', sub: 'לתעד רגע שלא רוצים לשכוח' },
  { kind: 'event', icon: 'calendar', tone: 'g-amber', title: 'אירוע / תאריך חשוב', sub: 'יום נישואין, יום הולדת...' },
  { kind: 'date', icon: 'wine', tone: 'g-rose', title: 'דייט או יציאה', sub: 'נזכיר לכם כשזה מתקרב' },
  { kind: 'idea', icon: 'lightbulb', tone: 'g-mint', title: 'רעיון', sub: 'לדייט, למתנה או לברכה' },
  { kind: 'story', icon: 'sparkles', tone: 'g-sky', title: 'סטורי', sub: 'ל־24 שעות: תמונה, טקסט או המלצה' },
];

export default function AddMenu({ onPick }) {
  const { features } = useAuth();
  const options = OPTIONS.filter((o) => o.kind !== 'story' || features.stories);
  return (
    <div className="list grouped menu-list">
      {options.map((o) => (
        <button key={o.kind} type="button" className="row" onClick={() => onPick(o.kind)}>
          <span className={`badge ${o.tone}`}>
            <Icon name={o.icon} size={21} />
          </span>
          <span className="body">
            <span className="title">{o.title}</span>
            <span className="sub">{o.sub}</span>
          </span>
          <Icon name="chevron-left" size={18} className="chevron" />
        </button>
      ))}
    </div>
  );
}
