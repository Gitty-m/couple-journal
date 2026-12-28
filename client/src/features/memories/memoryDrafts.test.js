import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ownStore } from '../../utils/ownStore.js';
import { memoryDrafts } from './memoryDrafts.js';

/** What a browser gives each tab: storage shared by all of them, and one of its own. */
function storage() {
  const values = new Map();
  return new Proxy(
    {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => void values.set(key, String(value)),
      removeItem: (key) => void values.delete(key),
    },
    { ownKeys: () => [...values.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) },
  );
}
const openTab = () => vi.stubGlobal('sessionStorage', storage());

const draft = (key, more = {}) => ({ key, spaceId: 'ours', form: { title: key }, ...more });
const start = (memory = {}, spaceId = 'ours', userId = 'noa') => memoryDrafts.startOf(userId, spaceId, memory);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-14T20:00:00Z') });
  vi.stubGlobal('localStorage', storage());
  openTab();
  return () => vi.useRealTimers();
});

describe('where a form starts', () => {
  test('this tab goes on with its own draft; another tab only offers it', () => {
    expect(memoryDrafts.save('noa', draft('a'))).toBe(true);
    expect(start()).toMatchObject({ key: 'a', draft: { form: { title: 'a' } }, offered: null });
    openTab();
    const other = start();
    expect(other).toMatchObject({ draft: null, offered: { key: 'a' } });
    expect(other.key).not.toBe('a'); // So writing there never runs over it
  });

  test('one that comes filled in starts with that, and offers the draft', () => {
    memoryDrafts.save('noa', draft('a'));
    expect(start({ title: 'מהצ׳אט' })).toMatchObject({ draft: null, offered: { key: 'a' } });
    memoryDrafts.save('noa', draft('b', { eventId: 'event' }));
    expect(start({ title: 'סרט', eventId: 'event' }).draft.key).toBe('b');
  });

  test('a memory that is edited goes on with its own draft, and a new one never with it', () => {
    memoryDrafts.save('noa', draft('memory-1', { base: { id: 'memory-1', revision: 1 } }));
    expect(start({ id: 'memory-1' }).draft.key).toBe('memory-1');
    expect(start({ id: 'memory-2' })).toEqual({ key: 'memory-2', draft: null, offered: null });
    expect(start()).toMatchObject({ draft: null, offered: null });
  });

  test('never in another journal, and never for someone else', () => {
    memoryDrafts.save('noa', draft('a'));
    expect(start({}, 'mine')).toMatchObject({ draft: null, offered: null });
    expect(start({}, 'ours', 'yoav')).toMatchObject({ draft: null, offered: null });
  });

  test('a new one of a couple journal that was disconnected is offered in my own, and an edit of theirs is not', () => {
    memoryDrafts.save('noa', draft('a'));
    memoryDrafts.save('noa', draft('memory-1', { base: { id: 'memory-1', revision: 1 } }));
    const isGone = (spaceId) => spaceId === 'ours';
    expect(memoryDrafts.list('noa', 'mine', isGone).map(({ key }) => key)).toEqual(['a']);
    expect(memoryDrafts.startOf('noa', 'mine', {}, isGone).draft.key).toBe('a');
  });

  test('signing out erases the drafts of whoever signed out', () => {
    memoryDrafts.save('noa', draft('a'));
    memoryDrafts.save('yoav', draft('b'));
    ownStore.clear('noa');
    expect(memoryDrafts.list('noa', 'ours')).toEqual([]);
    expect(memoryDrafts.list('yoav', 'ours')).toHaveLength(1);
  });

  test('a draft no one came back to for a month is erased', () => {
    memoryDrafts.save('noa', draft('a'));
    vi.setSystemTime(new Date('2027-01-20T20:00:00Z'));
    expect(memoryDrafts.list('noa', 'ours')).toEqual([]);
    expect(Object.keys(localStorage)).toEqual([]);
  });
});

test('a browser that refuses to store says so, and nothing breaks', () => {
  vi.stubGlobal('localStorage', undefined);
  vi.stubGlobal('sessionStorage', undefined);
  expect(memoryDrafts.save('noa', draft('a'))).toBe(false);
  expect(start()).toMatchObject({ draft: null, offered: null });
});
