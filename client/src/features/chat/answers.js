import { startOfToday, timeSince, toIsoDate } from '../../utils/dates.js';
import { countLabel } from '../../utils/text.js';
import { calendarAnswers } from './calendarAnswers.js';
import { eventAnswers } from './eventAnswers.js';
import { ideaAnswers } from './ideaAnswers.js';

/**
 * What the chat does with a command (see understand.js), and what it says. An answer is
 * { text, events, memories, ideas, buttons, next }: `events` have `next` and `daysLeft`, `ideas` and `buttons` are
 * { label, run }, where `run` may return the next answer, and `next(input, command)` reads what is written right after a
 * question (`command`: what it would mean by itself, and a third, `answer`, does such a command), or returns null when it isn't an answer to it.
 *
 * `journal`: { spaceId, isPrivate, coupleSpace, isSharedItem, relationshipStart, events, memories, showHebrew,
 * openDialog, refreshData, showDay, goTo }.
 */

const PAGES = {
  import: '/memories/import',
  places: '/places',
  memories: '/memories',
  ideas: '/ideas',
  events: '/events',
  settings: '/settings',
};

/** Examples for whoever doesn't know what can be asked. */
export const EXAMPLES = ['מה יש לנו השבוע?', 'רעיון לדייט', 'דייט ביום חמישי'];

const HELP = {
  text: 'אני יכול לקבוע, להזיז ולבטל אירועים, להציע רעיונות ולשמור אותם, ולמצוא דברים ביומן. למשל:',
  examples: [
    'תקבע סרט מחר',
    'תעביר את הסרט ליום ראשון',
    'מה יש לנו החודש?',
    'רעיון למתנה',
    'תשמור רעיון: צניחה חופשית',
  ],
};

/** One handler for each command. They reach one another through `answer`, as if it had been asked for. */
export function createAnswers(journal) {
  const answer = (command) => handlers[command.action](command);
  const handlers = {
    ...eventAnswers(journal, answer),
    ...calendarAnswers(journal, answer),
    ...ideaAnswers(journal, answer),
    remember,
    together,
    open,
    help: () => HELP,
    thanks: () => ({ text: 'בשמחה. אני כאן.' }),
  };
  return answer;

  function remember({ title, date, text }) {
    journal.openDialog('memory', { title, date: toIsoDate(date ?? startOfToday()), text });
    return { text: 'פתחתי חוויה חדשה עם מה שכתבתם. אפשר להוסיף תמונות ולשמור.' };
  }

  function together() {
    if (!journal.relationshipStart) return { text: 'עוד לא כתבתם ממתי אתם ביחד. אפשר להוסיף את זה ב"אנחנו".' };
    const { years, months, totalDays } = timeSince(journal.relationshipStart);
    const parts = [
      years && countLabel(years, 'שנה', 'שנים', 'שנתיים'),
      months && countLabel(months, 'חודש', 'חודשים', 'חודשיים'),
    ].filter(Boolean);
    const days = `${totalDays.toLocaleString('he-IL')} ימים`;
    return { text: `אתם ביחד כבר ${parts.length ? `${parts.join(' ו-')}, שהם ${days}` : days}.` };
  }

  function open({ page }) {
    journal.goTo(PAGES[page]);
    return null;
  }
}
