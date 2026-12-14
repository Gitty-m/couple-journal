# תוכנית ההשלמה

הבעלים קיבלו ב־14.12.2026 פרומפט חלקי לתכנון "השלמת יומן זוגי", וביקשו לבדוק מה ממנו רלוונטי, לחדד אותו לפרויקט שלנו, לחלק למשימות ולבצע עד הסוף. המסמך הזה הוא הגרסה המחודדת. הסטטוס של כל משימה נמצא רק ב־[MASTER_ROADMAP.md](MASTER_ROADMAP.md).

**המטרה:** שני בני זוג מנהלים יומן פרטי עם חוויות ותמונות, נוח להם באייפון ובמחשב, והם יכולים לסמוך על כך ששום דבר שכתבו או העלו לא הולך לאיבוד.

## מה מצאנו, סעיף מול סעיף

"פוסט" בפרומפט הוא אצלנו **חוויה**, ו"ענן" הוא **היומן** (השרת רץ במחשב של הבעלים, אז "נשמר בענן" לא יהיה נכון).

| סעיף בפרומפט | מצב היום | מה עושים | משימה |
|---|---|---|---|
| בסיס: יומן פרטי לשניים | **עובד.** כל בקשה נבדקת בשרת, ומי שלא חבר מקבל 404, גם על תמונה בקישור ישיר | לא בונים מחדש. מוסיפים את הנתונים האישיים החדשים לבדיקות | — |
| בסיס: העלאה שאפשר להתאושש ממנה | **חלקי.** יש מצב לכל תמונה וניסיון חוזר, אבל שמירה משמיטה בשקט תמונות שנכשלו, רענון מאבד את הטופס, ותשובה שהלכה לאיבוד עלולה לשמור תמונה פעמיים | משלימים | `MEM-006` |
| בסיס: עריכה במקביל | **חסר.** השמירה האחרונה דורסת בשקט | בונים | `ARCH-002` |
| 1. עדכון גרסה | **חסר, ונחוץ.** טעינה רגילה כבר מביאה גרסה חדשה, אבל לשונית שנשארה פתוחה ואפליקציה במסך הבית נשארות על הישנה, והקבצים שהיא טוענת אחר כך כבר לא קיימים | פס "גרסה חדשה זמינה". בלי service worker | `PWA-004` |
| 2. עברית ואנגלית | **חסר.** כל הטקסטים בממשק, בשרת ובצ'אט בעברית | מחכה להחלטה `DEC-008`. לא עוצר את השאר | `UX-011` |
| 3. הצטרפות והזמנה | **חלקי.** החיבור עובד, אבל קוד שפג, בוטל או נוצל מקבל אותה הודעה כללית, ואין פעולה ברורה להמשך | משלימים | `UX-005`, `UX-004` |
| 4. מצבי מסך | **חלקי.** בבית, כשל בטעינה נראה כמו לוח ריק | משלימים, עם "לנסות שוב" | `UX-007` |
| 5. טיוטות ושמירה | **חסר.** יש רק שאלה לפני סגירה | בונים | `MEM-007` |
| 6. ייצוא, ניתוק ומחיקה | **חסר** ייצוא ומחיקת חשבון. בניתוק יש הסבר קצר | ייצוא והסבר מלא לפני ניתוק. מחיקת חשבון מחכה ל־`DEC-005` ולא מנחשים | `ACC-005`, `ACC-006` |
| 7. אשפה וביטול | **עובד.** 30 יום, "ביטול", ושחזור עם התמונות | לא נוגעים | — |
| 8. ניווט וקישורים | **עובד ברובו** | בדיקות דפדפן למה שלא נבדק | `QA-005` |
| 9. נגישות ואייפון | **עובד ברובו**, נבדק אוטומטית בכל המסכים | בודקים מקלדת, טקסט מוגדל וכפתור השמירה. VoiceOver ואייפון אמיתי דורשים אדם | `A11Y-005` |
| 10. דיווח תקלה | **חסר** | בונים, עם תצוגה מראש של מה שנשלח | `OPS-007` |
| 11. צלילים ושעות שקט | **לא רלוונטי.** באפליקציה אין אף צליל ואף התראה של המכשיר | לא מוסיפים מתג שלא עושה כלום. אם יהיו פעם התראות (`PWA-003`), הסעיף חוזר איתן | — |
| 12. "הפעילות שלי" וסימניות | **חסר** | בונים. הכול לפי אדם, לא לפי יומן | `LOOP-011` |
| 13–15. נגישות, פרטיות ותנאים | **חסר** | טיוטות לפי מה שהאפליקציה עושה בפועל, עם סימון מה חסר | `SEC-006` |
| בדיקת מסירה | — | תרחיש אחד רציף בדפדפנים אמיתיים, וטבלת סיכום | `QA-005` |

**לא מוסיפים:** מרכז התראות, ארכיון, היסטוריית גרסאות לחוויה, יומן פעילות משותף. עמוד ההתראות שכבר קיים בקהילה נשאר כמו שהוא.

## כללים לכל המשימות

- פרטיות ושלמות נתונים קודם, אחר כך זרימות השימוש, ובסוף הגדרות ומסמכים.
- משתמשים במה שיש (`useAsyncData`, `useSubmit`, `useDialog`, `AppError`, `audienceService`), ולא בונים מסלול מקביל.
- מידע אישי (צפיות, סימניות, טיוטות) שייך ל**משתמש**. בן הזוג לא רואה אותו, ואין תשובה של השרת שמזכירה אותו למישהו אחר.
- לא אומרים "נשמר" לפני שהשרת אישר.
- אפשר לסמן `DONE` רק אחרי בדיקה של ההתנהגות עצמה, דרך ה־API או בדפדפן.
- רק סביבת בדיקה ונתוני דמה. לא נוגעים ביומן האמיתי.

## Specs

In execution order. Every task: API tests for server rules, a browser test for the flow, `CLAUDE.md` updated, one commit.

### ARCH-002

**Detect concurrent edits** of memories and events.
- A `revision` integer (default 1) on both tables, raised by every content update. Visibility, moving, trash and "איך היה?" do not raise it.
- `PATCH` carries the `revision` the form opened with. Another value is a 409 with `details.code: 'edit_conflict'` and `details.current`: the item as the members see it now. A request without `revision` is a 400: otherwise an old open tab would still overwrite.
- The check and the write are in one transaction.
- In the client the form stays open with the user's text. What the partner changed and the user did not is taken in by itself, and said. What both changed is shown under the form as it is in the journal now, and can be taken ("להשתמש בזה"); otherwise what the form says stays. Nothing is saved until the user saves again. Photos are joined: added on either side stay, removed on either side go.
- The chat moves an event over the version it showed. If it changed since, it says where the event is now and asks again.
- **Accept:** two clients save from one revision: one 200, one 409, nothing lost; after choosing, the second one saves.

### MEM-006

**Uploads that recover.**
- The browser gives each picked photo an `uploadKey` (UUID), kept across retries. A second upload with the same key in the same space by the same user answers with the photo already stored, and stores no second copy.
- Saving a memory while a photo is uploading waits; while one failed, the form says how many did not go up and offers to retry or to save without them. Never a silent partial success.
- The import lists what failed by file, and "לנסות שוב" sends only those.
- After a reload, photos that were stored come back with the draft (`MEM-007`); ones that were not are named as needing to be picked again.
- **Accept:** a lost answer plus a retry leaves one photo; going offline in the middle keeps the finished ones and only the rest are sent again.

### MEM-007

**Drafts of a memory.**
- The memory form keeps what was typed, and the ids of the photos already stored, on this device as it changes, under the user and the journal (or the memory being edited). Signing out clears them.
- What the form says, each only when true: "הטיוטה שמורה במכשיר הזה", "אין חיבור. נשמור ביומן כשהוא יחזור", and after the server's answer the usual toast. When the browser refuses to store: "אי אפשר לשמור טיוטה במכשיר הזה".
- "ממתין": a save that failed for lack of connection is sent again when the connection returns, while the form is open. Creating carries a `clientKey` (UUID), so a lost answer never makes two memories.
- Opening the form offers the draft: continue, or drop it. Closing on purpose with "לצאת בלי לשמור" drops it. Photos of a draft live a day on the server, like every staged photo; a missing one is said.
- **Accept:** reload, hiding the tab and losing the network in the middle of writing all keep the text.

### UX-007

**Loading, empty, error and offline** look different everywhere and say what can be done.
- `ErrorMessage` takes `onRetry` ("לנסות שוב"). An empty state shows only when the load succeeded.
- The home page says when events or memories failed to load, instead of an empty calendar and mosaic.
- **Accept:** for each main page, a failing API never shows its empty state.

### PWA-004

**"גרסה חדשה זמינה".**
- The build has an id (from the built files' names), in the page and at `GET /api/version`. `AppLayout` and the signed-out pages compare them when the tab returns to view and every few minutes.
- The bar offers "לעדכן עכשיו" and "אחר כך" (quiet until the next version or the next opening). It never reloads by itself, and while a form is dirty or a photo is going up "לעדכן עכשיו" waits and says why.
- A lazily loaded file that is gone after an update shows the same offer instead of an error.
- **Accept:** tested with two really different builds behind one address, two tabs, one with a draft.

### UX-005

**The invitation says what happened.**
- An invite is kept after it is used, cancelled or expired. Joining with it answers with the reason (`details.code`: `invite_used`, `invite_cancelled`, `invite_expired`, `invite_unknown`), gives no access, and never names the inviter.
- The page explains and offers the way on: ask for a new code, with a ready message to send; or create one's own.
- A new journal offers two clear actions: "לכתוב חוויה ראשונה" and "להזמין בן או בת זוג" (the part of `UX-004` that is needed; the rest stays there).
- After signing in through an invitation link, the couple journal opens.

### ACC-005

**Export.** `GET /api/users/me/export`: a ZIP streamed from the server, with a readable page (`index.html`, Hebrew, opens without a connection), `data.json`, and the photos in full size.
- It holds the personal space and the active couple space: memories, events, ideas. Not the trash, not others' comments, not the partner's personal journal, not the partner's email.
- One at a time per user, and rate limited.
- The same task makes the question before disconnecting complete (the part of `ACC-006` that needs no decision): what stays in each personal journal, what can no longer be opened by either, that reconnecting brings it back, and a link to export first.
- **Accept:** a test opens the archive and compares it to what the API lists.

### LOOP-011

**"הפעילות שלי" and bookmarks**, per user, under "עוד" and the settings.
- Four lists, newest first, each linking to the memory: צפיתי, אהבתי, שיתפתי, שמרתי.
- A view is recorded when a memory's page is opened, not from lists, previews or refreshes. One row per memory, moved to the top. It can be switched off and cleared without touching likes or bookmarks.
- Likes today belong to a profile, and the couple's profile is of both. `memory_likes` gets `user_id` (who pressed), and "אהבתי" lists only the user's own. Older likes of a couple's profile have no known presser and are not listed: the screen does not guess.
- "שיתפתי": memories this user moved to the couple journal or made visible to others, as recorded by the server. Opening a share menu is not a share.
- Every list goes through the audience rules at reading time, so what can no longer be seen is not mentioned.
- **Accept:** the partner's answers never contain a trace of it; losing access removes the item.

### OPS-007

**"דווח על בעיה"** in the settings, the error screens and the signed-out pages' footer.
- A short description, and a preview of exactly what goes with it: app version, browser, screen size, page type without ids, error id if there is one. No journal content, no photos. Each detail can be left out.
- Kept in the database on the owner's computer, and read with `reports.cmd`, next to the content reports. The server says on startup how many wait.
- "הדיווח התקבל" only after the server's answer. Unexpected server errors get an id, in the answer and in the log.

### SEC-006

**Accessibility statement, privacy policy and terms**, as drafts, public pages linked from sign-in, sign-up and the settings.
- Each says only what the code does today, and marks clearly what the owner must fill in (contact, the legal name, dates) and that no lawyer has checked it.
- No claim to meet a standard.

### A11Y-005

Keyboard through sign-in, writing a memory, a photo, saving, a bookmark; text at 200%; errors not by color alone; the save button reachable with a phone's keyboard open. Browser tests where a browser can tell. VoiceOver and a real iPhone: a checklist for the owner, marked as not checked.

### QA-005

One continuous scenario in two browsers: A (iPhone-sized WebKit) invites B (desktop Chromium); both see a shared memory and C does not; the network drops during an upload and the upload recovers; both edit the same memory; A bookmarks and B sees no sign of it. Also back with scroll position, returning to a memory after signing in, and a broken link. B in English waits for `DEC-008`. It ends with the closing table in `reports/QA-005.md`: item, what changed, check and result, what was not verified.

### UX-011

English, if `DEC-008` says yes: a language per account, texts in dictionaries, direction by language, dates, server errors by code, documents. The chat understands only Hebrew, and its rules would be written anew for English.
