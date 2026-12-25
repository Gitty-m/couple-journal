import { formatDate, isSameDay, occurrencesBetween, parseIsoDate, upcomingEvents } from '../../utils/dates.js';
import { holidayOn } from '../../utils/holidays.js';
import { countLabel } from '../../utils/text.js';
import { SHOWN, dayName, onDay, whenIs } from './answerParts.js';
import { bestMatches, matchingEvents } from './matching.js';

const shortDate = (date) => formatDate(date, { day: 'numeric', month: 'long' });

const listed = (events, text) => ({
  text: events.length > SHOWN ? `${text} הנה הראשונים, והשאר בלוח השנה.` : text,
  events: events.slice(0, SHOWN),
});

/** What is in the calendar: on a day or between days, what comes next, and what was looked for. */
export function calendarAnswers(journal, answer) {
  return { show, upcoming, find };

  function show({ from, to }) {
    const oneDay = isSameDay(from, to);
    const label = oneDay ? dayName(from) : `${shortDate(from)} – ${shortDate(to)}`;
    const found = occurrencesBetween(journal.events, from, to).map(({ event, date }) => onDay(event, date));
    const holiday = oneDay && journal.showHebrew ? holidayOn(from) : null;
    journal.showDay(found[0]?.next > from ? found[0].next : from);
    const day = holiday ? `${label}, ${holiday}` : label;
    if (!found.length)
      return {
        text: `${day}: עוד לא קבוע כלום.`,
        buttons: [
          {
            label: 'לקבוע משהו',
            run: () =>
              oneDay
                ? answer({ action: 'add', title: '', type: 'other', date: from })
                : answer({ action: 'suggest', category: 'dates' }),
          },
          ...(oneDay
            ? [{ label: 'רעיון לדייט', run: () => answer({ action: 'suggest', category: 'dates', date: from }) }]
            : []),
        ],
      };
    return listed(found, `${day}: ${countLabel(found.length, 'אירוע אחד', 'אירועים')}.`);
  }

  function upcoming() {
    const events = upcomingEvents(journal.events);
    if (!events.length)
      return {
        text: 'עוד לא קבוע כלום.',
        buttons: [{ label: 'רעיון לדייט', run: () => answer({ action: 'suggest', category: 'dates' }) }],
      };
    return { text: 'זה מה שמחכה לכם:', events: events.slice(0, SHOWN) };
  }

  function find(command) {
    const events = matchingEvents(journal.events, command);
    const memories = bestMatches(journal.memories, command, (memory, date) =>
      isSameDay(parseIsoDate(memory.date), date),
    );
    if (!events.length && !memories.length) return { text: `לא מצאתי ביומן "${command.title}".` };
    const [first] = events;
    const text = first && first.daysLeft >= 0 ? `${first.title}: ${whenIs(first)}.` : 'זה מה שמצאתי:';
    return { text, events: events.slice(0, SHOWN), memories: memories.slice(0, SHOWN) };
  }
}
