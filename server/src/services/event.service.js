import { Op } from 'sequelize';
import { Event, sequelize } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { createSpaceScopedCrudService } from './spaceScopedCrud.service.js';
import { spaceService } from './space.service.js';

const NOT_FOUND = 'האירוע לא נמצא';

const crud = createSpaceScopedCrudService(Event, {
  order: [['date', 'ASC']],
  notFoundMessage: NOT_FOUND,
});

/** The Hebrew date matters only to an event that returns every year by it: any other is kept as a regular one. */
const calendarOf = ({ yearly, calendar, afterSunset }) =>
  yearly && calendar === 'hebrew' ? { calendar, afterSunset } : { calendar: 'gregorian', afterSunset: false };

/**
 * A weekly or monthly return, and its end, only for an event that isn't yearly; an end before the date is refused.
 * Without a repeat there is no end.
 */
function repeatOf({ yearly, repeat, repeatUntil, date }) {
  if (yearly || !repeat) return { repeat: null, repeatUntil: null };
  if (repeatUntil && repeatUntil < date) throw AppError.badRequest('החזרה צריכה להיגמר אחרי התאריך של האירוע');
  return { repeat, repeatUntil: repeatUntil ?? null };
}

/**
 * The last day, only for an event that happens once: one that returns has none. The day itself is no end, and one before
 * it is refused.
 */
function endOf({ yearly, repeat, date, endDate }) {
  if (yearly || repeat || !endDate || endDate === date) return { endDate: null };
  if (endDate < date) throw AppError.badRequest('תאריך הסיום צריך להיות אחרי תאריך ההתחלה');
  return { endDate };
}

/** An edit that moves only the first day (from the chat, or an app from before there was an end) moves the last with it. */
function endMovedWith(event, { date, endDate }) {
  if (!event.endDate || !date || endDate !== undefined) return {};
  const end = new Date(Date.parse(event.endDate) + Date.parse(date) - Date.parse(event.date));
  return { endDate: end.toISOString().slice(0, 10) };
}

export const eventService = {
  ...crud,

  create(space, userId, data) {
    return crud.create(space, userId, { ...data, ...calendarOf(data), ...repeatOf(data), ...endOf(data) });
  },

  /** `revision`: the version that was edited (findToEdit). */
  update(space, id, { revision, ...data }) {
    return sequelize.transaction(async (transaction) => {
      const event = await crud.findToEdit(space, id, revision, { transaction });
      event.set({ ...data, ...endMovedWith(event, data) });
      event.set(calendarOf(event));
      event.set(repeatOf(event));
      event.set(endOf(event));
      return event.save({ transaction });
    });
  },

  /**
   * Checks that a memory may point at this event: one in any of the user's journals. It may have just gone to the
   * trash, so a partner deleting it doesn't stop a memory that is being written about it.
   */
  async checkLinkable(userId, id, { transaction } = {}) {
    const spaceIds = await spaceService.activeIdsOf(userId, { transaction });
    const where = { id, spaceId: { [Op.in]: spaceIds } };
    if (!(await Event.count({ where, paranoid: false, transaction }))) throw AppError.notFound(NOT_FOUND);
  },

  /** "לא הפעם": stops asking how it was, for both partners. */
  async dismissRecap(space, id) {
    const event = await crud.find(space, id);
    if (!event.recapDismissedAt) await event.update({ recapDismissedAt: new Date() });
  },
};
