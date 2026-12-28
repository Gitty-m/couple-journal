# API

[⬅ חזרה ל־README](../README.md)

כל הנתיבים מתחת ל־`/api`. נתיבים שמסומנים ב־🔒 דורשים התחברות. נתיבי התוכן נמצאים מתחת ל־`/spaces/:spaceId`, ורק חברי היומן יכולים לגשת אליהם.

| Method | נתיב | תיאור |
|--------|------|-------|
| GET | `/auth/config` | הגדרות ציבוריות (Google Client ID) |
| POST | `/auth/register` | הרשמה — אימייל וסיסמה בלבד |
| POST | `/auth/login` | התחברות |
| POST | `/auth/google` | התחברות או הרשמה עם Google |
| POST | `/auth/logout` | התנתקות: הכניסה הזו מפסיקה לעבוד גם בשרת, ושאר המכשירים נשארים מחוברים |
| POST | `/auth/recover` | `{ email, code, newPassword }` סיסמה חדשה עם קוד שחזור (פעם אחת), וכניסה. אותה תשובה לאימייל לא קיים ולקוד שגוי; 10 קודים שגויים בשעה לחשבון |
| POST | `/auth/logout-everywhere` 🔒 | התנתקות מכל המכשירים |
| GET | `/auth/sessions` 🔒 | המכשירים המחוברים לחשבון: `[{ id, device, createdAt, lastSeenAt, current }]` |
| DELETE | `/auth/sessions/:sessionId` 🔒 | ניתוק מכשיר אחד (גם המכשיר הזה, ואז העוגייה נמחקת) |
| GET / PATCH | `/users/me` 🔒 | הפרופיל |
| PUT | `/users/me/password` 🔒 | סיסמה חדשה (`currentPassword`, `newPassword`): שאר המכשירים מתנתקים |
| POST | `/users/me/recovery-code` 🔒 | `{ currentPassword }` קוד שחזור חדש `{ code }`, מוצג רק בתשובה הזו, ומחליף את הקודם |
| DELETE | `/users/me/recovery-code` 🔒 | מחיקת קוד השחזור |
| POST | `/users/me/restore` 🔒 | multipart `archive`: קובץ ה־ZIP של העותק. כל יומן בו חוזר ליומן מאותו סוג, פרטי ובשמי; מה שכבר קיים (אותו שם ותאריך) לא משתכפל. `{ memories, photos, events, ideas, alreadyThere, skipped, missingPhotos, noCouple, full }` |
| GET | `/spaces` 🔒 | היומנים של המשתמש: אישי וזוגי |
| POST | `/couple/invite` 🔒 | יצירת קוד הזמנה לבן/בת הזוג |
| POST | `/couple/join` 🔒 | הצטרפות עם קוד |
| PATCH / DELETE | `/couple` 🔒 | עדכון תאריך תחילת הזוגיות / ניתוק |
| GET / POST | `/spaces/:spaceId/events` 🔒 | אירועים. אפשר לתת `time` (‏`"18:30"`) ולאירוע חד־פעמי גם `endDate` (היום האחרון) |
| PATCH / DELETE | `/spaces/:spaceId/events/:id` 🔒 | עדכון של אירוע, או העברה לסל המחזור |
| GET / POST | `/spaces/:spaceId/memories` 🔒 | חוויות (כולל התמונות שלהן) |
| PATCH / DELETE | `/spaces/:spaceId/memories/:id` 🔒 | עדכון של חוויה, או העברה לסל המחזור |
| GET | `/spaces/:spaceId/trash` 🔒 | סל המחזור: מה שנמחק ב־30 הימים האחרונים, ותמונות, הקלטות וסרטונים שהוצאו מחוויות (`photos`, `media`), מי מחק וכמה ימים נשארו |
| POST | `/spaces/:spaceId/memories/:id/restore`, `/spaces/:spaceId/events/:id/restore`, `/spaces/:spaceId/ideas/:id/restore`, `/spaces/:spaceId/photos/:id/restore` 🔒 | שחזור מסל המחזור (תמונה חוזרת לסוף החוויה שלה) |
| DELETE | `/spaces/:spaceId/trash/memories/:id`, `/spaces/:spaceId/trash/events/:id`, `/spaces/:spaceId/trash/ideas/:id`, `/spaces/:spaceId/trash/photos/:id`, `/spaces/:spaceId/trash/media/:id` 🔒 | מחיקה לצמיתות (לפני 30 יום: רק מי שכתב) |
| GET | `/spaces/:spaceId/memories/:id/versions` 🔒 | מה היה כתוב בחוויה לפני כל עריכה ב־30 הימים האחרונים, ומי שינה |
| POST | `/spaces/:spaceId/memories/:id/versions/:versionId/restore` 🔒 | החזרת גרסה קודמת (נשמרת כעריכה, ומה שהיה כתוב נשמר כגרסה) |
| GET | `/spaces/:spaceId/news` 🔒 | מה בן/בת הזוג הוסיפו ביומן הזוגי מאז הביקור האחרון (הביקור הראשון מתחיל את הספירה) |
| POST | `/spaces/:spaceId/news/seen` 🔒 | ראיתי. `{ until }`: הזמן של הדבר החדש ביותר שהוצג, ובלעדיו הספירה מתחילה מעכשיו |
| GET | `/spaces/:spaceId/questions/today` 🔒 | שאלת היום ביומן הזוגי: התשובה שלי, והתשובה של בן/בת הזוג רק אחרי שגם אני עניתי |
| PUT | `/spaces/:spaceId/questions/today` 🔒 | `{ text }` התשובה שלי לשאלת היום (חדשה או מתוקנת) |
| GET | `/spaces/:spaceId/questions` 🔒 | ימים קודמים ששנינו ענינו בהם, מהחדש לישן |
| POST / PUT | `/push/subscriptions/partner-news` 🔒 | האם הדפדפן הזה (לפי ה־endpoint) מקבל הודעה כשבן/בת הזוג מוסיפים חוויה או אירוע |
| GET / POST | `/spaces/:spaceId/ideas` 🔒 | רעיונות (`?category=dates\|gifts\|wishes`) |
| DELETE | `/spaces/:spaceId/ideas/:id` 🔒 | רעיון עובר לסל המחזור |
| POST | `/spaces/:spaceId/{events\|memories\|ideas}/:id/move` 🔒 | העברה ליומן אחר (שיתוף ביומן הזוגי, או החזרה ליומן של מי שכתב) |
| POST | `/spaces/:spaceId/media` 🔒 | multipart `file` + `kind` (`audio` / `video`): הקלטה קולית או סרטון לחוויה, עד 20MB / 100MB. נבדק לפי הבתים הראשונים, ממתין עד שנשמר בחוויה (`mediaIds`) |
| GET | `/spaces/:spaceId/media/:id/file` 🔒 | הקובץ, רק לחברי היומן, עם הסוג שלו בלבד (תומך בניגון מנקודה) |
| DELETE | `/spaces/:spaceId/media/:id` 🔒 | מחיקת הקלטה שעוד לא נשמרה בחוויה |
| POST | `/spaces/:spaceId/media/:id/restore` 🔒 | החזרה מסל המחזור לסוף החוויה שלה |
| POST | `/spaces/:spaceId/photos` 🔒 | העלאת תמונה (multipart) |
| GET | `/spaces/:spaceId/photos/:id/file` 🔒 | קובץ התמונה (`?size=thumb` לתמונה קטנה) |
| DELETE | `/spaces/:spaceId/photos/:id` 🔒 | מחיקת תמונה שהעליתי ועוד לא נשמרה בחוויה |
| POST | `/spaces/:spaceId/photo-import/plan` 🔒 | חלוקת תמונות שהועלו לרגעים מוצעים. `knownPhotoIds`: תמונות שכבר נמצאות ביומן, ולא נכנסות לאף רגע |
| POST | `/spaces/:spaceId/photo-import` 🔒 | שמירת הרגעים שאושרו כחוויות |
| GET | `/idea-suggestions` 🔒 | רעיונות מומלצים מובנים |
| DELETE | `/users/me` 🔒 | מחיקת החשבון (`{ password }`, או `{ email }` לחשבון של Google בלבד). היומן המשותף נשאר אצל בן/בת הזוג |
| GET | `/couple/ended` 🔒 | יומנים משותפים שנותקו ב־30 הימים האחרונים: מתי, מי ניתק, ועד מתי אפשר להוריד עותק |
| GET | `/backups/status` 🔒 | מתי נעשה הגיבוי האחרון, איפה, והאם הכונן מחובר ונפרד מזה של היומן |
| GET / PUT | `/backups/drives`, `/backups/drive` 🔒 | הכוננים של המחשב שהיומן רץ עליו, ובחירה של אחד מהם לגיבוי. רק במחשב עצמו |
| GET | `/push/key` 🔒 | המפתח הציבורי של השרת, שהדפדפן נרשם איתו לתזכורות |
| POST / DELETE | `/push/subscriptions` 🔒 | הדפדפן הזה מקבל תזכורות (מה שנותן `PushSubscription.toJSON()`), או מפסיק (`{ endpoint }`) |
| POST | `/push/test` 🔒 | הודעת ניסיון לכל המכשירים של המשתמש שהפעילו תזכורות |

### רשת (פעולות בשם הפרופיל של היומן `:spaceId`)

| Method | נתיב | תיאור |
|--------|------|-------|
| GET / PATCH | `/spaces/:spaceId/profile` 🔒 | הפרופיל של היומן: שם, @שם משתמש, תיאור, פרטי/ציבורי |
| GET | `/spaces/:spaceId/profile/handle-check?handle=` 🔒 | האם שם המשתמש תקין ופנוי |
| PUT / DELETE | `/spaces/:spaceId/profile/avatar` 🔒 | תמונת פרופיל |
| PATCH | `/spaces/:spaceId/memories/:id/visibility` 🔒 | מי רואה חוויה: `private` / `link` / `public` |
| PUT | `/spaces/:spaceId/memories/:id/tags` 🔒 | מי מתויג בחוויה (ממתין לאישור) |
| GET | `/spaces/:spaceId/feed?tab=following\|explore` 🔒 | הפיד |
| GET / POST / DELETE | `/spaces/:spaceId/follows[/:profileId]` 🔒 | מעקב, וגם `/followers` (והסרת עוקב) |
| POST / DELETE | `/spaces/:spaceId/likes/:memoryId` 🔒 | לייק |
| POST / DELETE | `/spaces/:spaceId/comments[/:id]` 🔒 | תגובה, או תשובה לתגובה (`parentId`) |
| POST / DELETE | `/spaces/:spaceId/comments/:id/like` 🔒 | לייק לתגובה |
| GET / POST | `/spaces/:spaceId/tags/requests`, `/tags/:id/approve\|decline` 🔒 | בקשות תיוג |
| GET / POST / DELETE | `/spaces/:spaceId/stories[/:id]` 🔒 | סטוריז (multipart לתמונה), וגם `/:id/views` |
| GET / POST | `/spaces/:spaceId/notifications`, `/unread-count`, `/read` 🔒 | התראות |
| GET / POST / DELETE | `/spaces/:spaceId/blocks[/:profileId]` 🔒 | חסימות |
| GET / POST | `/spaces/:spaceId/privacy`, `/privacy/lockdown` 🔒 | מרכז הפרטיות, "להפוך הכול לפרטי" |

### קריאה ציבורית (עובדת גם בלי חשבון; מחוברים מוסיפים `?as=<spaceId>`)

| Method | נתיב | תיאור |
|--------|------|-------|
| GET | `/social/profiles?q=` | פרופילים ציבוריים לגילוי (ההצעות והחיפוש שליד הפיד) |
| GET | `/social/profiles/:handle` (+ `/memories`, `/tagged`, `/stories`) | פרופיל, החוויות שלו, תיוגים מאושרים, סטוריז |
| GET | `/social/memories/:id` (+ `/comments`) | חוויה משותפת, ותגובותיה עם התשובות והלייקים |
| GET | `/social/photos/:id/file?size=thumb` | תמונה, רק אם מה שהיא שייכת אליו גלוי לצופה |
