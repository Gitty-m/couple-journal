import { http } from './http.js';

export const backupsApi = {
  /**
   * { supported, auto, latestAt, dir, chosen, reachable, sameDisk, canChoose }: the computer the journal runs on makes
   * a backup by itself once a day. `canChoose`: this page is open at that computer, where the drive is chosen.
   */
  status: () => http.get('/backups/status'),
  /** { drives: [{ path, freeBytes, totalBytes }] }: that computer's drives, other than the journal's own. */
  drives: () => http.get('/backups/drives'),
  /** Backs up to the drive now, and daily from now on. Answers the new status. */
  chooseDrive: (drive) => http.put('/backups/drive', { drive }, { patient: true }),
  /** Back to the computer's own folder. Answers the new status. */
  forgetDrive: () => http.delete('/backups/drive'),
};
