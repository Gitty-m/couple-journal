import Icon from '../common/Icon.jsx';

const OPTIONS = [
  { kind: 'story', icon: 'sparkles', title: 'סטורי', sub: 'ל־24 שעות: תמונה, טקסט או המלצה' },
  { kind: 'memory', icon: 'image', title: 'חוויה משותפת', sub: 'לתעד רגע שלא רוצים לשכוח' },
  { kind: 'event', icon: 'calendar', title: 'אירוע / תאריך חשוב', sub: 'יום נישואין, יום הולדת...' },
  { kind: 'date', icon: 'wine', title: 'דייט או יציאה', sub: 'נזכיר לכם כשזה מתקרב' },
  { kind: 'idea', icon: 'lightbulb', title: 'רעיון', sub: 'לדייט, למתנה או לברכה' },
];

export default function AddMenu({ onPick }) {
  return (
    <div className="list menu-list">
      {OPTIONS.map((o) => (
        <button key={o.kind} type="button" className="row" onClick={() => onPick(o.kind)}>
          <span className="badge">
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
