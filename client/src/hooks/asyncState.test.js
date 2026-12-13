import { describe, expect, test } from 'vitest';
import { ApiError } from '../api/http.js';
import { changed, failed, started, stateFor, succeeded } from './asyncState.js';

const OURS = ['couple-space'];
const MINE = ['personal-space'];
const noConnection = new ApiError('אין חיבור', 0);
const loaded = succeeded(started(null, OURS), OURS, ['פיקניק']);

describe('a reload of the same thing', () => {
  test('keeps what is shown while it loads, then replaces it', () => {
    expect(started(loaded, OURS)).toMatchObject({ data: ['פיקניק'], loading: true });
    expect(succeeded(started(loaded, OURS), OURS, ['טיול'])).toMatchObject({
      data: ['טיול'],
      loading: false,
      stale: false,
    });
  });

  test.each([0, 500, 503, 429])('that fails with %i keeps it, marked stale, with no error', (status) => {
    const after = failed(started(loaded, OURS), OURS, new ApiError('תקלה', status));
    expect(after).toMatchObject({ data: ['פיקניק'], error: null, stale: true, loading: false });
    expect(succeeded(after, OURS, [])).toMatchObject({ data: [], stale: false });
  });

  test.each([401, 403, 404])('that is refused with %i takes it off the screen', (status) => {
    const refused = new ApiError('לא נמצא', status);
    expect(failed(started(loaded, OURS), OURS, refused)).toMatchObject({ data: null, error: refused });
  });

  test('can add to what is shown instead of replacing it', () => {
    const merge = (shown, fresh) => [...fresh, ...shown];
    expect(succeeded(loaded, OURS, ['טיול'], merge).data).toEqual(['טיול', 'פיקניק']);
    expect(succeeded(null, OURS, ['טיול'], merge).data).toEqual(['טיול']);
  });
});

test('a first load that fails has nothing to show but the error', () => {
  expect(failed(started(null, OURS), OURS, noConnection)).toMatchObject({
    data: null,
    error: noConnection,
    loading: false,
  });
});

describe('another journal', () => {
  test("never shows the first one's data: not at once, not while loading, not when that fails", () => {
    expect(stateFor(loaded, MINE)).toMatchObject({ data: null, loading: true });
    expect(started(loaded, MINE).data).toBeNull();
    expect(failed(loaded, MINE, noConnection)).toMatchObject({ data: null, error: noConnection });
    const merge = () => expect.unreachable('merged two journals');
    expect(succeeded(loaded, MINE, ['שלי'], merge).data).toEqual(['שלי']);
  });

  test('drops a change that was meant for the first one', () => {
    const add = (list) => [...list, 'עוד'];
    expect(changed(loaded, OURS, add).data).toEqual(['פיקניק', 'עוד']);
    expect(changed(succeeded(loaded, MINE, ['שלי']), OURS, add).data).toEqual(['שלי']);
  });
});
