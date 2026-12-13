import AxeBuilder from '@axe-core/playwright';
import { day, expect, test } from './fixtures.js';

const STANDARD = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Problems we already know, by axe rule: the findings (N…) in docs/product-transformation/COMPATIBILITY_QUALITY.md § 5.
 * Anything else fails. Only remove from this list: each rule goes once the task that fixes it is done.
 */
const KNOWN = {
  'color-contrast': 'N2, N3, N4',
  'label-content-name-mismatch': 'N5',
  'target-size': 'N7',
};

const SCREENS = [
  ['home', '/'],
  ['memories', '/memories'],
  ['events', '/events'],
  ['feed', '/feed'],
  ['settings', '/settings'],
];
const MEMORY = 'a memory'; // Its address is known only once it's made

/** `known`: the rules that may still fail. */
async function expectNoNewProblems(page, known = KNOWN) {
  // Let entrance animations end: half-transparent text has no real contrast to measure.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished),
    ),
  );
  const { violations } = await new AxeBuilder({ page }).withTags(STANDARD).analyze();
  const fresh = violations
    .filter(({ id }) => !(id in known))
    .map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(' | ')}`);
  expect(fresh).toEqual([]);
}

test('accessibility: login', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByLabel('אימייל')).toBeVisible();
  await expectNoNewProblems(page);
});

for (const [name, path] of [...SCREENS, [MEMORY]]) {
  test(`accessibility: ${name}`, async ({ page, couple, client }) => {
    const memory = await client.createMemoryWithPhoto(couple.noa, couple.spaceId, {
      title: 'טיול בצפון',
      latitude: 32.8,
      longitude: 35.5,
    });
    await client.ok(couple.noa.cookie, 'POST', `/spaces/${couple.spaceId}/events`, {
      title: 'דייט',
      type: 'date',
      date: day(),
      yearly: false,
    });
    await page.goto(name === MEMORY ? `/memories/${memory.id}` : path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expectNoNewProblems(page);
  });
}

test('accessibility: a form in a dialog, and a question above it', async ({ page, user }) => {
  expect(user.spaceId).toBeTruthy();
  await page.goto('/memories');
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await dialog.getByLabel('מה עשיתם?').fill('שקיעה');
  await expectNoNewProblems(page, {});
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expectNoNewProblems(page, {});
});
