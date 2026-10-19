# 💕 יומן זוגי

מרכז ניהול הזוגיות: מונה של הזמן ביחד, אירועים ותאריכים חשובים עם ספירה לאחור ותזכורות, תיעוד חוויות משותפות, ורעיונות לדייטים, מתנות וברכות.

## טכנולוגיות

| שכבה | טכנולוגיה |
|------|-----------|
| צד לקוח | React 19 · React Router · Vite |
| צד שרת | Node.js · Express 5 |
| מסד נתונים | Sequelize — SQLite מקומי בפיתוח, PostgreSQL/MySQL בפרודקשן (דרך `DATABASE_URL`) |
| אימות | אימייל וסיסמה (bcrypt) או Google Sign-In · JWT בעוגייה מסוג httpOnly |
| ולידציה | zod |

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

> **Windows PowerShell:** אם מופיעה השגיאה `running scripts is disabled on this system`, הריצו `npm.cmd run dev` במקום `npm run dev`.

## הפעלת התחברות עם Google

1. ב־[Google Cloud Console](https://console.cloud.google.com/apis/credentials) יוצרים **OAuth client ID** מסוג **Web application**.
2. תחת **Authorized JavaScript origins** מוסיפים את `http://localhost:5173` (ובהמשך גם את כתובת האתר האמיתית).
3. מעתיקים את ה־Client ID לקובץ `server/.env` בשדה `GOOGLE_CLIENT_ID`, ומפעילים את השרת מחדש.

כל עוד השדה ריק, כפתור Google לא מוצג וההרשמה היא עם אימייל וסיסמה בלבד.

## מבנה הפרויקט

```
├── client/                     # React (Vite)
│   └── src/
│       ├── api/                # קריאות לשרת (שכבת HTTP אחת + קובץ לכל משאב)
│       ├── components/         # רכיבים כלליים: common · layout · auth
│       ├── constants/          # טקסטים ואייקונים לסוגי אירועים, קטגוריות רעיונות
│       ├── context/            # AuthContext, ToastContext
│       ├── features/           # רכיבים לפי תחום: events · memories · ideas · profile · couple
│       ├── hooks/              # useAsyncData, useSubmit, useAppLayout
│       ├── pages/              # דף לכל נתיב
│       ├── router/             # הגדרת הנתיבים ושומרי גישה
│       ├── styles/             # עיצוב גלובלי
│       └── utils/              # חישובי תאריכים ועזרים
│
└── server/                     # Express API
    └── src/
        ├── config/             # משתני סביבה וחיבור למסד הנתונים
        ├── models/             # מודלים של Sequelize: User, Event, Memory, Idea
        ├── services/           # לוגיקה עסקית וגישה לנתונים
        ├── controllers/        # טיפול בבקשות HTTP — דקים, קוראים לשירותים
        ├── routes/             # הגדרת נתיבים + middlewares לכל נתיב
        ├── middlewares/        # אימות, ולידציה, טיפול בשגיאות, הגבלת קצב
        ├── validators/         # סכמות zod לכל קלט
        ├── data/               # תוכן קבוע (רעיונות מומלצים)
        ├── utils/              # AppError, JWT, עוגיות
        ├── app.js              # הרכבת אפליקציית Express
        └── server.js           # נקודת הכניסה: חיבור למסד והפעלת השרת
```

## API

כל הנתיבים מתחת ל־`/api`. נתיבים שמסומנים ב־🔒 דורשים התחברות.

| Method | נתיב | תיאור |
|--------|------|-------|
| GET | `/auth/config` | הגדרות ציבוריות (Google Client ID) |
| POST | `/auth/register` | הרשמה — אימייל וסיסמה בלבד |
| POST | `/auth/login` | התחברות |
| POST | `/auth/google` | התחברות או הרשמה עם Google |
| POST | `/auth/logout` | התנתקות |
| GET / PATCH | `/users/me` 🔒 | הפרופיל: שמות ותאריך תחילת הזוגיות |
| GET / POST | `/events` 🔒 | אירועים |
| PATCH / DELETE | `/events/:id` 🔒 | עדכון או מחיקה של אירוע |
| GET / POST | `/memories` 🔒 | חוויות |
| PATCH / DELETE | `/memories/:id` 🔒 | עדכון או מחיקה של חוויה |
| GET / POST | `/ideas` 🔒 | רעיונות שלנו (`?category=dates\|gifts\|wishes`) |
| DELETE | `/ideas/:id` 🔒 | מחיקת רעיון |
| GET | `/ideas/suggestions` 🔒 | רעיונות מומלצים מובנים |

## בנייה לפרודקשן

```bash
npm run build
```

```bash
npm start
```

עם `NODE_ENV=production` השרת מגיש גם את האתר הבנוי מתוך `client/dist`. בפרודקשן חובה להגדיר `JWT_SECRET`.
