import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

const join = (user, code) => client.api(user.cookie, 'POST', '/couple/join', { code });

/** Refused, saying only what happened to the invitation: never whose it was. */
const refused = (status, code) => ({ status, data: { error: { message: expect.any(String), details: { code } } } });

describe('inviting and joining', () => {
  test('the code is 8 clear characters and works in lower case, once', async () => {
    const [a, b, c] = [await client.register('a1'), await client.register('b1'), await client.register('c1')];
    const invite = await client.ok(a.cookie, 'POST', '/couple/invite');
    expect(invite.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);

    const joined = await join(b, invite.code.toLowerCase());
    expect(joined.status).toBe(201);
    expect(joined.data.type).toBe('couple');
    expect(joined.data.members.map((m) => m.id).sort()).toEqual([a.id, b.id].sort());

    expect(await join(c, invite.code)).toMatchObject(refused(410, 'invite_used'));
  });

  test('your own code, an unknown code and an expired one are refused', async () => {
    const [a, b] = [await client.register('a2'), await client.register('b2')];
    const { code } = await client.ok(a.cookie, 'POST', '/couple/invite');
    expect((await join(a, code)).status).toBe(400);
    expect(await join(b, 'ZZZZZZZZ')).toMatchObject(refused(404, 'invite_unknown'));

    await app.models.CoupleInvite.update({ expiresAt: new Date(Date.now() - 1000) }, { where: { code } });
    const answer = await join(b, code);
    expect(answer).toMatchObject(refused(410, 'invite_expired'));
    expect(answer.data.error.details).toEqual({ code: 'invite_expired' });
    expect(await client.spaces(b)).toHaveLength(1);
    expect(await client.ok(a.cookie, 'GET', '/couple/invite')).toEqual({ invite: null });
  });

  test('a code that was cancelled, or replaced by a newer one, gives nothing; the newer one does', async () => {
    const [a, b] = [await client.register('a7'), await client.register('b7')];
    const first = await client.ok(a.cookie, 'POST', '/couple/invite');
    expect(await client.ok(a.cookie, 'GET', '/couple/invite')).toEqual({ invite: first });
    expect(await client.ok(b.cookie, 'GET', '/couple/invite')).toEqual({ invite: null });

    expect((await client.api(a.cookie, 'DELETE', '/couple/invite')).status).toBe(204);
    expect(await client.ok(a.cookie, 'GET', '/couple/invite')).toEqual({ invite: null });
    expect(await join(b, first.code)).toMatchObject(refused(410, 'invite_cancelled'));

    const second = await client.ok(a.cookie, 'POST', '/couple/invite');
    const third = await client.ok(a.cookie, 'POST', '/couple/invite');
    expect(await join(b, second.code)).toMatchObject(refused(410, 'invite_cancelled'));
    expect((await join(b, third.code)).status).toBe(201);
  });

  test('two who use one code at the same moment: only one is let in', async () => {
    const [a, b, c] = [await client.register('a8'), await client.register('b8'), await client.register('c8')];
    const { code } = await client.ok(a.cookie, 'POST', '/couple/invite');
    const answers = await Promise.all([join(b, code), join(c, code)]);
    expect(answers.map((r) => r.status).sort()).toEqual([201, 410]);
    expect((await client.spaces(a)).filter((s) => s.type === 'couple')).toHaveLength(1);
  });

  test('a paired user can neither invite nor join a third person', async () => {
    const [a, b, c] = [await client.register('a3'), await client.register('b3'), await client.register('c3')];
    await client.pair(a, b);
    const { code } = await client.ok(c.cookie, 'POST', '/couple/invite');
    expect((await client.api(a.cookie, 'POST', '/couple/invite')).status).toBe(409);
    expect((await join(b, code)).status).toBe(409);
  });
});
