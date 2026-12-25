import { Op, UniqueConstraintError } from 'sequelize';
import { Event, PushSubscription, SentReminder, SpaceMember } from '../models/index.js';
// The same arithmetic the calendar on the screen uses, so a reminder comes for the day the app shows, by either calendar.
import { addDays, daysBetween, occurrencesBetween, toIsoDate } from '../../../client/src/utils/dates.js';
import { pushService } from './push.service.js';

const TIME_ZONE = 'Asia/Jerusalem';
/** Reminders go out only in the daytime, Israel time: none wakes anyone up. */
const FIRST_HOUR = 9;
const LAST_HOUR = 21;
/** A week before, the day before, and on the day. */
const DAYS_BEFORE = { 7: 'בעוד שבוע', 1: 'מחר', 0: 'היום' };
const KEEP_SENT_MS = 30 * 24 * 60 * 60 * 1000;
/** Which of those a weekly or a monthly event gets: a week before a weekly one is the day of the one before. */
const remindsOn = ({ repeat }) => ({ weekly: [0], monthly: [1, 0] })[repeat] ?? [7, 1, 0];

/** The hour and the date in Israel now, whatever clock the server's computer keeps. */
function israelNow(now) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, Number(value)]),
  );
  return { hour: parts.hour, today: new Date(parts.year, parts.month - 1, parts.day) };
}

/** The events of every space the user is in, as the calendar reads them. Deleted ones are in the trash, not here. */
async function eventsOf(userId) {
  const memberships = await SpaceMember.findAll({ where: { userId }, attributes: ['spaceId'] });
  const events = await Event.findAll({ where: { spaceId: memberships.map((m) => m.spaceId) } });
  return events.map((event) => event.get({ plain: true }));
}

/**
 * One reminder, unless it already went. Returns whether a phone got it. When none did, but one may next hour (no
 * connection, say), it isn't marked as sent.
 */
async function remind(userId, { event, date, daysLeft }, now) {
  const day = toIsoDate(date);
  const key = `${userId}:${event.id}:${day}:${daysLeft}`;
  try {
    await SentReminder.create({ key, sentAt: now });
  } catch (err) {
    if (err instanceof UniqueConstraintError) return false; // Already went
    throw err;
  }
  const { delivered, failed } = await pushService.sendTo(userId, {
    title: 'יומן זוגי',
    body: `${DAYS_BEFORE[daysLeft]}: ${event.title}`,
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
   * daytime it waits. What the notification says is the event's name and when: nothing else from the journal.
   * Returns how many went.
   */
  async sendDue(now = new Date()) {
    const { hour, today } = israelNow(now);
    if (hour < FIRST_HOUR || hour >= LAST_HOUR) return 0;

    const users = await PushSubscription.findAll({ attributes: ['userId'], group: ['userId'] });
    let sent = 0;
    for (const { userId } of users) {
      const occurrences = occurrencesBetween(await eventsOf(userId), today, addDays(today, 7));
      for (const { event, date } of occurrences) {
        const daysLeft = daysBetween(today, date);
        const due = DAYS_BEFORE[daysLeft] && remindsOn(event).includes(daysLeft);
        if (due && (await remind(userId, { event, date, daysLeft }, now))) sent += 1;
      }
    }
    return sent;
  },

  async removeOld(now = new Date()) {
    await SentReminder.destroy({ where: { sentAt: { [Op.lt]: new Date(now.getTime() - KEEP_SENT_MS) } } });
  },
};
