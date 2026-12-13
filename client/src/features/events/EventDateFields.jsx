import { useHebrewCalendar } from '../../context/HebrewCalendarContext.jsx';
import { addDays, parseIsoDate } from '../../utils/dates.js';
import { formatHebrew } from '../../utils/hebrewDate.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';

const CALENDAR_OPTIONS = [
  { value: 'gregorian', label: 'לפי התאריך הלועזי' },
  { value: 'hebrew', label: 'לפי התאריך העברי' },
];

/**
 * When an event is, and how it returns. One that returns by its Hebrew date already (`alreadyHebrew`) says so even where
 * Hebrew dates are switched off.
 */
export default function EventDateFields({ form, set, alreadyHebrew }) {
  const { showHebrew } = useHebrewCalendar();
  const offersHebrew = showHebrew || alreadyHebrew;
  const byHebrew = form.yearly && form.calendar === 'hebrew';
  const hebrewDate =
    offersHebrew && form.date && formatHebrew(addDays(parseIsoDate(form.date), byHebrew && form.afterSunset ? 1 : 0));

  return (
    <>
      <FormField label="תאריך" type="date" required value={form.date} onChange={(e) => set({ date: e.target.value })} />
      {hebrewDate && <p className="muted hint">{hebrewDate}</p>}
      <label className="check">
        <input type="checkbox" checked={form.yearly} onChange={(e) => set({ yearly: e.target.checked })} />
        חוזר כל שנה
      </label>
      {form.yearly && offersHebrew && (
        <ChoiceChips
          name="calendar"
          label="לפי איזה תאריך הוא חוזר?"
          options={CALENDAR_OPTIONS}
          value={form.calendar}
          onChange={(calendar) => set({ calendar })}
        />
      )}
      {byHebrew && (
        <label className="check">
          <input type="checkbox" checked={form.afterSunset} onChange={(e) => set({ afterSunset: e.target.checked })} />
          היה אחרי השקיעה
        </label>
      )}
    </>
  );
}
