import { expect, test } from 'vitest';
import { toIsoDate } from '../../utils/dates.js';
import { understand } from './understand.js';

const today = new Date(2026, 11, 13); // Sunday
const plain = (command) =>
  command &&
  Object.fromEntries(
    Object.entries(command).map(([key, value]) => [key, value instanceof Date ? toIsoDate(value) : value]),
  );
const ask = (text) => plain(understand(text, today));

test.each([
  ['תוסיף דייט ביום חמישי הקרוב במסעדה איטלקית', 'דייט במסעדה איטלקית', '2026-12-17', 'date'],
  ['תקבעי לנו בבקשה סרט מחר', 'סרט', '2026-12-14', 'date'],
  ['יום הולדת של אמא ב-12 במרץ', 'יום הולדת של אמא', '2027-03-12', 'birthday'],
  ['אנחנו טסים לרומא ב-3 באפריל, תכניס ליומן', 'אנחנו טסים לרומא', '2027-04-03', 'trip'],
  ['תזכיר לי לקנות פרחים ביום רביעי', 'לקנות פרחים', '2026-12-16', 'other'],
  ['בא לי שנקבע ערב סרטים בעוד שבועיים', 'ערב סרטים', '2026-12-27', 'date'],
  ['תקבע לנו את הרעיון של הקרמיקה לשבוע הבא ביום שלישי', 'הקרמיקה', '2026-12-22', 'other'],
  ['ארוחת שישי אצל ההורים ביום שישי', 'ארוחת שישי אצל ההורים', '2026-12-18', 'other'],
  ['אפשר להוסיף תור לרופא ב-20.1 ב-16:00?', 'תור לרופא ב-16:00', '2027-01-20', 'other'],
  ['לקבוע דייט', 'דייט', null, 'date'],
  ['דייט', 'דייט', null, 'date'],
  ['תוסיף למחר', '', '2026-12-14', 'other'],
])('adds: %s', (text, title, date, type) => expect(ask(text)).toMatchObject({ action: 'add', title, date, type }));

test('what may not be a request is only proposed', () => {
  for (const text of ['אמא מגיעה לביקור ביום שני', 'נלך למסעדה בשבת?'])
    expect(ask(text)).toMatchObject({ action: 'add', unsure: true });
  for (const text of ['דייט ביום שני', 'תוסיף ביקור של אמא ביום שני']) expect(ask(text).unsure).toBe(false);
});

test.each([
  ['כל שבוע ביום שלישי חוג ריקוד', 'חוג ריקוד', '2026-12-15', 'weekly'],
  ['תקבע חוג ריקוד כל יום שלישי', 'חוג ריקוד', '2026-12-15', 'weekly'],
  ['תוסיף ארוחה אצל ההורים בכל שבת', 'ארוחה אצל ההורים', '2026-12-19', 'weekly'],
  ['תזכיר לי לשלם שכירות כל חודש ב-1.1', 'לשלם שכירות', '2027-01-01', 'monthly'],
  ['תקבע דייט פעם בחודש', 'דייט', null, 'monthly'],
])('adds what returns: %s', (text, title, date, repeat) =>
  expect(ask(text)).toMatchObject({ action: 'add', title, date, repeat }),
);
test.each([
  ['חופשה מ-3 עד 7 בפברואר', 'חופשה', '2027-02-03', '2027-02-07'],
  ['תקבע צימר בגליל 3-7.2', 'צימר בגליל', '2027-02-03', '2027-02-07'],
  ['חופשה בין ה-3 ל-7 בפברואר', 'חופשה', '2027-02-03', '2027-02-07'],
  ['טיול לרומא מ-28 בפברואר עד 3 במרץ', 'טיול לרומא', '2027-02-28', '2027-03-03'],
  ['תוסיף נופש מיום ראשון ליום שלישי', 'נופש', '2026-12-20', '2026-12-22'],
  ['תקבע חוג ריקוד כל יום שלישי עד 31 בינואר', 'חוג ריקוד', '2026-12-15', '2027-01-31'],
])('knows the first day from the last: %s', (text, title, date, until) => {
  expect(ask(text)).toMatchObject({ action: 'add', title, date, until, unsure: false });
});
test('an end alone, or one it does not know, is asked about', () => {
  expect(ask('תקבע חופשה עד 7 בפברואר')).toMatchObject({ title: 'חופשה', date: null });
  expect(ask('תקבע חופשה מ-7 בפברואר עד 3 בפברואר')).toMatchObject({ title: 'חופשה', unsure: true });
  expect(ask('תקבע חוג ריקוד כל יום שלישי עד הקיץ')).toMatchObject({ date: '2026-12-15', unsure: true });
  expect(ask('היינו באילת מ-3 עד 7 בפברואר')).toMatchObject({ action: 'remember', title: 'באילת', date: '2026-02-03' });
  expect(ask('תקבע פגישה עם 2-3 חברים מחר')).toMatchObject({ title: 'פגישה עם 2-3 חברים', date: '2026-12-14' });
});
test('what happens once has no repeat', () => expect(ask('תקבע סרט מחר')).not.toHaveProperty('repeat'));

test('a Hebrew date says that it is one', () => {
  expect(ask('יום הולדת לסבתא בט״ו בשבט')).toMatchObject({ date: '2027-01-23', type: 'birthday', hebrew: true });
  expect(ask('יום הולדת לסבתא ב-3 במאי')).toMatchObject({ hebrew: false });
});

test.each([
  ['תשמור רעיון: סדנת קרמיקה', 'סדנת קרמיקה', 'dates'],
  ['רעיון למתנה: ספר בישול', 'ספר בישול', 'gifts'],
  ['אולי כדאי פעם לנסות צניחה חופשית', 'לנסות צניחה חופשית', 'dates'],
])('keeps an idea: %s', (text, title, category) => expect(ask(text)).toEqual({ action: 'idea', title, category }));

test.each([
  ['תן לי רעיון לדייט רומנטי', 'dates'],
  ['רעיון למתנה', 'gifts'],
  ['מה נעשה הערב?', 'dates'],
  ['אין לי מושג מה לקנות לה', 'gifts'],
  ['צריכה רעיונות לברכה', 'wishes'],
])('suggests: %s', (text, category) => expect(ask(text)).toMatchObject({ action: 'suggest', category }));

test.each([
  ['מה יש לנו בשבת?', '2026-12-19', '2026-12-19'],
  ['מה מתוכנן השבוע', '2026-12-13', '2026-12-19'],
  ['אנחנו פנויים ביום חמישי?', '2026-12-17', '2026-12-17'],
  ['מה יש באפריל?', '2027-04-01', '2027-04-30'],
])('shows the calendar: %s', (text, from, to) => expect(ask(text)).toEqual({ action: 'show', from, to }));

test('what comes next, and when something is', () => {
  expect(ask('מה מתוכנן לנו בקרוב')).toEqual({ action: 'upcoming' });
  expect(ask('מה יש לנו?')).toEqual({ action: 'upcoming' });
  expect(ask('מתי היינו בכינרת?')).toEqual({ action: 'find', title: 'בכינרת' });
  expect(ask('כמה זמן נשאר עד הטיול לאילת')).toEqual({ action: 'find', title: 'הטיול לאילת' });
  expect(ask('כמה ימים עד החתונה?')).toEqual({ action: 'find', title: 'החתונה' });
  expect(ask('תראה לי מה יש מחר')).toEqual({ action: 'show', from: '2026-12-14', to: '2026-12-14' });
  expect(ask('כמה זמן אנחנו כבר ביחד?')).toEqual({ action: 'together' });
});

test('deletes and moves', () => {
  expect(ask('תמחק את הדייט של מחר')).toEqual({ action: 'delete', title: 'הדייט', date: '2026-12-14', type: 'date' });
  expect(ask('לבטל את הסרט')).toMatchObject({ action: 'delete', title: 'הסרט', date: null });
  expect(ask('תעביר את הסרט ליום ראשון')).toMatchObject({
    action: 'move',
    title: 'הסרט',
    date: null,
    to: '2026-12-20',
  });
  expect(ask('תעביר את הדייט של מחר לשבת')).toMatchObject({
    action: 'move',
    title: 'הדייט',
    date: '2026-12-14',
    to: '2026-12-19',
  });
});

test('what already happened becomes a memory, with the words that were written', () => {
  expect(ask('אתמול היינו בים והיה מהמם')).toEqual({
    action: 'remember',
    title: 'בים',
    date: '2026-12-12',
    text: 'אתמול היינו בים והיה מהמם',
  });
  expect(ask('ביום שישי אכלנו פיצה בנמל')).toMatchObject({
    action: 'remember',
    title: 'פיצה בנמל',
    date: '2026-12-11',
  });
});

test('opens pages, and helps', () => {
  expect(ask('תראה לי את החוויות')).toEqual({ action: 'open', page: 'memories' });
  expect(ask('תפתח את המפה')).toEqual({ action: 'open', page: 'places' });
  expect(ask('עזרה')).toEqual({ action: 'help' });
});

test('what it does not know, it says so', () => {
  for (const text of ['אני אוהב אותך', 'כמה עולה טיסה לפריז?', 'חם היום', 'בסוף לא נלך לסרט מחר', '', '???'])
    expect(ask(text)).toBeNull();
});
