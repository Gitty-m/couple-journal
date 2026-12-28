import {
  daysUntil,
  formatDate,
  isSameDay,
  occurrencesBetween,
  parseIsoDate,
  relativeDayLabel,
  startOfToday,
  upcomingEvents,
} from '../../utils/dates.js';
import { holidayOn } from '../../utils/holidays.js';
import { countLabel } from '../../utils/text.js';
import { SHOWN, dayName, onDay, whenIs } from './answerParts.js';
import { holidayOf, nextHoliday } from './dateWords.js';
import { bestMatches, matchingEvents } from './matching.js';

const shortDate = (date) => formatDate(date, { day: 'numeric', month: 'long' });

const listed = (events, text) => ({
  text: events.length > SHOWN ? `${text} הנה הראשונים, והשאר בלוח השנה.` : text,
  events: events.slice(0, SHOWN),
});

/** What is in the calendar: on a day or between days, what comes next, what was, and what was looked for. */
export function calendarAnswers(journal, answer) {
  return { show, upcoming, find, recall, holiday };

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
    if (!events.length && !memories.length)
      return { text: command.title ? `לא מצאתי ביומן "${command.title}".` : 'לא מצאתי ביומן משהו מהיום הזה.' };
    const [first] = events;
    const text = first && first.daysLeft >= 0 ? `${first.title}: ${whenIs(first)}.` : 'זה מה שמצאתי:';
    return { text, events: events.slice(0, SHOWN), memories: memories.slice(0, SHOWN) };
  }

  /** What is written of a time that passed, or of something in it: memories first, and what was in the calendar. */
  function recall({ title, from, to }) {
    const isIn = (date) => !from || (date >= from && date <= to);
    const written = journal.memories.filter((memory) => isIn(parseIsoDate(memory.date)));
    const memories = title ? bestMatches(written, { title }) : written;
    const were = from ? occurrencesBetween(journal.events, from, new Date(Math.min(to, Date.now()))) : [];
    const events = were
      .map(({ event, date }) => onDay(event, date))
      .filter((event) => !title || bestMatches([event], { title }).length);
    if (!memories.length && !events.length)
      return {
        text: title ? `לא מצאתי ביומן "${title}"${from ? ' מהזמן הזה' : ''}.` : 'לא מצאתי ביומן משהו מהזמן הזה.',
      };
    const found = [
      memories.length > 0 && countLabel(memories.length, 'חוויה אחת', 'חוויות'),
      events.length > 0 && countLabel(events.length, 'אירוע אחד', 'אירועים'),
    ].filter(Boolean);
    const isMore = memories.length > SHOWN;
    return {
      text: `מצאתי ${found.join(' ו־')}.${isMore ? ' הנה האחרונות:' : ''}`,
      memories: memories.slice(0, SHOWN),
      events: events.slice(0, SHOWN),
      buttons: isMore ? [{ label: 'לכל החוויות', run: () => answer({ action: 'open', page: 'memories' }) }] : [],
    };
  }

  /** "מתי חנוכה?", and what is set for it. */
  function holiday({ name, year }) {
    const { from, to } = year ? holidayOf(name, year) : nextHoliday(name, startOfToday());
    const until = isSameDay(from, to) ? '' : ` עד ${dayName(to)}`;
    const events = year ? [] : matchingEvents(journal.events, { title: name });
    if (daysUntil(to) < 0) return { text: `${name}: ${until ? 'מ' : ''}${dayName(from)}${until}.`, events };
    if (daysUntil(from) <= 0) return { text: until ? `${name} עכשיו,${until}.` : `${name} היום.`, events };
    const ahead = daysUntil(from) > 1 ? `, ${relativeDayLabel(daysUntil(from))}` : '';
    return { text: `${name}: ${until ? 'מ' : ''}${dayName(from)}${until}${ahead}.`, events: events.slice(0, SHOWN) };
  }
}
