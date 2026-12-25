import { describe, expect, test } from 'vitest';
import { mergeEdits, mergeAttached } from './mergeEdits.js';

const title = { label: 'הכותרת', keys: ['title'] };
const text = { label: 'הטקסט', keys: ['text'] };
const when = { label: 'התאריך', keys: ['date', 'yearly'] };
const fields = [title, text, when];
const base = { title: 'פיקניק', text: '', date: '2025-05-01', yearly: false };

describe('mergeEdits', () => {
  const merge = (mine, theirs) =>
    mergeEdits({ base, mine: { ...base, ...mine }, theirs: { ...base, ...theirs }, fields });

  test('what only one side changed is kept, from either side', () => {
    expect(merge({ text: 'שלי' }, { title: 'שלהם' })).toEqual({
      merged: { ...base, text: 'שלי', title: 'שלהם' },
      taken: [title],
      clashing: [],
    });
  });

  test('what both changed stays as we wrote it, and is said', () => {
    expect(merge({ title: 'שלי' }, { title: 'שלהם' })).toEqual({
      merged: { ...base, title: 'שלי' },
      taken: [],
      clashing: [title],
    });
  });

  test('both wrote the same: nothing to say', () => {
    expect(merge({ title: 'אותו דבר' }, { title: 'אותו דבר' })).toMatchObject({ taken: [], clashing: [] });
  });

  test('values that belong together are never mixed from both', () => {
    const { merged, clashing } = merge({ date: '2025-06-01' }, { yearly: true });
    expect(clashing).toEqual([when]);
    expect(merged).toMatchObject({ date: '2025-06-01', yearly: false });
  });
});

describe('mergeAttached', () => {
  const photos = (...ids) => ids.map((id) => ({ id }));
  const merge = (mine, theirs, touched = true) =>
    mergeAttached({ base: photos('a', 'b', 'c'), mine: photos(...mine), theirs: photos(...theirs), touched }).map(
      (photo) => photo.id,
    );

  test('added on either side: in. Removed on either side: out', () => {
    expect(merge(['b', 'a', 'mine'], ['a', 'c', 'theirs'])).toEqual(['a', 'mine', 'theirs']);
  });

  test('a photo still on its way up stays, though it has no id yet', () => {
    const mine = [...photos('a', 'b', 'c'), { key: 'new-1', status: 'uploading' }];
    const merged = mergeAttached({ base: photos('a', 'b', 'c'), mine, theirs: photos('a'), touched: true });
    expect(merged).toEqual([{ id: 'a' }, { key: 'new-1', status: 'uploading' }]);
  });

  test('photos we did not touch are simply theirs, in their order', () => {
    expect(merge(['a', 'b', 'c'], ['c', 'a'], false)).toEqual(['c', 'a']);
  });
});
