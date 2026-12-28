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
test.each([
  ['תוסיף לחופשה תאריך סיום 9 בפברואר', { action: 'stretch', title: 'החופשה' }],
  ['תוסיף תאריך סיום לחופשה ב-9 בפברואר', { action: 'stretch', title: 'החופשה' }],
  ['החופשה מסתיימת ב-9 בפברואר', { action: 'stretch', title: 'החופשה' }],
  ['תוסיף לחופשה עוד יום', { action: 'stretch', title: 'החופשה', by: { days: 1 } }],
  ['תוסיף לקניות של מחר שעה 18:00', { action: 'move', title: 'הקניות', hour: { time: '18:00' } }],
  ['תוסיף את השעה 19:00 לקניות', { action: 'move', title: 'הקניות', hour: { time: '19:00' } }],
  ['תוסיף פגישה מחר בשעה 18:00', { action: 'add', title: 'פגישה', hour: { time: '18:00' } }],
  ['תזכיר לי מחר בשעה 18:00 להוציא כביסה', { action: 'add', title: 'להוציא כביסה' }],
  ['שנה את הקניות ל-22:00', { action: 'move', title: 'הקניות', hour: { time: '22:00' } }],
  ['תעביר את הקניות של מחר ל-8', { action: 'move', date: '2026-12-14', to: null, hour: { time: '08:00' } }],
  ['תעביר את הקניות של מחר ליום ראשון', { action: 'move', date: '2026-12-14', to: '2026-12-20' }],
  ['תדחה את הקניות של מחר ביומיים', { action: 'move', date: '2026-12-14', to: null, by: { days: 2 } }],
  ['תזיז את הקניות שעה קדימה', { action: 'move', title: 'הקניות', by: { minutes: 60 } }],
  ['תזיז את הקניות יומיים אחורה', { action: 'move', title: 'הקניות', by: { days: -2 } }],
  ['תדחה את החופשה לשבוע הבא', { action: 'move', title: 'החופשה', toNextWeek: true }],
  ['תעביר את תחילת החופשה ל-4 בפברואר', { action: 'move', title: 'החופשה', isStart: true }],
  ['באיזה תאריך החופשה?', { action: 'find', title: 'החופשה' }],
  ['מה התאריך של החופשה?', { action: 'find', title: 'החופשה' }],
  ['תזכיר לי מחר לשנות את הסיסמה', { action: 'add', title: 'לשנות את הסיסמה' }],
  ['תזכיר לי לבטל את המנוי ב-5 במרץ', { action: 'add', title: 'לבטל את המנוי' }],
  ['שבוע באילת מ-3 בפברואר', { action: 'add', title: 'חופשה באילת', until: '2027-02-09' }],
  ['קניות בעוד שעתיים', { action: 'add', title: 'קניות', hour: { fromNow: 120 } }],
  ['תזכיר לי בעוד שעה להוציא כביסה', { action: 'add', title: 'להוציא כביסה', hour: { fromNow: 60 } }],
])('of what is there, or from now: %s', (text, command) => expect(ask(text)).toMatchObject(command));
test('until when, with no minutes, is after it began', () => {
  expect(ask('שמירה מחר מ-4 עד 7')).toMatchObject({ title: 'שמירה', hour: { time: '16:00', until: '19:00' } });
  expect(ask('שמירה מחר 9:30-11').hour).toMatchObject({ time: '09:30', until: '11:00' });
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
test.each([
  ['סרט מחר בשמונה', 'סרט', '20:00'],
  ['קניות מחר בשמונה', 'קניות', '08:00'],
  ['ארוחת ערב מחר בשמונה וחצי', 'ארוחת ערב', '20:30'],
  ['ארוחת בוקר מחר ב-8', 'ארוחת בוקר', '08:00'],
  ['בר מצווה מחר ב-10', 'בר מצווה', '10:00'],
  ['הצגה לילדים מחר ב-10', 'הצגה לילדים', '10:00'],
  ['קניות מחר בחמש ועשרים', 'קניות', '17:20'],
  ['קניות מחר בעשרה לשמונה', 'קניות', '07:50'],
  ['קניות מחר ב 18:00', 'קניות', '18:00'],
  ['קניות מחר אחרי 18:00', 'קניות', '18:00'],
  ['קניות מחר בשש', 'קניות', '18:00'],
  ['סרט מחר ב-20.30', 'סרט', '20:30'],
  ['סרט מחר ברבע לשמונה בערב', 'סרט', '19:45'],
  ['ערב בשניים מחר', 'ערב בשניים', undefined],
])('an hour in a word, or with a dot: %s', (text, title, time) => {
  expect(ask(text).title).toBe(title);
  expect(hourOf(text)).toBe(time);
});
test.each([
  ['תעביר את הקניות מ-18:00 ל-20:00', { title: 'הקניות', to: null, hour: { time: '20:00', from: '18:00' } }],
  ['תעביר את הקניות של 18:00 ל-20:00', { title: 'הקניות', to: null, hour: { time: '20:00', from: '18:00' } }],
  ['תזיז את הפגישה מ-6 ל-8 בערב', { title: 'הפגישה', hour: { time: '20:00', from: '18:00' } }],
  ['תעביר את הקניות מ-18:00 למחר ב-20:00', { title: 'הקניות', to: '2026-12-14', hour: { time: '20:00' } }],
  ['תשנה את השעה של הקניות ל-20:00', { title: 'הקניות', hour: { time: '20:00' } }],
  ['תשנה את השעה של הקניות', { title: 'הקניות', hour: { isAsked: true } }],
  ['תוריד את השעה מהקניות', { title: 'הקניות', hour: { time: null } }],
  ['תדחה את הקניות בשעה', { title: 'הקניות', by: { minutes: 60 } }],
  ['תקדים את הקניות בחצי שעה', { title: 'הקניות', by: { minutes: -30 } }],
  ['תדחה את החופשה ביומיים', { title: 'החופשה', by: { days: 2, months: 0 } }],
  ['תעביר את החופשה ל-3 עד 7 בפברואר', { title: 'החופשה', to: '2027-02-03', until: '2027-02-07' }],
  ['תעביר את החופשה ל-3-7 בפברואר', { title: 'החופשה', to: '2027-02-03', until: '2027-02-07' }],
  ['תעביר את החופשה מ-3 ל-7 בפברואר', { title: 'החופשה', date: '2027-02-03', to: '2027-02-07' }],
  ['תעביר את הסרט מיום שני ליום שלישי', { title: 'הסרט', date: '2026-12-14', to: '2026-12-15' }],
])('changes when it is: %s', (text, expected) => expect(ask(text)).toMatchObject({ action: 'move', ...expected }));
test('a date is not an hour, and moving to it brings none', () => {
  for (const text of ['תעביר את החופשה ל-3 עד 7 בפברואר', 'תעביר את החופשה ל-3 בפברואר'])
    expect(ask(text)).not.toHaveProperty('hour');
});
test.each([
  ['תאריך את החופשה עד 9 בפברואר', { until: '2027-02-09' }],
  ['תאריכי את החופשה ביומיים', { by: { days: 2 } }],
  ['להאריך את החופשה בעוד יום', { by: { days: 1 } }],
  ['תקצר את החופשה ביום', { by: { days: -1 } }],
  ['תקצר את החופשה ל-3 ימים', { length: { days: 3 } }],
  ['תשנה את תאריך הסיום של החופשה ל-9 בפברואר', { until: '2027-02-09' }],
  ['תשנה את הסוף של החופשה ל-9 בפברואר', { until: '2027-02-09' }],
  ['תאריך את החופשה', {}],
])('changes until when: %s', (text, expected) =>
  expect(ask(text)).toMatchObject({ action: 'stretch', title: 'החופשה', ...expected }),
);
test.each([
  ['חופשה מראשון לרביעי', '2026-12-20', '2026-12-23'],
  ['חופשה ב-3 בפברואר לשבוע', '2027-02-03', '2027-02-09'],
  ['חופשה מחר ל-5 ימים', '2026-12-14', '2026-12-18'],
  ['חופשה ביום ראשון לשלושה ימים', '2026-12-20', '2026-12-22'],
  ['צימר ב-3 בפברואר ליומיים', '2027-02-03', '2027-02-04'],
])('goes on for days: %s', (text, date, until) => {
  expect(ask(text)).toMatchObject({ action: 'add', date, until, unsure: false });
  expect(ask(text).title).toMatch(/^(חופשה|צימר)$/);
});
test.each([
  ['חופשה באילת 3.2-7.2', '2027-02-03', '2027-02-07'],
  ['חופשה מ-28 בינואר - 3 בפברואר', '2027-01-28', '2027-02-03'],
  ['צימר מחמישי עד שבת', '2026-12-17', '2026-12-19'],
  ['צימר מיום חמישי עד מוצאי שבת', '2026-12-17', '2026-12-19'],
  ['חופשה של שבוע מ-3 בפברואר', '2027-02-03', '2027-02-09'],
  ['נופש ממחר למשך 3 ימים', '2026-12-14', '2026-12-16'],
  ['טיול יומיים בצפון מחר', '2026-12-14', '2026-12-15'],
  ['שבוע חופשה מ-3 בפברואר', '2027-02-03', '2027-02-09'],
  ['חופשה מ-3 בפברואר ל-4 לילות', '2027-02-03', '2027-02-07'],
  ['נוסעים לאילת ביום חמישי וחוזרים ביום ראשון', '2026-12-17', '2026-12-20'],
  ['חופשה מ-3 בפברואר, חזרה ב-7 בפברואר', '2027-02-03', '2027-02-07'],
  ['חופשה בין ראשון לחמישי', '2026-12-20', '2026-12-24'],
])('from one day to another: %s', (text, date, until) =>
  expect(ask(text)).toMatchObject({ action: 'add', date, until, unsure: false }),
);
test('"for a week" waits for the day, and what only looks like a length stays in the name', () => {
  expect(ask('חופשה לשבוע')).toMatchObject({ title: 'חופשה', date: null, length: { days: 7 } });
  expect(ask('קניות ליום הולדת של אמא מחר').title).toBe('קניות ליום הולדת של אמא');
  expect(ask('הרצאה לשבוע הספר מחר').title).toBe('הרצאה לשבוע הספר');
  expect(ask('מתנה לשנה החדשה מחר')).toMatchObject({ action: 'add', title: 'מתנה לשנה החדשה' });
  expect(ask('תוסיף יום הולדת לסבתא ב-5 במרץ')).toMatchObject({ action: 'add', title: 'יום הולדת לסבתא' });
});
test('days are added to a holiday, and its end goes away', () => {
  expect(ask('תוסיף יום לחופשה')).toMatchObject({ action: 'stretch', title: 'החופשה', by: { days: 1 } });
  expect(ask('תוסיף עוד 3 ימים לחופשה באילת')).toMatchObject({ title: 'החופשה באילת', by: { days: 3 } });
  expect(ask('תוריד את תאריך הסיום של החופשה')).toMatchObject({ action: 'stretch', isOff: true });
  expect(ask('תעביר את הסרט לשעה מאוחרת יותר')).toMatchObject({ title: 'הסרט', hour: { isAsked: true } });
});
test('asks about the hour, the end, and a day in a month', () => {
  expect(ask('באיזו שעה הקניות?')).toEqual({ action: 'find', title: 'הקניות' });
  expect(ask('מתי נגמרת החופשה?')).toEqual({ action: 'find', title: 'החופשה' });
  expect(ask('מה יש ב-3 בפברואר?')).toEqual({ action: 'show', from: '2027-02-03', to: '2027-02-03' });
  expect(ask('מה יש לנו מ-3 עד 7 בפברואר?')).toEqual({ action: 'show', from: '2027-02-03', to: '2027-02-07' });
  expect(ask('מה יש בפברואר?')).toEqual({ action: 'show', from: '2027-02-01', to: '2027-02-28' });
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

test('the weekend is both of its days', () => {
  for (const said of ['מה יש לנו בסוף השבוע', 'מה התוכניות לסופ"ש', 'מה בסופ"ש?'])
    expect(ask(said)).toEqual({ action: 'show', from: '2026-12-18', to: '2026-12-19' });
  expect(ask('מה יש לנו ב-3 בפברואר?')).toEqual({ action: 'show', from: '2027-02-03', to: '2027-02-03' });
});

test('what is looked for is not set in the calendar, and a memory is written and not set either', () => {
  expect(ask('חפש סדנה')).toEqual({ action: 'find', title: 'סדנה' });
  expect(ask('תמצא לי את הטיול לאילת')).toEqual({ action: 'find', title: 'הטיול לאילת' });
  expect(ask('תמצאי לי רעיון לדייט')).toMatchObject({ action: 'suggest' });
  expect(ask('תוסיפי חוויה: היינו בים היום')).toMatchObject({ action: 'remember', title: 'היינו בים' });
  expect(ask('תשמור חוויה: צחקנו כל הערב')).toMatchObject({ action: 'remember', title: 'צחקנו כל הערב' });
});

test('questions about what was', () => {
  expect(ask('מה עשינו בקיסריה?')).toMatchObject({ action: 'recall', title: 'בקיסריה', from: null });
  expect(ask('מה היה ב־2024')).toEqual({ action: 'recall', title: '', from: '2024-01-01', to: '2024-12-31' });
  expect(ask('מה עשינו בקיץ')).toEqual({ action: 'recall', title: '', from: '2026-06-01', to: '2026-08-31' });
  expect(ask('איפה היינו בחנוכה?')).toEqual({ action: 'recall', title: '', from: '2026-12-05', to: '2026-12-12' });
  expect(ask('מה עשינו ב-3 במאי')).toMatchObject({ title: '', from: '2026-05-03', to: '2026-05-03' });
  expect(ask('הראה לי חוויות מ-2023')).toMatchObject({ action: 'recall', title: '', from: '2023-01-01' });
});

test('a holiday by its name', () => {
  expect(ask('מתי חנוכה')).toEqual({ action: 'holiday', name: 'חנוכה' });
  expect(ask('מתי ט״ו בשבט?')).toEqual({ action: 'holiday', name: 'ט"ו בשבט' });
  expect(ask('מתי המסיבה של חנוכה?')).toMatchObject({ action: 'find' });
});

test('a part of the day with no hour is kept, and is not a part of the name', () => {
  expect(ask('תקבעי סרט מחר בערב')).toMatchObject({ action: 'add', title: 'סרט', part: { part: 'evening' } });
  expect(ask('תעביר את ארוחת הערב לשבת בצהריים')).toMatchObject({
    action: 'move',
    title: 'ארוחת הערב',
    part: { part: 'noon' },
  });
  expect(ask('תקבע ערב רומנטי מחר')).toMatchObject({ title: 'ערב רומנטי' });
});

test('what was told is a memory, what was called off is deleted, and neither is set in the calendar', () => {
  expect(ask('תרשום שאכלנו היום פיצה מדהימה')).toMatchObject({ action: 'remember', title: 'פיצה מדהימה' });
  expect(ask('הטיול בוטל')).toMatchObject({ action: 'delete', title: 'הטיול' });
  expect(ask('תודה!')).toEqual({ action: 'thanks' });
});

test('more ways to ask what there is', () => {
  expect(ask('מה הלו"ז להיום')).toEqual({ action: 'show', from: '2026-12-13', to: '2026-12-13' });
  expect(ask('תראה לי את האירועים של ינואר')).toEqual({ action: 'show', from: '2027-01-01', to: '2027-01-31' });
  expect(ask('איפה התמונות מפריז')).toMatchObject({ action: 'recall', title: 'מפריז' });
  expect(ask('כמה חוויות יש לנו')).toMatchObject({ action: 'recall', title: '', from: null });
  expect(ask('מתי נפגשנו לראשונה')).toEqual({ action: 'together' });
});

test('"בימי שני" returns every week, and "בין 4 ל-5" is an hour with its end', () => {
  expect(ask('תוסיף חוג פילאטיס בימי שני ב-19:00')).toMatchObject({ title: 'חוג פילאטיס', repeat: 'weekly' });
  expect(plain(ask('תקבע לי תור מחר בין 4 ל-5'))).toMatchObject({
    title: 'תור',
    hour: { time: '16:00', until: '17:00' },
  });
});

test('which ideas there are opens them, and a year may be said with a holiday', () => {
  for (const text of ['אילו רעיונות יש לנו?', 'איזה רעיונות יש לנו', 'מה הרעיונות שלנו?'])
    expect(ask(text), text).toEqual({ action: 'open', page: 'ideas' });
  expect(ask('מתי ראש השנה 2027?')).toEqual({ action: 'holiday', name: 'ראש השנה', year: 2027 });
  expect(ask('תאריך את החופשה עד ה-9')).toMatchObject({ action: 'stretch', title: 'החופשה', untilDay: 9 });
  expect(ask('נסיעה מה-28 בינואר עד ה-2 בפברואר')).toMatchObject({ type: 'trip', unsure: false, until: '2027-02-02' });
});
