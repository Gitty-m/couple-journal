import { TRASH_DAYS } from '../../../client/src/constants/limits.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** What was deleted before this moment is past its time in the trash. */
export const trashCutoff = () => new Date(Date.now() - TRASH_DAYS * DAY_MS);

/** Whole days left in the trash for what was deleted at `deletedAt`. */
export const daysLeftInTrash = (deletedAt) => Math.ceil((deletedAt - trashCutoff()) / DAY_MS);
