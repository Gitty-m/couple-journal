import { Op, UniqueConstraintError } from 'sequelize';
import { Event, PushSubscription, SentReminder } from '../models/index.js';
// The same arithmetic the calendar on the screen uses, so a reminder comes for the day the app shows, by either calendar.
import { addDays, daysBetween, occurrencesBetween, spanLabel, toIsoDate } from '../../../client/src/utils/dates.js';
import { pushService } from './push.service.js';
import { spaceService } from './space.service.js';

const TIME_ZONE = 'Asia/Jerusalem';
/** Reminders go out only in the daytime, Israel time: none wakes anyone up. */
const FIRST_HOUR = 9;
const LAST_HOUR = 21;
/** A week before, the day before, and on the day. */
const DAYS_BEFORE = { 7: 'בעוד שבוע', 1: 'מחר', 0: 'היום' };
const KEEP_SENT_MS = 30 * 24 * 60 * 60 * 1000;
/** At an hour before this one, a reminder in the morning of the day itself comes too late, or just as it begins. */
const EARLY = '10:00';
/**
 * Which of those a weekly or a monthly event gets: a week before a weekly one is the day of the one before. A weekly one
 * early in the morning is told of the day before.
 */
const remindsOn = ({ repeat, time }) =>
  ({ weekly: [time && time < EARLY ? 1 : 0], monthly: [1, 0] })[repeat] ?? [7, 1, 0];

/** The hour, the time ("18:05") and the date in Israel now, whatever clock the server's computer keeps. */
function israelNow(now) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, Number(value)]),
  );
  const time = [parts.hour, parts.minute].map((n) => String(n).padStart(2, '0')).join(':');
  return { hour: parts.hour, time, today: new Date(parts.year, parts.month - 1, parts.day) };
}

/** The events of the user's journals of now (one that ended is closed to both), as the calendar reads them. */
async function eventsOf(userId) {
  const spaces = await spaceService.listForUser(userId);
  const events = await Event.findAll({ where: { spaceId: spaces.map((space) => space.id) } });
  return events.map((event) => event.get({ plain: true }));
}

/** "מחר ב־18:30: קניות", "בעוד שבוע: חופשה, 3–7 בפברואר" */
function bodyOf({ title, date, endDate, time }, daysLeft) {
  const when = time ? `${DAYS_BEFORE[daysLeft]} ב־${time}` : DAYS_BEFORE[daysLeft];
  return `${when}: ${title}${endDate ? `, ${spanLabel(date, endDate)}` : ''}`;
}

/**
 * One reminder, unless it already went. Returns whether a phone got it. When none did, but one may next hour (no
 * connection, say), it isn't marked as sent.
 */
async function remind(userId, { event, date, daysLeft }, now) {
  const day = toIsoDate(date);
  // With its hour: one that moved is told of again, in place of the earlier one (`tag`)
  const key = [userId, event.id, day, daysLeft, event.time].filter((part) => part !== null).join(':');
  try {
    await SentReminder.create({ key, sentAt: now });
  } catch (err) {
    if (err instanceof UniqueConstraintError) return false; // Already went
    throw err;
  }
  const { delivered, failed } = await pushService.sendTo(userId, {
    title: 'יומן זוגי',
    body: bodyOf(event, daysLeft),
    url: '/events',
    // A later reminder of the same day replaces the earlier one on the phone.
    tag: `event-${event.id}-${day}`,
  });
  if (!delivered && failed) await SentReminder.destroy({ where: { key } });
  return delivered > 0;
}

export const reminderService = {
  /**
   * Sends whatever reminder is due now to each user who turned reminders on, each once. Runs every hour; outside the
   * daytime it waits. One of today whose hour has passed stays quiet. What the notification says is the event's name and when: nothing else from the journal.
   * Returns how many went.
   */
  async sendDue(now = new Date()) {
    const { hour, time, today } = israelNow(now);
    if (hour < FIRST_HOUR || hour >= LAST_HOUR) return 0;

    const users = await PushSubscription.findAll({ attributes: ['userId'], group: ['userId'] });
    let sent = 0;
    for (const { userId } of users) {
      const occurrences = occurrencesBetween(await eventsOf(userId), today, addDays(today, 7));
      for (const { event, date } of occurrences) {
        const daysLeft = daysBetween(today, date);
        const isOver = daysLeft === 0 && event.time && event.time <= time;
        const due = DAYS_BEFORE[daysLeft] && remindsOn(event).includes(daysLeft) && !isOver;
        if (due && (await remind(userId, { event, date, daysLeft }, now))) sent += 1;
      }
    }
    return sent;
  },

  async removeOld(now = new Date()) {
    await SentReminder.destroy({ where: { sentAt: { [Op.lt]: new Date(now.getTime() - KEEP_SENT_MS) } } });
  },
};
