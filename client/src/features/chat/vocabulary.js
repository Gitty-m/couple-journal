import { plainText } from './dateWords.js';

/**
 * The words the chat knows (see understand.js), as pieces of regular expressions. A new word usually needs only a place
 * here, and a sentence in understand.test.js.
 */

/** A word by itself: between spaces or punctuation. */
export const word = (source) => new RegExp(`(^|[\\s,])(?:${source})(?=[\\s,.?!:]|$)`);
export const any = (text, source) => word(source).test(text);

/** The ways to ask for something, from the letters of the verb: "תוסיף", "תוסיפי", "להוסיף", "שתוסיפו", "הוסף". */
const light = (root) => `ש?(?:[תנ]|ל)?${root}[יו]?`; // תקבע, לקבוע, קבע
const heavy = (root) => `ש?(?:[תנ]|לה|ה)${root}[יו]?`; // תוסיף, להוסיף, הוסף
export const VERBS = {
  add: [
    ...['וסי?[פף]', 'כני?ס', 'זכי?ר'].map(heavy),
    ...['קבו?ע', 'רשו?[מם]', 'שי[מם]'].map(light),
    'ש?[תנל]זמ[ןנ][יו]?|(?:אסור|לא) לשכוח',
  ].join('|'),
  remind: heavy('זכי?ר'),
  addTo: ['וסי?[פף]', 'כני?ס'].map(heavy).join('|'), // To what is there
  save: light('שמו?ר'),
  remove: [...['מחו?ק', 'בטל'].map(light), ...['ורי?ד', 'סי?ר'].map(heavy), '(?:בוטל|התבטל)(?:ה|ו)?'].join('|'),
  move: [...['עבי?ר', 'זי?ז', 'קדי?[מם]'].map(heavy), 'ש?[תנל]?דח(?:ה|י|ו|ות)|נדחתה'].join('|'),
  change: 'ש?(?:[תנ]שנ(?:ה|י|ו)|לשנות)|שנ[הי](?= את )', // Not "לשנה"
  earlier: heavy('קדי?[מם]'),
  write: light('כתו?ב'),
  find: `${light('חפש')}|ש?(?:[תנ]|ל)?מצא[יו]?|למצוא`,
  extend: `(?<!איזה )(?!תאריך (?:ה|סיום|סוף|יום ))(?:${heavy('ארי?[כך]')})`, // Not "באיזה תאריך", "תאריך הסיום"
  shorten: 'ש?[תנל]קצר[יו]?',
};

/** Said before or after what is asked, and not a part of it. */
export const COURTESY =
  'היי|הי|שלום|אהלן|בבקשה|אפשר|תוכל|תוכלי|תוכלו|אתה יכול|את יכולה|בואו?|בואי|בא לי|בא לנו|אני רוצה|אנחנו רוצים|רוצה|רוצים|נא|צריך|צריכה|צריכים|כדאי|ליומן|ביומן|ללוח|ללוח השנה|בלוח|בלוח השנה';
/** Words that only tie the request to its subject, dropped at its beginning. */
export const TIES = 'לנו|לי|את|ש|שיש|שיהיה|שתהיה|יש|יהיה|תהיה|עוד|גם|איזה|איזו|אירוע|של|שם|לזכור|על';

export const THANKS = 'תודה|תודה רבה|מעולה|אחלה|סבבה|מושלם|אלוף|אלופה|אוהבת? אותך';

export const QUESTION = 'מה|מתי|איזה|אילו|האם|כמה|איפה|מי';
export const PAST =
  'היינו|הייתי|עשינו|הלכנו|ראינו|אכלנו|נסענו|טיילנו|בילינו|חגגנו|טסנו|ישנו|שתינו|רקדנו|נפגשנו|ביקרנו|הכרנו|צחקנו|בישלנו|קנינו|היה|הייתה|היתה';
/** A memory by its name, as something to write: "תוסיפי חוויה: היינו בים". */
export const MEMORY = '(?:חוויה|חווייה|זיכרון|זכרון)(?: חדשה| חדש)?';
export const MEMORIES = 'חוויות|תמונות|זיכרונות|זכרונות';
export const SOMEDAY = 'פעם|מתישהו|אולי|יום אחד|היה נחמד|יהיה נחמד|חייבים לנסות|הלוואי';

/** How something returns. "כל יום שלישי" says the day too, so there the day stays (understand.js, readRepeat). */
export const REPEATS = [
  ['weekly', '[בו]?(?:כל|מדי) שבוע|(?:פעם|אחת) בשבוע'],
  ['monthly', '[בו]?(?:כל|מדי) חודש|(?:פעם|אחת) בחודש'],
  ['yearly', '[בו]?(?:כל|מדי) שנה|(?:פעם|אחת) בשנה'],
];
export const EVERY_WEEKDAY =
  '(?:[בו]?(?:כל|מדי) (?:יום )?|בימי )(ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת)(?! ו(?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת))';

/** What is in the evening, when the hour alone may be either ("סרט ב-8"). */
export const EVENING = '[הבלו]?(?:ארוחת ערב|דייט|מסעדה|מסעדת|סרט|קולנוע|הופעה|הצגה|תיאטרון|קונצרט|ערב|בר(?! מצו))';
/** Not in the evening after all: "הצגה לילדים ב-10". */
export const DAYTIME = '[ה]?(?:בוקר|ילדים)|לילדים|הילדים';

/** The first that fits says the type of an event. */
const TYPE_WORDS = [
  ['birthday', '[הבלו]?(?:יום ה?הולדת|יומולדת|יומהולדת|ימי הולדת)'],
  ['anniversary', '[הבלו]?(?:יום ה?נישואי[םן]|יום ה?שנה|חתונת ה?\\S+|השנה שלנו)'],
  ['met', '[הבלו]?יום ה?היכרות'],
  [
    'trip',
    '[הבלו]?(?:טיסה|נסיעה|טסים|טסות|נוסעים|נוסעות|חופשה|חופשת|טיול|נופש|צימר|מלון|חו"ל|קמפינג|קרוז|אילת|סופ"?ש|סוף שבוע)',
  ],
  [
    'date',
    '[הבלו]?(?:דייט|מסעדה|מסעדת|סרט|סרטים|קולנוע|הופעה|הצגה|תיאטרון|קונצרט|ערב זוגי|ערב רומנטי|פיקניק|סדנה|סדנת|ספא|בר|בית קפה|קפה|זוגי|זוגית|רומנטי|רומנטית)',
  ],
];

const CATEGORY_WORDS = [
  ['gifts', '[הבלו]?(?:מתנה|מתנות)|לקנות לו|לקנות לה'],
  ['wishes', '[הבלו]?(?:ברכה|ברכות|איחול|איחולים)|מה לכתוב'],
  ['dates', '[הבלו]?(?:דייט|דייטים|בילוי|לעשות|לצאת|ערב|הערב|רומנטי)'],
];

const PAGE_WORDS = [
  ['import', 'לייבא תמונות|ייבוא תמונות|להעלות תמונות'],
  ['places', '[הבלו]?(?:מפה|גלובוס|מקומות|דרכון)'],
  ['memories', '[הבלו]?(?:חוויות|תמונות|זיכרונות|אלבום)'],
  ['ideas', '[הבלו]?רעיונות'],
  ['events', '[הבלו]?(?:אירועים|כל האירועים)'],
  ['settings', '[הבלו]?הגדרות'],
];
export const OPEN = 'פתח|תפתח|תפתחי|פתחי|תראה|תראי|הראה|להראות|לראות|לפתוח|קח|קחי|איפה';

const matchIn = (table, text) => table.find(([, source]) => any(text, source))?.[0] ?? null;

export const categoryOf = (text) => matchIn(CATEGORY_WORDS, text) ?? 'dates';
export const pageOf = (text) => matchIn(PAGE_WORDS, text);
export const typeOf = (text) => matchIn(TYPE_WORDS, plainText(text));
