# תוכנית השדרוג של יומן זוגי

התיקייה הזו מכילה את תוכנית העבודה המלאה לשדרוג המוצר: מה קיים היום, לאן הולכים, ובאיזה סדר. היא נכתבה ב־17.11.2026 על בסיס הקומיט `85d1c8e`.

## מאיפה להתחיל

**לבעלת המוצר:**
1. [PRODUCT_VISION.md](PRODUCT_VISION.md): החזון, במה המוצר שונה, והשאלה האסטרטגית על הקהילה.
2. הטבלה "Owner decisions" ב־[MASTER_ROADMAP.md](MASTER_ROADMAP.md): ההחלטות שמחכות לך, עם המלצה לכל אחת.
3. [PROJECT_AUDIT.md](PROJECT_AUDIT.md): תמונת המצב.

**לסוכן הקוד:** [OPUS_INSTRUCTIONS.md](OPUS_INSTRUCTIONS.md), ואז [MASTER_ROADMAP.md](MASTER_ROADMAP.md).

## המסמכים

| מסמך | מה יש בו | שפה |
|---|---|---|
| [PROJECT_AUDIT.md](PROJECT_AUDIT.md) | המוצר כפי שהוא היום: מה עובד, מה שבור, מה חסר | עברית |
| [PRODUCT_VISION.md](PRODUCT_VISION.md) | החזון, הלולאה שהמוצר צריך להשלים, ועקרונות | עברית |
| [UX_UI_TRANSFORMATION.md](UX_UI_TRANSFORMATION.md) | המלצות עיצוב וחוויית משתמש, מסך אחר מסך | עברית |
| [FEATURE_OPPORTUNITIES.md](FEATURE_OPPORTUNITIES.md) | רעיונות לפיצ'רים, עם הערכה ופסק דין לכל אחד | עברית |
| [TARGET_ARCHITECTURE.md](TARGET_ARCHITECTURE.md) | שינויים טכניים מוצדקים, ומה לא משנים | עברית |
| [SECURITY_PRIVACY_REVIEW.md](SECURITY_PRIVACY_REVIEW.md) | ממצאי אבטחה ופרטיות ותיקונים | עברית |
| [COMPATIBILITY_QUALITY.md](COMPATIBILITY_QUALITY.md) | דפדפנים, נגישות, ביצועים ועמידות | עברית |
| [MASTER_ROADMAP.md](MASTER_ROADMAP.md) | **מקור האמת**: כל המשימות, הסדר והסטטוס | אנגלית |
| [OPUS_EXECUTION_PLAN.md](OPUS_EXECUTION_PLAN.md) | מפרט מלא לכל משימה מוכנה | אנגלית |
| [COMPLETION_PLAN.md](COMPLETION_PLAN.md) | תוכנית ההשלמה מ־14.12.2026: מה בפרומפט שהתקבל רלוונטי לנו, ומפרט לכל משימה ממנה | עברית ואנגלית |
| [OPUS_INSTRUCTIONS.md](OPUS_INSTRUCTIONS.md) | נוהל העבודה של סוכן הקוד | אנגלית |
| [VERIFICATION_PLAN.md](VERIFICATION_PLAN.md) | שערי איכות, בדיקות ושחרור | אנגלית |
| [reference/BEHAVIOR_INVENTORY.md](reference/BEHAVIOR_INVENTORY.md) | ההתנהגויות שאסור שיישברו, בסיס לבדיקות | אנגלית |

המסמכים לסוכן הקוד כתובים באנגלית כי הם חוזה עבודה טכני. תיאורי המצב וההמלצות כתובים בעברית.

## איך התוכנית מתעדכנת

- כל משימה שמסתיימת מקבלת דוח קצר בתיקייה `reports/`, והסטטוס שלה מתעדכן ב־[MASTER_ROADMAP.md](MASTER_ROADMAP.md).
- שינוי סדר, עדיפות או היקף נרשם ב־"Change log" שבמפת הדרכים, והחלטות ב־"Decision log".
- כשמתקבלת אחת ההחלטות הפתוחות, מעדכנים את הטבלה, והמשימות שחיכו לה יכולות להתקדם.
