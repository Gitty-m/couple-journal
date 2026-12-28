import { expect, test, vi } from 'vitest';
import { buttonFor } from './confirm.js';

const run = vi.fn();
const asks = (...labels) => ({ buttons: labels.map((label) => ({ label, run })) });
const said = (message, input) => buttonFor(message, input)?.label ?? null;

test('yes, in words, is the button that says yes', () => {
  const cancel = asks('כן, לבטל');
  for (const yes of ['כן', 'כן!', 'כן בטח', 'בטח', 'כן, לבטל', 'כן לבטל', 'יאללה', 'כן תודה'])
    expect(said(cancel, yes), yes).toBe('כן, לבטל');
});

test('no leaves everything, or is the button that says no', () => {
  const answer = buttonFor(asks('כן, לבטל'), 'לא תודה').run();
  expect(answer.text).toContain('נשאר כמו שהיה');
  expect(said(asks('כן, לשנות', 'לא, אירוע חדש'), 'לא')).toBe('לא, אירוע חדש');
});

test('anything else is read as usual, and so is a yes to what was no question', () => {
  for (const other of ['כן, אבל ליום שלישי', 'מה יש לנו מחר?', 'לא נלך לסרט', 'סרט מחר', ''])
    expect(said(asks('כן, לבטל'), other), other).toBeNull();
  expect(said(asks('ביטול', 'לא, ב־20:00'), 'לא')).toBeNull();
  expect(said(asks('ביטול'), 'כן')).toBeNull();
  expect(said(asks('ביטול'), 'ביטול')).toBe('ביטול');
  expect(buttonFor(undefined, 'כן')).toBeNull();
});
