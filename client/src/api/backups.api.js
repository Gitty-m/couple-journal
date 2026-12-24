import { http } from './http.js';

export const backupsApi = {
  /** { supported, auto, latestAt, sameDisk }: the computer the journal runs on makes a backup by itself once a day. */
  status: () => http.get('/backups/status'),
};
