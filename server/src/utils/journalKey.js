import { createHash } from 'node:crypto';

/** What a copy says a journal is, without its id: a restore knows by it whether it's the same one. */
export const journalKey = (spaceId) => createHash('sha256').update(`journal:${spaceId}`).digest('hex').slice(0, 16);
