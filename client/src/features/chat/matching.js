import { isSameDay, lastDayOf, parseIsoDate, pastEvents, upcomingEvents } from '../../utils/dates.js';
import { onDay } from './answerParts.js';
import { plainText } from './dateWords.js';

const SMALL_WORDS = new Set(['של', 'את', 'עם', 'לנו', 'שלנו', 'לי', 'שלי', 'האירוע', 'אירוע', 'על', 'אל', 'אצל']);

/** Words for a whole type of events: "הדייט" may be the dinner on Thursday, though its name doesn't say so. */
const TYPE_NAMES = { דייט: 'date', חופשה: 'trip', טיול: 'trip', טיסה: 'trip' };
const BY_TYPE = 0.8;

const wordsOf = (text) =>
  plainText(text)
    .split(/[\s,.:;!?"'()-]+/)
    .filter((word) => word.length > 1 && !SMALL_WORDS.has(word));

/** A word without the letter before it: "הסרט", "לסרט" → "סרט". */
const bare = (word) => (word.length > 3 ? word.replace(/^[הבלמוש]/, '') : word);
const alike = (a, b) => a === b || bare(a) === bare(b) || bare(a) === b || a === bare(b);

/** How much of what was said the text has, from 0 to 1. The name itself counts for more than only its type. */
function likeness(said, text, type) {
  if (!said.length) return 1;
  const words = wordsOf(text);
  const fits = (word) => {
    if (words.some((other) => alike(word, other))) return 1;
    return type && (TYPE_NAMES[word] ?? TYPE_NAMES[bare(word)]) === type ? BY_TYPE : 0;
  };
  return said.reduce((sum, word) => sum + fits(word), 0) / said.length;
}

/**
 * The items that fit best what was said (`title`, and a `date` when there was one): all that fit equally well, or none
 * when only half of the words fit, or less. `isOn(item, date)`: whether it's on that day.
 */
export function bestMatches(items, { title, date }, isOn) {
  const said = wordsOf(title ?? '');
  const scored = items
    .filter((item) => !date || isOn(item, date))
    .map((item) => ({ item, score: likeness(said, `${item.title} ${item.place ?? ''}`, item.type) }));
  const best = Math.max(...scored.map(({ score }) => score), 0);
  return best <= 0.5 ? [] : scored.filter(({ score }) => score === best).map(({ item }) => item);
}

/** On its day, or on any of the days it goes on for. */
const isEventOn = (event, date) =>
  event.endDate ? date >= event.next && date <= lastDayOf(event) : isSameDay(event.next, date);

/** The events a command is about: of those still ahead, or else of those that passed. */
export function matchingEvents(events, command) {
  const ahead = bestMatches(upcomingEvents(events), command, isEventOn);
  // The hour it's at now, when several fit ("לבטל את הפגישה של 18:00", "להעביר מ-18:00 ל-20:00")
  const hour = command.action === 'delete' ? command.hour?.time : command.hour?.from;
  const atThatHour = hour ? ahead.filter((event) => event.time === hour) : [];
  if (ahead.length) return atThatHour.length ? atThatHour : ahead;
  const past = pastEvents(events).map((event) => onDay(event, parseIsoDate(event.date)));
  return bestMatches(past, command, isEventOn);
}
