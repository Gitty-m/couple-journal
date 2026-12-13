import { useHebrewCalendar } from '../../context/HebrewCalendarContext.jsx';

/** The switch in the settings for the Hebrew side of the calendar. It changes right away, on this device only. */
export default function HebrewDatesSetting() {
  const { showHebrew, setShowHebrew } = useHebrewCalendar();
  return (
    <section>
      <h2 className="section-title">לוח השנה</h2>
      <div className="card">
        <label className="check">
          <input type="checkbox" checked={showHebrew} onChange={(e) => setShowHebrew(e.target.checked)} />
          תאריכים עבריים וחגים
        </label>
        <p className="muted hint">בלוח השנה, ליד התאריכים הלועזיים. הבחירה נשמרת במכשיר הזה.</p>
      </div>
    </section>
  );
}
