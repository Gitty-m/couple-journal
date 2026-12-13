import { findDates, findRange, plainText } from './dateWords.js';

/**
 * Turns a request in everyday Hebrew into a command, with rules only: it is immediate, works on the device and sends
 * nothing anywhere. What the rules don't know is null.
 *
 * Commands: { action: 'add', title, date, type, hebrew } · { action: 'idea', title, category } ·
 * { action: 'suggest', category } · { action: 'show', from, to } · { action: 'upcoming' } · { action: 'find', title } ·
 * { action: 'remember', title, date, text } · { action: 'delete', title, date, type } ·
 * { action: 'move', title, date, type, to } · { action: 'together' } · { action: 'open', page } · { action: 'help' }.
 * `date` and `to` are null when they weren't said. `unsure`: it changes something, but may not be what was meant, so ask.
 */

/** A word by itself: between spaces or punctuation. */
const word = (source) => new RegExp(`(^|[\\s,])(?:${source})(?=[\\s,.?!:]|$)`);
const any = (text, source) => word(source).test(text);

/** The ways to ask for something, from the letters of the verb: "תוסיף", "תוסיפי", "להוסיף", "שתוסיפו", "הוסף". */
const light = (root) => `ש?(?:[תנ]|ל)?${root}[יו]?`; // תקבע, לקבוע, קבע
const heavy = (root) => `ש?(?:[תנ]|לה|ה)${root}[יו]?`; // תוסיף, להוסיף, הוסף
const VERBS = {
  add: [
    ...['וסי?[פף]', 'כני?ס', 'זכי?ר'].map(heavy),
    ...['קבו?ע', 'רשו?[מם]', 'שי[מם]'].map(light),
    'ש?[תנל]זמ[ןנ][יו]?|(?:אסור|לא) לשכוח',
  ].join('|'),
  save: light('שמו?ר'),
  remove: [...['מחו?ק', 'בטל'].map(light), ...['ורי?ד', 'סי?ר'].map(heavy)].join('|'),
  move: [...['עבי?ר', 'זי?ז', 'קדי?[מם]'].map(heavy), 'ש?[תנל]?דח(?:ה|י|ו|ות)|נדחתה'].join('|'),
  change: 'ש?[תנל]שנ(?:ה|י|ו|ות)',
};

/** Said before or after what is asked, and not a part of it. */
const COURTESY =
  'היי|הי|שלום|אהלן|בבקשה|אפשר|תוכל|תוכלי|תוכלו|אתה יכול|את יכולה|בואו?|בואי|בא לי|בא לנו|אני רוצה|אנחנו רוצים|רוצה|רוצים|נא|צריך|צריכה|צריכים|כדאי|ליומן|ביומן|ללוח|ללוח השנה|בלוח|בלוח השנה';
/** Words that only tie the request to its subject, dropped at its beginning. */
const TIES = 'לנו|לי|את|ש|שיש|שיהיה|שתהיה|יש|יהיה|תהיה|עוד|גם|איזה|איזו|אירוע|של|שם|לזכור|על';

const QUESTION = 'מה|מתי|איזה|אילו|האם|כמה|איפה|מי';
const PAST =
  'היינו|הייתי|עשינו|הלכנו|ראינו|אכלנו|נסענו|טיילנו|בילינו|חגגנו|טסנו|ישנו|שתינו|רקדנו|נפגשנו|ביקרנו|הכרנו|צחקנו|בישלנו|קנינו|היה|הייתה|היתה';
const SOMEDAY = 'פעם|מתישהו|אולי|יום אחד|היה נחמד|יהיה נחמד|חייבים לנסות|הלוואי';

/** The first that fits says the type of an event. */
const TYPE_WORDS = [
  ['birthday', '[הבלו]?(?:יום ה?הולדת|יומולדת|יומהולדת|ימי הולדת)'],
  ['anniversary', '[הבלו]?(?:יום ה?נישואי[םן]|יום ה?שנה|חתונת ה?\\S+|השנה שלנו)'],
  ['met', '[הבלו]?יום ה?היכרות'],
  [
    'trip',
    '[הבלו]?(?:טיסה|טסים|טסות|נוסעים|נוסעות|חופשה|חופשת|טיול|נופש|צימר|מלון|חו"ל|קמפינג|קרוז|אילת|סופ"?ש|סוף שבוע)',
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
const OPEN = 'פתח|תפתח|תפתחי|פתחי|תראה|תראי|הראה|להראות|לראות|לפתוח|קח|קחי|איפה';

const matchIn = (table, text) => table.find(([, source]) => any(text, source))?.[0] ?? null;

export const typeOf = (text) => matchIn(TYPE_WORDS, plainText(text));

const without = (text, source) => text.replace(word(source), '$1').replace(/\s+/g, ' ').trim();
const EDGES = /^[\s,.:;!?-]+|[\s,.:;!?-]+$/g;

/** What is left of a request without its dates, its verb and its courtesies: the name of the thing itself. */
function subjectOf(text, { cut = [], drop = [] }) {
  let rest = text;
  for (const { start, end } of [...cut].sort((a, b) => b.start - a.start))
    rest = rest.slice(0, start) + rest.slice(end);
  rest = rest.replace(/\s+/g, ' ').trim();
  for (const source of [...drop, COURTESY, COURTESY]) rest = without(rest, source);
  for (let before = null; before !== rest;) {
    before = rest;
    rest = rest.replace(EDGES, '').replace(new RegExp(`^(?:${TIES})(?=\\s|$)\\s*`), '');
  }
  return rest;
}

const isQuestion = (text) => /\?/.test(text) || any(text.split(' ').slice(0, 3).join(' '), `ו?(?:${QUESTION})`);

/** `today` is a Date at midnight. Returns a command, or null when the rules don't know. */
export function understand(input, today) {
  const text = plainText(input);
  const dates = findDates(text, { today });
  const [first] = dates;
  const type = typeOf(text);
  return commandOf();

  function commandOf() {
    if (/^(?:היי|הי|שלום|אהלן|בוקר טוב|ערב טוב)[ !.]*$/.test(text)) return { action: 'help' };
    if (any(text, 'עזרה|מה אתה יודע|מה את יודעת|מה אפשר לבקש|איך זה עובד')) return { action: 'help' };
    if (/כמה (?:זמן|ימים|שנים) (?:אנחנו|כבר|אנו)(?: \S+)* ?(?:ביחד|יחד|זוג)/.test(text)) return { action: 'together' };

    if (any(text, VERBS.remove)) {
      const title = subjectOf(text, { cut: dates, drop: [VERBS.remove] });
      return { action: 'delete', title, date: first?.date ?? null, type };
    }
    if (any(text, VERBS.move) || (any(text, VERBS.change) && first)) {
      // "של מחר ליום ראשון": the date it goes to is the last one
      const to = dates.at(-1)?.date ?? null;
      const from = dates.length > 1 ? first.date : null;
      return {
        action: 'move',
        title: subjectOf(text, { cut: dates, drop: [VERBS.move, VERBS.change] }),
        date: from,
        type,
        to,
      };
    }

    const idea = /^(?:(?:\S+ )?(?:\S+ )?)?(?:רעיון|רעיונות)(?: ל(?:דייט|מתנה|ברכה))? ?(?::|-) ?(.+)$/.exec(text);
    if (idea) return { action: 'idea', title: idea[1], category: matchIn(CATEGORY_WORDS, text) ?? 'dates' };

    const suggestion = askForIdea();
    if (suggestion) return suggestion;
    const question = isQuestion(text) && askAboutCalendar();
    if (question) return question;
    const page = any(text, OPEN) && matchIn(PAGE_WORDS, text);
    if (page && text.split(' ').length <= 6) return { action: 'open', page };

    const asked = any(text, VERBS.add);
    const proposal = type && first; // "נלך למסעדה בשבת?"
    if (isQuestion(text) && !asked && !proposal) return null;
    if (!asked && any(text, PAST)) return remember();
    if (any(text, VERBS.save) || (any(text, SOMEDAY) && !first)) {
      const title = subjectOf(text, { cut: dates, drop: [VERBS.save, VERBS.add, '(?:ה|כ)?רעיון', SOMEDAY, SOMEDAY] });
      if (title && !first) return { action: 'idea', title, category: matchIn(CATEGORY_WORDS, text) ?? 'dates' };
    }
    if (!asked && any(text, 'לא')) return null; // "בסוף לא נלך לסרט מחר"
    if (!asked && !type && first?.date.getTime() === today.getTime()) return null; // "חם היום"
    if (asked || first || (type && text.split(' ').length <= 5)) {
      const title = subjectOf(text, { cut: first ? [first] : [], drop: [VERBS.add, VERBS.save, '(?:ה|כ)?רעיון של'] });
      if (asked && !title && !first) return null;
      return {
        action: 'add',
        title,
        date: first?.date ?? null,
        type: type ?? 'other',
        hebrew: Boolean(first?.hebrew),
        unsure: !asked && (!type || isQuestion(text)),
      };
    }
    return null;
  }

  function askForIdea() {
    const wants =
      /^(?:רעיון|רעיונות)[ ?!.]*$/.test(text) ||
      any(
        text,
        '(?:תן|תני|תנו|תביא|תביאי|תציע|תציעי|הצע|יש|צריך|צריכה|צריכים|רוצה|רוצים|מחפש|מחפשת|מחפשים)(?: לי| לנו| לך)?(?: איזה)? (?:רעיון|רעיונות|השראה)',
      ) ||
      any(
        text,
        '(?:רעיון|רעיונות) ל\\S+|מה (?:נעשה|עושים|לעשות|בא לך לעשות|לקנות|לכתוב)|משעמם|משעמם לנו|לאן (?:נלך|נצא|הולכים)|תפתיע|תפתיעי|הגרל|תגריל|תגרילי',
      );
    if (!wants || any(text, VERBS.save)) return null;
    return { action: 'suggest', category: matchIn(CATEGORY_WORDS, text) ?? 'dates', date: first?.date ?? null };
  }

  function askAboutCalendar() {
    if (any(text, 'מתי|כמה (?:זמן|ימים|שבועות) (?:עד|נשאר|נשארו|עוד|יש)|(?:עוד|בעוד) כמה (?:זמן|ימים)')) {
      const ties = 'מתי|כמה|ב?עוד|ימים|שבועות|זמן|נשאר|נשארו|עד|בפעם האחרונה|פעם אחרונה|לאחרונה|יש|חל|יוצא';
      const title = subjectOf(text, { cut: dates, drop: [...Array(5).fill(ties), PAST] });
      return title ? { action: 'find', title } : null;
    }
    const plans = any(
      text,
      'יש|קורה|מתוכנן|מתוכננת|מתוכננים|קבוע|קבענו|תכננו|התוכניות|תוכניות|הולך|פנוי|פנויים|עושים|מחכה|האירוע הבא|הדבר הבא',
    );
    if (!plans) return null;
    const range = findRange(text, today);
    if (range) return { action: 'show', from: range.from, to: range.to };
    if (first) return { action: 'show', from: first.date, to: first.date };
    return any(text, 'יש לנו|יש לי|יש|מתוכנן|בקרוב|הקרוב|הבא|תוכניות|התוכניות|קבענו') ? { action: 'upcoming' } : null;
  }

  /** Something that already happened: the words themselves are the beginning of the memory. */
  function remember() {
    const [day] = findDates(text, { today, past: true });
    const title = subjectOf(text, { cut: day ? [day] : [], drop: ['ו?היה \\S+(?: \\S+)?$', PAST] });
    return { action: 'remember', title, date: day?.date ?? null, text: input.trim() };
  }
}
