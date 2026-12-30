/**
 * How long what was deleted stays in the backups, as the server keeps them (backup.service.js: the last BACKUP_KEEP
 * copies, one a day while it runs, and one before an update that changes the database). One text for every place that
 * tells it, so they can't say different things.
 */
export const BACKUPS_TURN_OVER =
  'נשמרים רק הגיבויים האחרונים, ומה שנמחק יוצא מהם כשגיבויים חדשים מחליפים אותם. גיבוי חדש נעשה פעם ביום שהמחשב דולק, ולפני עדכון של היומן. בכונן נפרד שנותק מהמחשב, הגיבויים נשארים עד שמחברים אותו שוב.';
