import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { eventsApi } from '../../api/events.api.js';
import { ideasApi } from '../../api/ideas.api.js';
import { trashApi } from '../../api/trash.api.js';
import { addDays, formatDate, startOfToday, toIsoDate } from '../../utils/dates.js';
import { dayName } from './answerParts.js';
import { createAnswers } from './answers.js';
import { understand } from './understand.js';

vi.mock('../../api/events.api.js', () => ({
  eventsApi: { create: vi.fn(), update: vi.fn(), remove: vi.fn(), move: vi.fn() },
}));
vi.mock('../../api/ideas.api.js', () => ({
  ideasApi: { create: vi.fn(), remove: vi.fn(), list: vi.fn(), getSuggestions: vi.fn() },
}));
vi.mock('../../api/trash.api.js', () => ({ trashApi: { restore: vi.fn() } }));

const inDays = (n) => addDays(startOfToday(), n);
const event = (id, title, days, type = 'date') => ({ id, spaceId: 's1', title, type, date: toIsoDate(inDays(days)) });
const labels = (list) => list.map(({ label }) => label);
const press = (answer, label) =>
  [...(answer.buttons ?? []), ...(answer.ideas ?? [])].find((b) => b.label === label).run();

function journalWith(overrides) {
  return {
    spaceId: 's1',
    isPrivate: false,
    coupleSpace: { id: 's1' },
    isSharedItem: () => false,
    relationshipStart: null,
    events: [],
    memories: [],
    showHebrew: false,
    openDialog: vi.fn(),
    refreshData: vi.fn(),
    showDay: vi.fn(),
    goTo: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  eventsApi.create.mockImplementation(async (spaceId, fields) => ({ id: 'new', spaceId, ...fields }));
  eventsApi.update.mockImplementation(async (spaceId, id, fields) => ({ id, spaceId, title: 'סרט', ...fields }));
  ideasApi.create.mockImplementation(async (spaceId, fields) => ({ id: 'i1', spaceId, ...fields }));
  ideasApi.list.mockResolvedValue([{ text: 'שלנו' }]);
  ideasApi.getSuggestions.mockResolvedValue({ dates: ['פיקניק', 'מוזיאון'], gifts: ['ספר'], wishes: ['תודה'] });
});

test('an event is set at once, and can be undone and brought back', async () => {
  const journal = journalWith();
  const answer = await createAnswers(journal)({ action: 'add', title: 'סרט', date: inDays(1), type: 'date' });
  expect(eventsApi.create).toHaveBeenCalledWith('s1', {
    type: 'date',
    title: 'סרט',
    date: toIsoDate(inDays(1)),
    yearly: false,
    calendar: 'gregorian',
    clientKey: expect.any(String),
  });
  expect(answer.text).toBe('נקבע למחר.');
  expect(answer.events[0]).toMatchObject({ id: 'new', daysLeft: 1 });
  expect(journal.showDay).toHaveBeenCalledWith(inDays(1));

  const undone = await press(answer, 'ביטול');
  expect(eventsApi.remove).toHaveBeenCalledWith('s1', 'new');
  expect((await press(undone, 'להחזיר')).text).toBe('האירוע חזר ליומן.');
  expect(trashApi.restore).toHaveBeenCalledWith('events', expect.objectContaining({ id: 'new' }));
});

test('an event that returns is set so, and says it', async () => {
  const command = { action: 'add', title: 'חוג', date: inDays(1), type: 'other', repeat: 'weekly', unsure: true };
  const asked = await createAnswers(journalWith())(command);
  expect(asked.text).toBe('לקבוע "חוג" למחר, כל שבוע?');
  const answer = await press(asked, asked.buttons[0].label);
  expect(eventsApi.create).toHaveBeenLastCalledWith('s1', expect.objectContaining({ yearly: false, repeat: 'weekly' }));
  expect(answer.text).toBe('נקבע למחר, ומשם כל שבוע.');
});

test('the last day of what goes on is kept: of a repeat as its end, and of a holiday as its last day', async () => {
  const answer = createAnswers(journalWith());
  const weekly = { action: 'add', title: 'חוג', date: inDays(1), type: 'other', repeat: 'weekly', until: inDays(29) };
  await answer(weekly);
  const saved = () => eventsApi.create.mock.lastCall[1];
  expect(saved()).toMatchObject({ date: toIsoDate(inDays(1)), repeat: 'weekly', repeatUntil: toIsoDate(inDays(29)) });
  const said = await answer({ action: 'add', title: 'חופשה', date: inDays(1), type: 'trip', until: inDays(4) });
  expect(saved()).toMatchObject({ date: toIsoDate(inDays(1)), endDate: toIsoDate(inDays(4)) });
  expect(saved()).not.toHaveProperty('notes');
  expect(saved()).not.toHaveProperty('repeatUntil');
  expect(said.text).toBe(`נקבע ממחר עד ${dayName(inDays(4))}.`);
});

test('the hour is set and said, and the other half of the day is a press away', async () => {
  const answer = createAnswers(journalWith());
  const command = { action: 'add', title: 'קניות', date: inDays(1), type: 'other' };
  const said = await answer({ ...command, hour: { time: '18:00', until: '20:00' } });
  expect(eventsApi.create.mock.lastCall[1]).toMatchObject({ time: '18:00', notes: 'עד 20:00' });
  expect(said.text).toBe('נקבע למחר ב־18:00, ובהערות כתוב: עד 20:00.');
  expect(labels(said.buttons)).toEqual(['ביטול']);

  const guessed = await answer({ ...command, hour: { time: '08:00', other: '20:00' } });
  eventsApi.update.mockResolvedValue({ ...event('new', 'קניות', 1), time: '20:00' });
  expect((await press(guessed, 'לא, ב־20:00')).text).toBe('עבר ל־20:00.');
  expect(eventsApi.update.mock.lastCall[2]).toMatchObject({ time: '20:00' });
  expect(eventsApi.update.mock.lastCall[2]).not.toHaveProperty('date');
});

test('an hour, or a day with one, answers "when?"', async () => {
  const answer = createAnswers(journalWith());
  const when = await answer({ action: 'add', title: 'קניות', date: null, type: 'other' });
  await when.next('מחר ב-18:00', null);
  expect(eventsApi.create.mock.lastCall[1]).toMatchObject({ date: toIsoDate(inDays(1)), time: '18:00' });
  await when.next('23:59', null);
  expect(eventsApi.create.mock.lastCall[1]).toMatchObject({ date: toIsoDate(inDays(0)), time: '23:59' });
  const what = await answer({ action: 'add', title: '', date: inDays(1), type: 'other' });
  await what.next('קניות ב-18:00', { action: 'add', title: 'קניות', date: null, hour: { time: '18:00' } });
  expect(eventsApi.create.mock.lastCall[1]).toMatchObject({ title: 'קניות', time: '18:00' });
});

test('a holiday is found on any of its days, and says when it is', async () => {
  const trip = { ...event('t', 'אילת', -1, 'trip'), endDate: toIsoDate(inDays(2)) };
  const journal = journalWith({ events: [trip] });
  const answer = createAnswers(journal);
  const shown = await answer({ action: 'show', from: inDays(1), to: inDays(1) });
  expect(shown.events[0]).toMatchObject({ id: 't', ongoing: true });
  expect(journal.showDay).toHaveBeenCalledWith(inDays(1));
  expect((await answer({ action: 'find', title: 'אילת' })).text).toBe(`אילת: עכשיו, עד ${dayName(inDays(2))}.`);
  const sure = await answer({ action: 'delete', title: 'החופשה', date: inDays(1) });
  expect(sure.events[0].id).toBe('t');
});

test('what is missing is asked for, and what is written next answers it', async () => {
  const answer = createAnswers(journalWith());
  const when = await answer({ action: 'add', title: 'סרט', date: null, type: 'date' });
  expect(when.text).toBe('מתי לקבוע את "סרט"?');
  expect(labels(when.buttons)).toEqual(['מחר', 'ביום שישי', 'בעוד שבוע']);
  expect(when.next('משהו אחר', { action: 'upcoming' })).toBeNull();
  expect((await when.next('מחר', null)).text).toBe('נקבע למחר.');

  const what = await answer({ action: 'add', title: '', date: inDays(1), type: 'other' });
  expect(what.text).toBe('מה קובעים למחר?');
  await what.next('יום הולדת לסבתא', null);
  expect(eventsApi.create).toHaveBeenLastCalledWith('s1', expect.objectContaining({ type: 'birthday', yearly: true }));
});

test('what may not be a request waits for a yes', async () => {
  const command = { action: 'add', title: 'סרט', date: inDays(1), type: 'date', unsure: true };
  const answer = await createAnswers(journalWith())(command);
  expect(answer.text).toBe('לקבוע "סרט" למחר?');
  expect(eventsApi.create).not.toHaveBeenCalled();
  expect((await press(answer, 'כן')).text).toBe('נקבע למחר.');
});

test('from my journal, an event can be shared with the couple', async () => {
  const journal = journalWith({ isPrivate: true, coupleSpace: { id: 'ours' } });
  const answer = await createAnswers(journal)({ action: 'add', title: 'סרט', date: inDays(1), type: 'date' });
  await press(answer, 'לשתף ביומן הזוגי');
  expect(eventsApi.move).toHaveBeenCalledWith('s1', 'new', 'ours');
});

test('deleting always asks, and says which event was meant', async () => {
  const events = [event('a', 'סרט', 2), event('b', 'סרט', 5), event('c', 'פיקניק', 3)];
  const answer = createAnswers(journalWith({ events }));
  const which = await answer({ action: 'delete', title: 'סרט', date: null });
  expect(which.text).toBe('לאיזה מהם הכוונה?');
  expect(which.buttons).toHaveLength(2);

  const sure = await answer({ action: 'delete', title: 'פיקניק', date: null });
  expect(sure.events[0].id).toBe('c');
  expect(eventsApi.remove).not.toHaveBeenCalled();
  expect((await press(sure, 'כן, לבטל')).text).toBe('בוטל, ועבר לסל המחזור.');
  expect(eventsApi.remove).toHaveBeenCalledWith('s1', 'c');

  expect((await answer({ action: 'delete', title: 'צניחה', date: null })).text).toBe(
    'לא מצאתי אירוע כזה. זה מה שקבוע:',
  );
});

test('an event moves to another day, and back', async () => {
  const answer = createAnswers(journalWith({ events: [event('a', 'סרט', 2)] }));
  const moved = await answer({ action: 'move', title: 'סרט', date: null, to: inDays(1) });
  expect(moved.text).toBe('עבר למחר.');
  expect(eventsApi.update).toHaveBeenLastCalledWith('s1', 'a', { date: toIsoDate(inDays(1)) });
  expect((await press(moved, 'ביטול')).text).toBe('האירוע חזר לתאריך הקודם.');
  expect(eventsApi.update).toHaveBeenLastCalledWith('s1', 'a', { date: toIsoDate(inDays(2)) });
  expect((await answer({ action: 'move', title: 'סרט', date: null, to: null })).text).toBe(
    'לאיזה יום להעביר את "סרט"?',
  );
});

test('the calendar: what is planned, what is next, and what was looked for', async () => {
  const journal = journalWith({ events: [event('a', 'סרט', 1), event('b', 'טיול', -9, 'trip')] });
  const answer = createAnswers(journal);
  expect(await answer({ action: 'show', from: inDays(1), to: inDays(1) })).toMatchObject({
    text: 'מחר: אירוע אחד.',
    events: [{ id: 'a' }],
  });
  const free = await answer({ action: 'show', from: inDays(0), to: inDays(0) });
  expect(free.text).toBe('היום: עוד לא קבוע כלום.');
  expect(labels(free.buttons)).toEqual(['לקבוע משהו', 'רעיון לדייט']);
  expect((await answer({ action: 'upcoming' })).events.map((e) => e.id)).toEqual(['a']);
  expect((await answer({ action: 'find', title: 'סרט' })).text).toBe('סרט: מחר.');
  expect(await answer({ action: 'find', title: 'טיול' })).toMatchObject({
    text: 'זה מה שמצאתי:',
    events: [{ id: 'b' }],
  });
  expect((await answer({ action: 'find', title: 'צניחה' })).text).toBe('לא מצאתי ביומן "צניחה".');
});

test('ideas are offered, and the one chosen gets a day', async () => {
  const answer = createAnswers(journalWith({ events: [event('a', 'סרט', 1)] }));
  const offered = await answer({ action: 'suggest', category: 'dates', date: inDays(1) });
  expect(offered.text).toBe('מחר כבר קבוע: סרט. הנה כמה רעיונות. אפשר לבחור אחד, ונקבע מתי.');
  expect(labels(offered.ideas).sort()).toEqual(['מוזיאון', 'פיקניק', 'שלנו']);
  expect((await press(offered, 'פיקניק')).events[0].title).toBe('פיקניק');

  const saved = await answer({ action: 'idea', title: 'צניחה', category: 'dates' });
  expect(saved.text).toBe('נשמר ברעיונות: "צניחה".');
  expect((await press(saved, 'לקבוע תאריך')).text).toBe('מתי לקבוע את "צניחה"?');
  expect((await press(saved, 'ביטול')).text).toBe('בוטל.');
  expect(ideasApi.remove).toHaveBeenCalledWith('s1', 'i1');
});

test('the rest of what the chat does', async () => {
  const journal = journalWith({ relationshipStart: toIsoDate(inDays(-10)) });
  const answer = createAnswers(journal);
  expect((await answer({ action: 'together' })).text).toBe('אתם ביחד כבר 10 ימים.');
  expect(await answer({ action: 'open', page: 'places' })).toBeNull();
  expect(journal.goTo).toHaveBeenCalledWith('/places');
  await answer({ action: 'remember', title: 'פיקניק', date: null, text: 'היה פיקניק' });
  expect(journal.openDialog).toHaveBeenCalledWith('memory', {
    title: 'פיקניק',
    date: toIsoDate(startOfToday()),
    text: 'היה פיקניק',
  });
  expect((await answer({ action: 'help' })).examples.length).toBeGreaterThan(2);
});

/** An answer to a journal with one event, whose updates are saved over it as the server would. */
function changing(one) {
  let saved = { revision: 1, yearly: false, repeat: null, notes: '', ...one };
  eventsApi.update.mockImplementation((_space, _id, change) => Promise.resolve((saved = { ...saved, ...change })));
  const journal = Object.defineProperty(journalWith({}), 'events', { get: () => [saved] });
  return { answer: createAnswers(journal), now: () => saved };
}
const trip = { ...event('t', 'חופשה', 10, 'trip'), endDate: toIsoDate(inDays(14)) };

test('a holiday is made longer or shorter, and as it was again', async () => {
  const { answer, now } = changing(trip);
  const stretch = { action: 'stretch', title: 'החופשה', date: null };
  const said = await answer({ ...stretch, until: inDays(16) });
  expect(said.text).toBe(`עודכן: עד ${dayName(inDays(16))}.`);
  expect(now()).toMatchObject({ date: trip.date, endDate: toIsoDate(inDays(16)) });
  await press(said, 'ביטול');
  expect(now().endDate).toBe(trip.endDate);
  await answer({ ...stretch, by: { days: -1, months: 0 } });
  expect(now().endDate).toBe(toIsoDate(inDays(13)));
  await answer({ ...stretch, length: { days: 3, months: 0 } });
  expect(now().endDate).toBe(toIsoDate(inDays(12)));
  expect((await answer({ ...stretch, length: { days: 1, months: 0 } })).text).toBe('עודכן: ליום אחד.');
  expect(now().endDate).toBe(null);
  expect((await answer({ ...stretch, until: inDays(3) })).text).toContain('צריך להיות אחרי זה');
  const until = await answer(stretch);
  expect(until.text).toBe('עד מתי "חופשה"?');
  await until.next(formatDate(inDays(12), { day: 'numeric', month: 'long' }), null);
  expect(now().endDate).toBe(toIsoDate(inDays(12)));
});

test('a holiday moves whole, or to new days, and back', async () => {
  const { answer, now } = changing(trip);
  const move = { action: 'move', title: 'החופשה', date: null };
  const said = await answer({ ...move, to: inDays(20) });
  expect(now()).toMatchObject({ date: toIsoDate(inDays(20)), endDate: toIsoDate(inDays(24)) });
  await press(said, 'ביטול');
  expect(now()).toMatchObject({ date: trip.date, endDate: trip.endDate });
  await answer({ ...move, to: inDays(20), until: inDays(21) });
  expect(now()).toMatchObject({ date: toIsoDate(inDays(20)), endDate: toIsoDate(inDays(21)) });
  expect(now()).not.toHaveProperty('time');
});

test('an hour moves, by how much too, goes away and comes back; an end in the notes goes with it', async () => {
  const { answer, now } = changing({ ...event('a', 'קניות', 2), time: '23:30', notes: 'עד 23:50' });
  const move = { action: 'move', title: 'קניות', date: null, to: null };
  const later = await answer({ ...move, by: { minutes: 60 } });
  expect(now()).toMatchObject({ date: toIsoDate(inDays(3)), time: '00:30', notes: 'עד 00:50' });
  await press(later, 'ביטול');
  expect(now()).toMatchObject({ date: toIsoDate(inDays(2)), time: '23:30', notes: 'עד 23:50' });
  expect((await answer({ ...move, hour: { time: '20:00', from: '23:30' } })).text).toBe('עבר ל־20:00.');
  const gone = await answer({ ...move, hour: { time: null } });
  expect(gone.text).toBe('השעה ירדה, והאירוע ליום שלם.');
  expect(now().time).toBe(null);
  await press(gone, 'ביטול');
  expect(now().time).toBe('20:00');
  const which = await answer({ ...move, hour: { isAsked: true } });
  await which.next('8 בערב', null);
  expect(now().time).toBe('20:00');
});

describe('at five in the afternoon', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date(2027, 1, 3, 17), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());
  test.each([
    ['קניות היום ב-8', '2027-02-03', '20:00'],
    ['טיסה הלילה ב-2', '2027-02-04', '02:00'],
    ['סרט הלילה ב-12', '2027-02-04', '00:00'],
    ['קניות היום ב-18:00', '2027-02-03', '18:00'],
  ])('an hour that has passed is not the one that was meant: %s', async (text, date, time) => {
    await createAnswers(journalWith())(understand(text, startOfToday()));
    expect(eventsApi.create.mock.lastCall[1]).toMatchObject({ date, time });
  });
});

describe('an event that is there', () => {
  const conflict = (current) => Object.assign(new Error(), { details: { code: 'edit_conflict', current } });
  function said(events, text) {
    eventsApi.update.mockImplementation(async (_space, _id, fields) => ({ ...events[0], ...fields }));
    return createAnswers(journalWith({ events }))(understand(text, startOfToday()));
  }
  const saved = () => eventsApi.update.mock.lastCall[2];

  test('stays on its half of the day, and the other one is a button', async () => {
    const answer = await said([{ ...event('e1', 'קניות', 1), time: '18:00' }], 'תעביר את הקניות ל-8');
    expect(answer.text).toBe('עבר ל־20:00.');
    await press(answer, 'לא, ב־08:00');
    expect(saved()).toMatchObject({ time: '08:00' });
    await said([{ ...event('e1', 'קניות', 1), time: '09:00' }], 'תעביר את הקניות ל-3');
    expect(saved()).toMatchObject({ time: '15:00' });
    await said([event('e1', 'סרט', 1)], 'תעביר את הסרט ל-9');
    expect(saved()).toMatchObject({ time: '21:00' });
  });

  test('is changed, and not set again, when its name is said with "ה"', async () => {
    const events = [{ ...event('e1', 'קניות', 1), time: '18:00' }];
    const answer = await said(events, 'הקניות מחר ב-21:00');
    expect(answer.text).toBe('"קניות" כבר ביומן למחר ב־18:00. לשנות ל־21:00?');
    expect(eventsApi.create).not.toHaveBeenCalled();
    await press(answer, 'כן, לשנות');
    expect(saved()).toMatchObject({ time: '21:00' });
    await press(answer, 'לא, אירוע חדש');
    expect(eventsApi.create.mock.lastCall[1]).toMatchObject({ title: 'הקניות', time: '21:00' });
    await said(events, 'קניות מחר ב-21:00');
    expect(eventsApi.create).toHaveBeenCalledTimes(2);
  });

  test('goes to next week on the same weekday, or only its first day moves', async () => {
    const trip = { ...event('e1', 'חופשה', 40, 'trip'), endDate: toIsoDate(inDays(45)) };
    await said([trip], 'תדחה את החופשה לשבוע הבא');
    const { date, endDate } = saved();
    expect(new Date(`${date}T12:00`).getDay()).toBe(inDays(40).getDay());
    expect(new Date(`${endDate}T12:00`) - new Date(`${date}T12:00`)).toBeCloseTo(5 * 86_400_000, -8);
    const start = inDays(42);
    await said([trip], `תעביר את תחילת החופשה ל-${start.getDate()}.${start.getMonth() + 1}`);
    expect(saved()).toMatchObject({ date: toIsoDate(start), endDate: trip.endDate });
  });

  test('that ends, when there is none like it: proposed as a day of its own', async () => {
    const day = inDays(9);
    const answer = await said([], `הקורס מסתיים ב-${day.getDate()}.${day.getMonth() + 1}`);
    expect(answer.text).toBe(`לקבוע "הקורס מסתיים" ל${dayName(day)}?`);
  });

  test('that returns goes on with no end', async () => {
    const weekly = { ...event('e1', 'חוג', 1), repeat: 'weekly', repeatUntil: toIsoDate(inDays(60)) };
    const answer = await said([weekly], 'תוריד את תאריך הסיום של החוג');
    expect(saved()).toMatchObject({ repeatUntil: null });
    expect(answer.text).toBe('עודכן: בלי תאריך סיום.');
  });

  test('whose days changed meanwhile is not taken back to what no longer fits', async () => {
    const trip = { ...event('e1', 'חופשה', 10, 'trip'), endDate: toIsoDate(inDays(12)) };
    const answer = await said([trip], 'תאריך את החופשה ביום');
    expect(saved()).toMatchObject({ endDate: toIsoDate(inDays(13)) });
    const moved = { ...trip, date: toIsoDate(inDays(30)), endDate: toIsoDate(inDays(33)) };
    eventsApi.update.mockRejectedValueOnce(conflict(moved));
    const undone = await press(answer, 'ביטול');
    expect(undone.text).toContain('לכן אי אפשר לבטל מכאן.');
    expect(undone.buttons).toBeUndefined();

    eventsApi.update.mockRejectedValueOnce(conflict(moved));
    const asked = await said([trip], 'תאריך את החופשה ביום');
    await press(asked, 'כן, לשנות');
    expect(saved()).toMatchObject({ endDate: toIsoDate(inDays(34)) }); // A day more than it is now
  });
});

test('from now is a day and an hour', async () => {
  vi.useFakeTimers({ now: new Date(2027, 1, 3, 22, 58), toFake: ['Date'] });
  await createAnswers(journalWith())(understand('קניות בעוד שעתיים', startOfToday()));
  expect(eventsApi.create.mock.lastCall[1]).toMatchObject({ date: '2027-02-04', time: '01:00' });
  vi.useRealTimers();
});

describe('what returns every week', () => {
  const weekly = () => ({ ...event('e1', 'חוג ריקוד', 1, 'other'), repeat: 'weekly', yearly: false, revision: 1 });

  test('moving it says that all of it moves, and waits for a yes', async () => {
    eventsApi.update.mockImplementation(async (_space, _id, fields) => ({ ...weekly(), ...fields }));
    const answer = await createAnswers(journalWith({ events: [weekly()] }))({
      action: 'move',
      title: 'חוג ריקוד',
      to: inDays(3),
    });
    expect(answer.text).toContain('וכל החזרות שלו עוברות יחד');
    expect(eventsApi.update).not.toHaveBeenCalled();
    const done = await press(answer, 'כן, את כולן');
    expect(done.text).toContain('כל החזרות עברו');
    expect(eventsApi.update).toHaveBeenCalledWith('s1', 'e1', expect.objectContaining({ date: toIsoDate(inDays(3)) }));
  });

  test('deleting it says so too', async () => {
    const answer = await createAnswers(journalWith({ events: [weekly()] }))({ action: 'delete', title: 'חוג ריקוד' });
    expect(answer.text).toContain('לבטל את כל החזרות שלו?');
    expect(labels(answer.buttons)).toEqual(['כן, לבטל הכול']);
  });
});

test('"מחר בערב" sets the day and asks for the hour, which is of the evening', async () => {
  eventsApi.update.mockImplementation(async (_space, _id, fields) => ({
    ...event('new', 'סרט', 1),
    revision: 2,
    ...fields,
  }));
  const command = {
    action: 'add',
    title: 'סרט',
    date: inDays(1),
    type: 'date',
    part: { part: 'evening', words: 'בערב' },
  };
  const answer = await createAnswers(journalWith())(command);
  expect(answer.text).toBe('נקבע למחר. באיזו שעה בערב?');
  const later = await answer.next('8', null);
  expect(eventsApi.update).toHaveBeenCalledWith('s1', 'new', expect.objectContaining({ time: '20:00' }));
  expect(later.text).toBe('עבר ל־20:00.');
});

test('what was: the memories of that time or of that thing', async () => {
  const memory = (id, title, date, place = '') => ({ id, title, date, place });
  const memories = [
    memory('m1', 'סושי', '2024-05-02', 'תל אביב'),
    memory('m2', 'טיול', '2024-03-01', 'קיסריה'),
    memory('m3', 'פיקניק', '2023-03-01'),
  ];
  const answer = createAnswers(journalWith({ memories }));
  const ids = (said) => said.memories.map(({ id }) => id);
  const year = { from: new Date(2024, 0, 1), to: new Date(2024, 11, 31) };
  expect(ids(await answer({ action: 'recall', title: '', ...year }))).toEqual(['m1', 'm2']);
  expect(ids(await answer({ action: 'recall', title: 'בקיסריה', from: null, to: null }))).toEqual(['m2']);
  expect((await answer({ action: 'recall', title: 'בפריז', from: null, to: null })).text).toBe(
    'לא מצאתי ביומן "בפריז".',
  );
});

test('when a holiday is, and what is set for it', async () => {
  const answer = await createAnswers(journalWith())({ action: 'holiday', name: 'חנוכה' });
  expect(answer.text).toMatch(/^חנוכה/);
  expect(answer.text).toContain(' עד ');
});

describe('what is written after "מתי?"', () => {
  const ask = (answer) => answer({ action: 'add', title: 'תור לרופא', date: null, type: 'other' });
  const write = (question, answer, text) => question.next(text, understand(text, startOfToday()), answer);
  const titles = () => eventsApi.create.mock.calls.map(([, { title }]) => title);

  test('something else with a day in it is asked about, and neither is lost', async () => {
    const answer = createAnswers(journalWith());
    const text = 'ארוחה אצל ההורים ביום שישי';
    const which = await write(await ask(answer), answer, text);
    expect(which.text).toBe('"ארוחה אצל ההורים" זה משהו חדש לקבוע?');
    expect(titles()).toEqual([]);
    await press(which, 'כן, משהו חדש');
    await press(which, 'לא, זה התאריך');
    expect(titles()).toEqual(['ארוחה אצל ההורים', 'תור לרופא']);
  });

  test('a day said in more words is only the day', async () => {
    const answer = createAnswers(journalWith());
    for (const text of ['ביום שישי', 'נראה לי ביום שישי', 'ביום שישי אם אפשר'])
      expect((await write(await ask(answer), answer, text)).text, text).toMatch(/^נקבע ל/);
    expect(new Set(titles())).toEqual(new Set(['תור לרופא']));
  });
});

test('a holiday goes on until a day of the month it is in, said with no month', async () => {
  const trip = { ...event('t', 'חופשה', 0, 'trip'), date: '2027-02-03', revision: 1 };
  eventsApi.update.mockImplementation(async (spaceId, id, fields) => ({ ...trip, ...fields }));
  const answer = createAnswers(journalWith({ events: [trip] }));
  await answer(understand('תאריך את החופשה עד ה-9', startOfToday()));
  expect(eventsApi.update).toHaveBeenCalledWith('s1', 't', expect.objectContaining({ endDate: '2027-02-09' }));
});

test('a birthday on February 29 is said on the day it comes next', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 28, 12) });
  try {
    const answer = createAnswers(journalWith());
    const said = await answer(understand('יום ההולדת שלי ב-29 בפברואר', startOfToday()));
    expect(said.text).toContain('28 בפברואר 2027');
    expect(said.events[0].daysLeft).toBe(62);
  } finally {
    vi.useRealTimers();
  }
});

test('a holiday in a year that was said, also one that passed; and how long you are together, in good Hebrew', async () => {
  const start = addDays(new Date(new Date().getFullYear() - 2, new Date().getMonth(), new Date().getDate()), 0);
  const answer = createAnswers(journalWith({ relationshipStart: toIsoDate(start) }));
  expect((await answer({ action: 'holiday', name: 'ראש השנה', year: 2029 })).text).toMatch(/^ראש השנה: מ.*ספטמבר 2029/);
  expect((await answer({ action: 'holiday', name: 'חנוכה', year: 2025 })).text).toMatch(
    /^חנוכה: מ.*15 בדצמבר 2025 עד .*22 בדצמבר 2025\.$/,
  );
  expect((await answer({ action: 'together' })).text).toMatch(/^אתם ביחד כבר שנתיים/);
});
