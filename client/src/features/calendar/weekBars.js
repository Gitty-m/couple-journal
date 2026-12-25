import { addDays, daysBetween } from '../../utils/dates.js';

/**
 * The bars of one week: each occurrence that goes on for days, as
 * { occurrence, first, days, lane, startsBefore, goesOn }. `first` is the place in the week (0 to 6) of its first day there and
 * `days` how many of the week it covers. `lane` is its line, the first that is free all along, so that bars never cross.
 * `items`: the occurrences of each of the seven days, in their order.
 */
export function weekBars(week, items) {
  const bars = [];
  const seen = new Set();
  for (const occurrence of items.flat()) {
    if (!occurrence.end || seen.has(occurrence.event.id)) continue;
    seen.add(occurrence.event.id);
    const startsBefore = occurrence.date < week[0];
    const goesOn = occurrence.end > week[6];
    const first = startsBefore ? 0 : daysBetween(week[0], occurrence.date);
    const last = goesOn ? 6 : daysBetween(week[0], occurrence.end);
    const meets = (bar) => bar.first <= last && bar.first + bar.days > first;
    let lane = 0;
    while (bars.some((bar) => bar.lane === lane && meets(bar))) lane += 1;
    bars.push({ occurrence, first, days: last - first + 1, lane, startsBefore, goesOn });
  }
  return bars;
}

/** The lines of a day, up to the last one with a bar on it: { bar, isFirst } or null for an empty line. */
export function lanesOf(bars, place) {
  const here = bars.filter((bar) => bar.first <= place && bar.first + bar.days > place);
  const count = Math.max(0, ...here.map((bar) => bar.lane + 1));
  return Array.from({ length: count }, (_, lane) => {
    const bar = here.find((one) => one.lane === lane);
    return bar ? { bar, isFirst: bar.first === place } : null;
  });
}

/** Which of its days a day is, in words: "יום 2 מתוך 5". */
export const dayOfSpan = ({ date, end }, day) =>
  `יום ${daysBetween(date, day) + 1} מתוך ${daysBetween(date, addDays(end, 1))}`;
