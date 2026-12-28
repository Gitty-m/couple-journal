import { yearsSince } from '../../utils/dates.js';
import { countLabel } from '../../utils/text.js';

/** " · 5 שנים" (or " · 5" for a birthday) for a yearly event happening on `date`; empty otherwise. */
export function occurrenceSuffix(event, date) {
  if (!event.yearly) return '';
  const years = yearsSince(event, date);
  if (years <= 0) return '';
  return event.type === 'birthday' ? ` · ${years}` : ` · ${countLabel(years, 'שנה', 'שנים', 'שנתיים')}`;
}
