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
  ['אפשר להוסיף תור לרופא ב-20.1 ב-16:00?', 'תור לרופא', '2027-01-20', 'other'],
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

const hourOf = (text) => ask(text)?.hour?.time;
test.each([
  ['קניות מחר ב-18:00', '18:00'],
  ['קניות מחר ב־18:00', '18:00'],
  ['דייט מחר בשעה 20:30', '20:30'],
  ['דייט מחר בשעה 9 בערב', '21:00'],
  ['דייט מחר ב-8 בערב', '20:00'],
  ['דייט מחר בערב ב-8', '20:00'],
  ['סרט הערב ב-9', '21:00'],
  ['סרט הלילה ב-12', '00:00'],
  ['תור לרופא מחר בשמונה וחצי בבוקר', '08:30'],
  ['ארוחה מחר בשתיים בצהריים', '14:00'],
  ['פגישה מחר ב-4 אחר הצהריים', '16:00'],
  ['טיסה מחר בשעה 2 בלילה', '02:00'],
  ['טיסה מחר ב-06:15', '06:15'],
  ['פגישה עם דנה ב-12.3 ב-11', '11:00'],
])('hears the hour: %s', (text, time) => {
  expect(hourOf(text)).toBe(time);
  expect(ask(text)).toMatchObject({ action: 'add', unsure: false });
  expect(ask(text).title).not.toMatch(/\d|שעה|בערב|בבוקר|וחצי/);
});
test('an hour that may be either is guessed, and the other one is kept', () => {
  expect(ask('קניות מחר ב-6').hour).toMatchObject({ time: '18:00', other: '06:00' });
  expect(ask('קניות מחר ב-8:30').hour).toMatchObject({ time: '08:30', other: '20:30' });
  expect(ask('קניות מחר ב-08:30').hour).not.toHaveProperty('other');
  expect(ask('קניות מחר ב-18:00').hour).not.toHaveProperty('other');
});
test('an hour it ends at is kept as it was said', () => {
  const [title, hour] = ['חוג ריקוד', { time: '18:00', until: '20:00' }];
  for (const text of ['חוג ריקוד מחר 18:00-20:00', 'חוג ריקוד מחר מ-18:00 עד 20:00', 'חוג ריקוד מחר בין 18:00 ל-20:00'])
    expect(ask(text)).toMatchObject({ title, hour, unsure: false });
});
test('a number that is not an hour stays in the name', () => {
  expect(ask('שולחן ל-4 מחר')).toMatchObject({ title: 'שולחן ל-4', unsure: true });
  expect(ask('תוסיף שולחן ל-4 מחר')).toMatchObject({ title: 'שולחן ל-4' });
  expect(ask('תקבע פגישה עם 2-3 חברים מחר')).not.toHaveProperty('hour');
  expect(ask('תוסיף ביקור ב-3 מוזיאונים ביום שני')).not.toHaveProperty('hour');
  expect(ask('ארוחה ב-20.1')).toMatchObject({ date: '2027-01-20' });
  expect(ask('ארוחה ב-20.1')).not.toHaveProperty('hour');
});
test('an hour with no day, and moving to another hour', () => {
  expect(ask('קניות ב-18:00')).toMatchObject({ title: 'קניות', date: null, hour: { time: '18:00' } });
  expect(ask('ב-18:00')).toBeNull();
  expect(ask('תעביר את הקניות ל-19:00')).toMatchObject({ title: 'הקניות', to: null, hour: { time: '19:00' } });
  expect(ask('תזיז את הקניות למחר ב-10:00')).toMatchObject({
    title: 'הקניות',
    to: '2026-12-14',
    hour: { time: '10:00' },
  });
  expect(ask('תשנה את הקניות לשעה 8 בערב')).toMatchObject({ action: 'move', hour: { time: '20:00' } });
  expect(ask('תבטל את הפגישה של מחר ב-18:00')).toMatchObject({ title: 'הפגישה', hour: { time: '18:00' } });
});
test('today with an hour is something to set, and not only talk', () =>
  expect(ask('קניות היום ב-18:00')).toMatchObject({ action: 'add', title: 'קניות', unsure: false }));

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
