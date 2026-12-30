import { afterEach, describe, expect, it, vi } from 'vitest';

/** Each import after a reset is one more tab: its own channel, as in a browser. */
async function openTab() {
  vi.resetModules();
  return import('./sessionAcrossTabs.js');
}

/** BroadcastChannel delivers on a later turn. */
const delivered = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('sessionAcrossTabs', () => {
  const stops = [];
  afterEach(() => stops.splice(0).forEach((stop) => stop()));

  it('tells the other tabs who signed in, and that someone signed out', async () => {
    const here = await openTab();
    const there = await openTab();
    const heard = [];
    stops.push(there.onSessionElsewhere((id) => heard.push(id)));

    here.announceSession('user-b');
    here.announceSession(null);
    await delivered();
    expect(heard).toEqual(['user-b', null]);
  });

  it('a tab does not hear its own announcement', async () => {
    const here = await openTab();
    const heard = [];
    stops.push(here.onSessionElsewhere((id) => heard.push(id)));

    here.announceSession(null);
    await delivered();
    expect(heard).toEqual([]);
  });

  it('reaches every other tab, and stops when asked', async () => {
    const here = await openTab();
    const second = await openTab();
    const third = await openTab();
    const [two, three] = [[], []];
    const stopTwo = second.onSessionElsewhere((id) => two.push(id));
    stops.push(third.onSessionElsewhere((id) => three.push(id)));

    here.announceSession(null);
    await delivered();
    stopTwo();
    here.announceSession('user-a');
    await delivered();
    expect(two).toEqual([null]);
    expect(three).toEqual([null, 'user-a']);
  });

  it('says when the account was deleted, and not only signed out', async () => {
    const here = await openTab();
    const there = await openTab();
    const heard = [];
    stops.push(there.onSessionElsewhere((id, { deleted }) => heard.push([id, deleted])));
    here.announceSession(null, { deleted: true });
    here.announceSession(null);
    await delivered();
    expect(heard).toEqual([
      [null, true],
      [null, false],
    ]);
  });

  it('ignores a message that is not an id', async () => {
    const there = await openTab();
    const heard = [];
    stops.push(there.onSessionElsewhere((id) => heard.push(id)));
    const stranger = new BroadcastChannel('zugi:session');
    stranger.postMessage({ userId: 42 });
    stranger.postMessage('hello');
    await delivered();
    stranger.close();
    expect(heard).toEqual([]);
  });
});
