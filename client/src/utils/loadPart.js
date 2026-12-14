import { appVersion } from '../api/appVersion.js';

/**
 * Fetches a part of the app that isn't in the main file (`importer`: () => import('…')). When it can't be, the error says
 * what to do (`action`, see LoadStatus): after an update the old parts are gone, and only the new version has them.
 */
export async function loadPart(importer) {
  try {
    return await importer();
  } catch (cause) {
    const error = new Error('החלק הזה של היומן התחלף בגרסה חדשה. אחרי עדכון הוא ייפתח.', { cause });
    if (await appVersion.check()) {
      error.status = 410;
      error.action = { label: 'לעדכן עכשיו', run: () => window.location.reload() };
    }
    throw error;
  }
}
