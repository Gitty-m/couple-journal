/**
 * How long what was deleted stays in the backups, as the server keeps them (backup.service.js): the last BACKUP_KEEP
 * daily copies, one a day while it runs; the last BACKUP_KEEP copies of the database made before an update that changes
 * it; and nothing it no longer writes to (a drive unplugged, a folder no longer chosen) is ever deleted by it. One text
 * for every place that tells it, so they can't say different things.
 */
export const BACKUPS_TURN_OVER =
  'נשמרים רק הגיבויים האחרונים (7 של כל סוג, אם לא שינו את זה בהגדרות השרת), ומה שנמחק יוצא מהם כשגיבויים חדשים מחליפים אותם: גיבוי יומי נעשה פעם ביום שהמחשב דולק, אם הגיבוי היומי לא כובה, ועותק של הנתונים נעשה לפני עדכון של היומן ומתחלף רק בעדכונים הבאים. בכונן שנותק, או בתיקייה שכבר לא בוחרים בה לגיבויים, הגיבויים נשארים עד שמוחקים אותם ביד.';
