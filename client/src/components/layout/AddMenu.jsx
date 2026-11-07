const OPTIONS = [
  { kind: 'story', emoji: '✨', title: 'סטורי', sub: 'ל־24 שעות: תמונה, טקסט או המלצה' },
  { kind: 'memory', emoji: '📸', title: 'חוויה משותפת', sub: 'לתעד רגע שלא רוצים לשכוח' },
  { kind: 'event', emoji: '📅', title: 'אירוע / תאריך חשוב', sub: 'יום נישואין, יום הולדת...' },
  { kind: 'date', emoji: '🍷', title: 'דייט או יציאה', sub: 'נזכיר לכם כשזה מתקרב' },
  { kind: 'idea', emoji: '💡', title: 'רעיון', sub: 'לדייט, למתנה או לברכה' },
];

export default function AddMenu({ onPick }) {
  return (
    <div className="list menu-list">
      {OPTIONS.map((o) => (
        <button key={o.kind} type="button" className="row" onClick={() => onPick(o.kind)}>
          <span className="badge">{o.emoji}</span>
          <span className="body">
            <span className="title">{o.title}</span>
            <span className="sub">{o.sub}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
