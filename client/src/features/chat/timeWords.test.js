import { expect, test } from 'vitest';
import { findDates } from './dateWords.js';
import { findTime } from './timeWords.js';

// How the chat reads an hour, frozen as it is: which half of the day, minutes before and after, "עד", "ב-2 בלילה", a
// move "מ-7 ל-9". Each row: what was said, whether it moves something, and what is read (null: no hour in it, as "ב-8"
// alone, which may be eight people).
const TODAY = new Date(2027, 2, 10, 12);
const SAID = [
  [
    'ערב ב-23:30 עד 1',
    false,
    { time: '23:30', until: '01:00', cut: [{ time: '23:30', until: '01:00', start: 4, end: 16 }] },
  ],
  ['ארוחה ב-8', false, null],
  ['ארוחה ב-8 בערב', false, { time: '20:00', cut: [{ time: '20:00', start: 6, end: 14 }] }],
  ['סרט ב-8', false, null],
  ['פגישה ב-06:00', false, { time: '06:00', cut: [{ time: '06:00', start: 6, end: 13 }] }],
  ['פגישה ב-3', false, null],
  [
    'רופא ב-3 בלילה',
    false,
    { time: '03:00', isAfterMidnight: true, cut: [{ time: '03:00', start: 5, end: 14, isAfterMidnight: true }] },
  ],
  [
    'מחר ב-2 בלילה',
    false,
    { time: '02:00', isAfterMidnight: true, cut: [{ time: '02:00', start: 4, end: 13, isAfterMidnight: true }] },
  ],
  [
    'פגישה ברבע ל-8',
    false,
    { time: '07:45', other: '19:45', cut: [{ time: '07:45', start: 6, end: 14, other: '19:45' }] },
  ],
  [
    'פגישה ב-8 וחצי',
    false,
    { time: '08:30', other: '20:30', cut: [{ time: '08:30', start: 6, end: 14, other: '20:30' }] },
  ],
  [
    'פגישה ב-8:20',
    false,
    { time: '08:20', other: '20:20', cut: [{ time: '08:20', start: 6, end: 12, other: '20:20' }] },
  ],
  ['פגישה בעשרים לתשע בבוקר', false, { time: '08:40', cut: [{ time: '08:40', start: 6, end: 23 }] }],
  ['הערב ב-7', false, { time: '19:00', cut: [{ time: '19:00', start: 5, end: 8 }] }],
  ['בבוקר ב-9', false, { time: '09:00', cut: [{ time: '09:00', start: 0, end: 9 }] }],
  [
    'מחר ב-7 עד 9',
    false,
    {
      time: '07:00',
      other: '19:00',
      until: '09:00',
      cut: [{ time: '07:00', start: 4, end: 12, other: '19:00', until: '09:00' }],
    },
  ],
  [
    'פגישה מ-16:00 עד 7',
    false,
    { time: '16:00', until: '19:00', cut: [{ time: '16:00', start: 6, end: 18, until: '19:00' }] },
  ],
  ['ב-12 בצהריים', false, { time: '12:00', cut: [{ time: '12:00', start: 0, end: 12 }] }],
  ['ב-11 בצהריים', false, { time: '11:00', cut: [{ time: '11:00', start: 0, end: 12 }] }],
  ['ב-11', false, null],
  ['ב-12', false, null],
  ['ב-1', false, null],
  ['ב-0', false, null],
  ['ב-24', false, null],
  ['ב-23:59', false, { time: '23:59', cut: [{ time: '23:59', start: 0, end: 7 }] }],
  ['ארוחת ערב ב-10 בלילה', false, { time: '22:00', cut: [{ time: '22:00', start: 10, end: 20 }] }],
  [
    'יום שישי בשמונה וחצי',
    false,
    { time: '08:30', other: '20:30', cut: [{ time: '08:30', start: 9, end: 20, other: '20:30' }] },
  ],
  ['בעוד שעה', false, null],
  ['ב-10 ורבע', false, { time: '10:15', other: '22:15', cut: [{ time: '10:15', start: 0, end: 9, other: '22:15' }] }],
  ['בשבע בערב עד תשע', false, { time: '19:00', cut: [{ time: '19:00', start: 0, end: 9 }] }],
  ['ב-5 אחר הצהריים', false, { time: '17:00', cut: [{ time: '17:00', start: 0, end: 15 }] }],
  ['ב 7', false, null],
  ['מחר 8 בבוקר', false, { time: '08:00', cut: [{ time: '08:00', start: 4, end: 11 }] }],
  ['להזיז ל-8', true, { time: '08:00', other: '20:00', cut: [{ time: '08:00', start: 6, end: 9, other: '20:00' }] }],
  [
    'להזיז מ-7 ל-9',
    true,
    {
      time: '09:00',
      other: '21:00',
      cut: [
        { time: '07:00', start: 6, end: 9, other: '19:00' },
        { time: '09:00', start: 10, end: 13, other: '21:00' },
      ],
      from: '07:00',
    },
  ],
  ['להזיז את הפגישה ל-10 בבוקר', true, { time: '10:00', cut: [{ time: '10:00', start: 16, end: 26 }] }],
  [
    'מ-8 ל-6 בערב',
    true,
    {
      time: '18:00',
      cut: [
        { time: '08:00', start: 0, end: 3, other: '20:00' },
        { time: '18:00', start: 4, end: 12 },
      ],
      from: '08:00',
    },
  ],
  ['ל-9 עד 11', true, null],
];

test.each(SAID)('%s', (said, isMove, read) => {
  expect(findTime(said, findDates(said, { today: TODAY }), { isMove })).toEqual(read);
});
