import { useRef } from 'react';
import { useHebrewCalendar } from '../../context/HebrewCalendarContext.jsx';
import { addDays, movedTo, parseIsoDate } from '../../utils/dates.js';
import { formatHebrew } from '../../utils/hebrewDate.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';

/** How it returns: one value for the form's `yearly` and `repeat`. */
const RETURNS = [
  ['none', 'לא חוזר'],
  ['weekly', 'כל שבוע'],
  ['monthly', 'כל חודש'],
  ['yearly', 'כל שנה'],
];
const returnsOf = (form) => (form.yearly ? 'yearly' : (form.repeat ?? 'none'));
const fromReturns = (value) => ({
  yearly: value === 'yearly',
  repeat: value === 'weekly' || value === 'monthly' ? value : null,
});

const CALENDAR_OPTIONS = [
  { value: 'gregorian', label: 'לפי התאריך הלועזי' },
  { value: 'hebrew', label: 'לפי התאריך העברי' },
];

/**
 * When an event is, its hour, how it returns, and the last day of one that doesn't. One that returns by its Hebrew date already (`alreadyHebrew`) says so even where
 * Hebrew dates are switched off.
 */
export default function EventDateFields({ form, set, alreadyHebrew }) {
  const { showHebrew } = useHebrewCalendar();
  const offersHebrew = showHebrew || alreadyHebrew;
  const byHebrew = form.yearly && form.calendar === 'hebrew';
  const hebrewDate =
    offersHebrew && form.date && formatHebrew(addDays(parseIsoDate(form.date), byHebrew && form.afterSunset ? 1 : 0));

  const before = useRef(form); // The dates when the first day began to change
  const keepDates = () => (before.current = { date: form.date, endDate: form.endDate });
  const isOnce = !form.yearly && !form.repeat;

  return (
    <>
      <div className="field-pair">
        <FormField
          label="תאריך"
          type="date"
          required
          value={form.date}
          onFocus={keepDates}
          onChange={(e) => set(movedTo(e.target.value, before.current))}
        />
        <FormField
          label="שעה (לא חובה)"
          type="time"
          value={form.time ?? ''}
          onChange={(e) => set({ time: e.target.value || null })}
          onClear={() => set({ time: null })}
        />
      </div>
      {hebrewDate && <p className="muted hint">{hebrewDate}</p>}
      <FormField label="חוזר" as="select" value={returnsOf(form)} onChange={(e) => set(fromReturns(e.target.value))}>
        {RETURNS.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </FormField>
      {isOnce && (
        <FormField
          label="תאריך סיום, למשל לחופשה (לא חובה)"
          type="date"
          min={form.date || undefined}
          value={form.endDate ?? ''}
          onChange={(e) => set({ endDate: e.target.value || null })}
          onClear={() => set({ endDate: null })}
        />
      )}
      {form.repeat && !form.yearly && (
        <FormField
          label="עד מתי? (אפשר להשאיר ריק)"
          type="date"
          min={form.date || undefined}
          value={form.repeatUntil ?? ''}
          onChange={(e) => set({ repeatUntil: e.target.value || null })}
        />
      )}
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
