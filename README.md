# 💕 יומן זוגי

מרכז ניהול הזוגיות: יומן זוגי משותף לשני בני הזוג, ויומן אישי לכל אחד. אירועים ותאריכים חשובים עם לוח שנה, תיעוד חוויות משותפות עם תמונות, ורעיונות לדייטים, מתנות וברכות.

## מה יש באתר

- **יומן זוגי ויומן אישי.** כל משתמש מקבל יומן אישי פרטי. אחרי חיבור לבן או בת הזוג (בקוד הזמנה) נפתח יומן זוגי משותף לשניהם. מה שנכנס ליומן הזוגי מופיע גם באישי של כל אחד. מה שאישי עובר לזוגי רק באישור (סימון "לשתף גם ביומן הזוגי" או כפתור שיתוף).
- **סנכרון עם בן/בת הזוג.** אחרי החיבור, מה שאחד מוסיף מופיע אצל השני תוך כ־20 שניות.
- **אירועים ולוח שנה.** ימי הולדת, ימי נישואין ודייטים, עם חזרה שנתית. לוח שנה בעמוד הבית בתצוגה יומית, שבועית, חודשית ושנתית.
- **חוויות עם תמונות**, כולל מקום.
- **בניית היומן מתמונות.** בוחרים תמונות או תיקייה שלמה. האתר קורא מהתמונות תאריך ומקום, מסדר אותן לרגעים (ערב, יום כיף, טיול), נותן שמות למקומות בעברית, ומזהה את בני הזוג בתמונות. אפשר לבנות אוטומטית או לעבור על ההצעות ולתקן. זיהוי הפנים רץ בדפדפן בלבד.
- **רעיונות** לדייטים, מתנות וברכות, כולל רעיונות מומלצים.
- **פלאפון ומחשב.** תצוגת פלאפון עם סרגל ניווט תחתון, ותצוגת מחשב עם תפריט צד.

## טכנולוגיות

| שכבה | טכנולוגיה |
|------|-----------|
| צד לקוח | React 19 · React Router · Vite |
| צד שרת | Node.js · Express 5 |
| מסד נתונים | Sequelize עם מיגרציות (Umzug). SQLite מקומי בפיתוח, PostgreSQL/MySQL בפרודקשן (דרך `DATABASE_URL`) |
| אימות | אימייל וסיסמה (bcrypt) או Google Sign-In · JWT בעוגייה מסוג httpOnly |
| ולידציה | zod |
| תמונות | exifr (תאריך ומקום מהתמונה) · OpenStreetMap Nominatim (שמות מקומות) · face-api (זיהוי פנים בדפדפן) · Claude (תיאור אוטומטי, אופציונלי) |

## הרצה מקומית

דרישות: Node.js 20 ומעלה.

```bash
npm install
```

```bash
cp server/.env.example server/.env
```

```bash
npm run dev
```

- האתר: http://localhost:5173
- ה־API: http://localhost:4000/api

מבנה מסד הנתונים נוצר ומתעדכן לבד בהפעלת השרת (מיגרציות).

> **Windows PowerShell:** אם מופיעה השגיאה `running scripts is disabled on this system`, הריצו `npm.cmd run dev` במקום `npm run dev`.

### פתיחה בפלאפון באותה רשת

```bash
npx concurrently -k "npm run dev -w server" "npm run dev -w client -- --host"
```

ופותחים בפלאפון את הכתובת שמופיעה ליד `Network`.

## הגדרות (`server/.env`)

| משתנה | מה הוא עושה |
|-------|-------------|
| `JWT_SECRET` | מחרוזת סודית לחתימת ההתחברות. חובה בפרודקשן |
| `GOOGLE_CLIENT_ID` | מפעיל התחברות עם Google. ריק = אין כפתור Google |
| `ANTHROPIC_API_KEY` | אופציונלי: Claude נותן שם ותיאור לכל רגע בייבוא תמונות. ריק = שמות לפי מקום ותאריך |
| `AI_MODEL` | המודל של Claude (ברירת מחדל: `claude-opus-5-5`) |
| `GEOCODING` | `off` מכבה את שמות המקומות (OpenStreetMap) |
| `UPLOADS_DIR` | תיקיית התמונות שהועלו (ברירת מחדל: `data/uploads`) |
| `DATABASE_URL` | מסד נתונים חיצוני במקום SQLite |

### הפעלת התחברות עם Google

1. ב־[Google Cloud Console](https://console.cloud.google.com/apis/credentials) יוצרים **OAuth client ID** מסוג **Web application**.
2. תחת **Authorized JavaScript origins** מוסיפים את `http://localhost:5173` (ובהמשך גם את כתובת האתר האמיתית).
3. מעתיקים את ה־Client ID לקובץ `server/.env` בשדה `GOOGLE_CLIENT_ID`, ומפעילים את השרת מחדש.

## מבנה הפרויקט

```
├── client/                     # React (Vite)
│   └── src/
│       ├── api/                # קריאות לשרת (שכבת HTTP אחת + קובץ לכל משאב)
│       ├── components/         # רכיבים כלליים: common · layout · auth
│       ├── constants/          # טקסטים ואייקונים: סוגי אירועים, קטגוריות, לוח שנה
│       ├── context/            # AuthContext, SpaceContext (היומן הנוכחי), ToastContext
│       ├── features/           # רכיבים לפי תחום: events · memories · ideas · calendar · couple · spaces · photos · profile
│       ├── hooks/              # useAsyncData, useSubmit, useAppLayout, useAutoRefresh
│       ├── pages/              # דף לכל נתיב
│       ├── router/             # הגדרת הנתיבים ושומרי גישה
│       ├── styles/             # עיצוב גלובלי (פלאפון כברירת מחדל, טאבלט ומחשב ב־media queries)
│       └── utils/              # תאריכים וטקסט
│
└── server/                     # Express API
    └── src/
        ├── config/             # משתני סביבה וחיבור למסד הנתונים
        ├── db/                 # מיגרציות (migrations/) והרצתן
        ├── models/             # User, Space, SpaceMember, CoupleInvite, Event, Memory, Idea, Photo
        ├── services/           # לוגיקה עסקית וגישה לנתונים
        ├── controllers/        # טיפול בבקשות HTTP — דקים, קוראים לשירותים
        ├── routes/             # הגדרת נתיבים + middlewares לכל נתיב
        ├── middlewares/        # אימות, חברות ביומן, ולידציה, העלאת תמונות, שגיאות, הגבלת קצב
        ├── validators/         # סכמות zod לכל קלט
        ├── data/               # תוכן קבוע (רעיונות מומלצים)
        ├── utils/              # AppError, JWT, עוגיות, עזרים
        ├── app.js              # הרכבת אפליקציית Express
        └── server.js           # נקודת הכניסה: מיגרציות והפעלת השרת
```

## API

כל הנתיבים מתחת ל־`/api`. נתיבים שמסומנים ב־🔒 דורשים התחברות. נתיבי התוכן נמצאים מתחת ל־`/spaces/:spaceId`, ורק חברי היומן יכולים לגשת אליהם.

| Method | נתיב | תיאור |
|--------|------|-------|
| GET | `/auth/config` | הגדרות ציבוריות (Google Client ID) |
| POST | `/auth/register` | הרשמה — אימייל וסיסמה בלבד |
| POST | `/auth/login` | התחברות |
| POST | `/auth/google` | התחברות או הרשמה עם Google |
| POST | `/auth/logout` | התנתקות |
| GET / PATCH | `/users/me` 🔒 | הפרופיל |
| GET | `/spaces` 🔒 | היומנים של המשתמש: אישי וזוגי |
| POST | `/couple/invite` 🔒 | יצירת קוד הזמנה לבן/בת הזוג |
| POST | `/couple/join` 🔒 | הצטרפות עם קוד |
| PATCH / DELETE | `/couple` 🔒 | עדכון תאריך תחילת הזוגיות / ניתוק |
| GET / POST | `/spaces/:spaceId/events` 🔒 | אירועים |
| PATCH / DELETE | `/spaces/:spaceId/events/:id` 🔒 | עדכון או מחיקה של אירוע |
| GET / POST | `/spaces/:spaceId/memories` 🔒 | חוויות (כולל התמונות שלהן) |
| PATCH / DELETE | `/spaces/:spaceId/memories/:id` 🔒 | עדכון או מחיקה של חוויה |
| GET / POST | `/spaces/:spaceId/ideas` 🔒 | רעיונות (`?category=dates\|gifts\|wishes`) |
| DELETE | `/spaces/:spaceId/ideas/:id` 🔒 | מחיקת רעיון |
| POST | `/spaces/:spaceId/{events\|memories\|ideas}/:id/move` 🔒 | העברה ליומן אחר (שיתוף ביומן הזוגי) |
| POST | `/spaces/:spaceId/photos` 🔒 | העלאת תמונה (multipart) |
| GET | `/spaces/:spaceId/photos/:id/file` 🔒 | קובץ התמונה (`?size=thumb` לתמונה קטנה) |
| DELETE | `/spaces/:spaceId/photos/:id` 🔒 | מחיקת תמונה |
| POST | `/spaces/:spaceId/photo-import/plan` 🔒 | חלוקת תמונות שהועלו לרגעים מוצעים |
| POST | `/spaces/:spaceId/photo-import` 🔒 | שמירת הרגעים שאושרו כחוויות |
| GET | `/idea-suggestions` 🔒 | רעיונות מומלצים מובנים |

## בנייה לפרודקשן

```bash
npm run build
```

```bash
npm start
```

עם `NODE_ENV=production` השרת מגיש גם את האתר הבנוי מתוך `client/dist`. בפרודקשן חובה להגדיר `JWT_SECRET`.
