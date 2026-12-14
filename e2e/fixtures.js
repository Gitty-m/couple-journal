import { randomInt, randomUUID } from 'node:crypto';
import { test as base, expect } from '@playwright/test';
import { createClient, PASSWORD } from '../server/test/helpers/client.js';

export { expect, PASSWORD };

/** A context option that gives each test an address of its own, so together they don't reach the sign-up limit. */
const newAddress = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

/**
 * - `client`: the API client of the server tests, for whatever a test needs to find ready.
 * - `newUser(name)`: an account with that name; `signIn(context, user)` opens its session in a browser context.
 * - `user`: `page` is signed in as a person on their own. `couple`: { noa, yoav, spaceId }, paired, and `page` is Noa's.
 * - `openAs(user)`: another person's own browser; with no user, a visitor who isn't signed in.
 */
export const test = base.extend({
  // eslint-disable-next-line no-empty-pattern
  address: async ({}, use) => use(newAddress()),
  extraHTTPHeaders: async ({ address }, use) => use({ 'x-forwarded-for': address }),

  client: async ({ baseURL, address }, use) =>
    use(createClient(`${baseURL}/api`, { headers: { 'x-forwarded-for': address } })),

  newUser: async ({ client }, use) =>
    use((name, profile = {}) => client.register(`e2e-${randomUUID()}`, { name, ...profile })),

  signIn: async ({ baseURL }, use) =>
    use(async (context, user) => {
      const [name, value] = user.cookie.split('=');
      await context.addCookies([{ name, value, url: baseURL, httpOnly: true, sameSite: 'Lax' }]);
    }),

  user: async ({ newUser, signIn, context }, use) => {
    const user = await newUser('נועה');
    await signIn(context, user);
    await use(user);
  },

  couple: async ({ newUser, signIn, client, context }, use) => {
    const noa = await newUser('נועה', { relationshipStart: '2019-06-14' });
    const yoav = await newUser('יואב');
    const { id: spaceId } = await client.pair(noa, yoav);
    await signIn(context, noa);
    await use({ noa, yoav, spaceId });
  },

  openAs: async (
    {
      browser,
      contextOptions,
      signIn,
      baseURL,
      address,
      viewport,
      userAgent,
      locale,
      timezoneId,
      isMobile,
      hasTouch,
      deviceScaleFactor,
    },
    use,
  ) => {
    const contexts = [];
    await use(async (user) => {
      const context = await browser.newContext({
        ...contextOptions,
        baseURL,
        viewport,
        userAgent,
        locale,
        timezoneId,
        hasTouch,
        deviceScaleFactor,
        ...(isMobile && { isMobile }), // Firefox refuses the option itself
        extraHTTPHeaders: { 'x-forwarded-for': address },
      });
      contexts.push(context);
      if (user) await signIn(context, user);
      return context.newPage();
    });
    await Promise.all(contexts.map((context) => context.close()));
  },

  /** Phones have a bottom bar where computers have a sidebar. */
  onPhone: async ({ isMobile }, use) => use(Boolean(isMobile)),
});

/** Today, `days` later, as YYYY-MM-DD in the tests' own time zone. Counted in days and not in hours: the clock moves twice a year. */
export function day(days = 0) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(Date.now());
  return new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10);
}
