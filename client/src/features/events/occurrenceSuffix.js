import { parseIsoDate } from '../../utils/dates.js';

/** " · 5 שנים" (or " · 5" for a birthday) for a yearly event happening on `date`; empty otherwise. */
export function occurrenceSuffix(event, date) {
  if (!event.yearly) return '';
  const years = date.getFullYear() - parseIsoDate(event.date).getFullYear();
  if (years <= 0) return '';
  return event.type === 'birthday' ? ` · ${years}` : ` · ${years} שנים`;
}
