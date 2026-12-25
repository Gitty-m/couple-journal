import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { day, expect, PASSWORD, test } from './fixtures.js';

const photo = (name) => fileURLToPath(new URL(`fixtures/photos/${name}.jpg`, import.meta.url));
const heading = (page, name) => page.getByRole('heading', { level: 1, name });
const bookmark = (page) => page.getByRole('button', { name: 'סימנייה: סוף שבוע בגליל' });

/** A computer's Chrome, beside the iPhone-like Safari that the test itself runs in. */
async function openComputer(playwright, baseURL, address) {
  const browser = await playwright.chromium.launch();
  const open = async () => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 1440, height: 900 },
      locale: 'he-IL',
      timezoneId: 'Asia/Jerusalem',
      extraHTTPHeaders: { 'x-forwarded-for': address },
    });
    return context.newPage();
  };
  return { open, close: () => browser.close() };
}

// One story from the invitation to the bookmark, each step on what the one before it left. The parts are tested on
// their own in their files, in every browser; here it's that they work together, between two people and two engines.
test('two people, a phone and a computer, and someone who stays outside', async ({
  page: phone,
  user: noa,
  newUser,
  signIn,
  client,
  playwright,
  baseURL,
  address,
}, { project }) => {
  test.skip(project.name !== 'webkit-phone', 'one phone and one computer are enough');
  test.setTimeout(180_000);
  const computers = await openComputer(playwright, baseURL, address);
  const computer = await computers.open();
  const outside = await computers.open();
  let spaceId, id;

  await test.step('Noa invites on the phone; Yoav opens the link on a computer, signs up and joins', async () => {
    await phone.goto('/couple');
    await phone.getByRole('button', { name: 'יצירת קוד הזמנה' }).click();
    const code = (await phone.locator('.invite-code').textContent()).trim();

    await computer.goto(`/couple?code=${code}`);
    await computer.getByLabel('אימייל').fill(`e2e-${randomUUID()}@example.com`);
    await computer.getByLabel('סיסמה').fill(PASSWORD);
    await computer.getByRole('button', { name: 'הרשמה' }).click();
    await computer.getByRole('link', { name: 'אדלג בינתיים' }).click();
    await computer.getByRole('button', { name: 'הצטרפות' }).click();
    await expect(heading(computer, 'המרחב שלנו')).toBeVisible();
    await expect(phone.locator('.couple-names')).toBeVisible(); // Her page notices by itself
    const spaces = await client.ok(noa.cookie, 'GET', '/spaces');
    spaceId = spaces.find((space) => space.type === 'couple').id;
  });

  await test.step('the connection drops in the middle of an upload, and the photos still get there, once each', async () => {
    await phone.goto('/memories');
    await phone.getByRole('button', { name: 'חוויה', exact: true }).first().click();
    const form = phone.getByRole('dialog', { name: 'חוויה חדשה' });
    await form.getByLabel('מה עשיתם?').fill('סוף שבוע בגליל');
    const first = phone.waitForResponse((res) => res.request().method() === 'POST' && res.url().endsWith('/photos'));
    // The first gets there. The others wait on the way until there's no connection.
    let sent = 0;
    await phone.route('**/photos', async (route) => {
      if ((sent += 1) === 1) return route.continue();
      await first;
      return route.abort('internetdisconnected');
    });
    await form
      .locator('input[type=file][accept="image/*"]')
      .setInputFiles(['galilee-1', 'galilee-2', 'galilee-3'].map(photo));
    await first;
    await phone.context().setOffline(true);
    await expect(form.getByText(/2 תמונות לא עלו/)).toBeVisible();
    await expect(form.getByText(/כשהחיבור יחזור ננסה שוב לבד/)).toBeVisible();

    await phone.unroute('**/photos');
    await phone.context().setOffline(false);
    await expect(form.getByText(/לא עלו|לא עלתה/)).toBeHidden();
    await form.getByRole('button', { name: 'שמירה', exact: true }).click();
    await expect(form).toBeHidden();
    const [memory, ...others] = await client.ok(noa.cookie, 'GET', `/spaces/${spaceId}/memories`);
    expect(others).toEqual([]);
    expect(memory.photos).toHaveLength(3);
    id = memory.id;
  });

  await test.step('Yoav sees it with its photos, and someone else sees nothing of it', async () => {
    await computer.goto('/memories');
    await computer.getByRole('link', { name: 'סוף שבוע בגליל' }).click();
    await expect(heading(computer, 'סוף שבוע בגליל')).toBeVisible();
    await expect(computer.locator('.carousel-count')).toHaveText('1/3');
    const picture = computer.getByRole('group', { name: 'תמונות החוויה' }).locator('img').first();
    await expect.poll(() => picture.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);

    const dana = await newUser('דנה');
    await signIn(outside.context(), dana);
    for (const address of [`/memories/${id}`, `/m/${id}`]) {
      await outside.goto(address);
      await expect(heading(outside, 'החוויה לא נמצאה')).toBeVisible();
      await expect(outside.getByText('סוף שבוע בגליל')).toHaveCount(0);
    }
    const { photos } = await client.ok(noa.cookie, 'GET', `/spaces/${spaceId}/memories/${id}`);
    for (const path of [`/spaces/${spaceId}/photos/${photos[0].id}/file`, `/social/photos/${photos[0].id}/file`])
      expect((await outside.request.get(`/api${path}`)).status()).toBe(404);
  });

  await test.step('both edit it at once: the second is told, and chooses', async () => {
    await phone.goto(`/memories/${id}`);
    const forms = {};
    for (const page of [phone, computer]) {
      await page.getByRole('button', { name: 'עריכה' }).click();
      forms[page === phone ? 'noa' : 'yoav'] = page.getByRole('dialog', { name: 'עריכת חוויה' });
    }
    const save = (form) => form.getByRole('button', { name: 'שמירה', exact: true }).click();
    await forms.noa.getByLabel('כמה מילים לזכור').fill('ירד גשם כל הדרך');
    await forms.yoav.getByLabel('כמה מילים לזכור').fill('אכלנו לאפות');
    await save(forms.yoav);
    await expect(forms.yoav).toBeHidden();

    await save(forms.noa);
    const notice = forms.noa.getByRole('alert').filter({ hasText: 'מישהו שינה את זה' });
    await expect(notice).toContainText('אכלנו לאפות');
    await expect(forms.noa.getByLabel('כמה מילים לזכור')).toHaveValue('ירד גשם כל הדרך');
    await forms.noa.getByLabel('כמה מילים לזכור').fill('ירד גשם כל הדרך, ואכלנו לאפות');
    await save(forms.noa);
    await expect(forms.noa).toBeHidden();
    await computer.reload();
    await expect(computer.getByText('ירד גשם כל הדרך, ואכלנו לאפות')).toBeVisible();
  });

  await test.step('Noa saves it for herself, and Yoav sees no sign of it', async () => {
    const saved = phone.waitForResponse((res) => res.url().includes('/activity/saved/') && res.ok());
    await bookmark(phone).click();
    await saved;
    await phone.goto('/activity?list=saved');
    await expect(phone.getByRole('link', { name: 'סוף שבוע בגליל' })).toBeVisible();

    await computer.reload();
    await expect(bookmark(computer)).toHaveAttribute('aria-pressed', 'false');
    await computer.goto('/activity?list=saved');
    await expect(computer.getByText('הסימנייה שעל כל חוויה שומרת אותה לכאן.')).toBeVisible();
    await computer.goto('/notifications');
    await expect(heading(computer, 'התראות')).toBeVisible();
    await expect(computer.getByText('סוף שבוע בגליל')).toHaveCount(0);
  });

  await test.step('going back returns to the same place in the list', async () => {
    for (let i = 1; i <= 12; i++)
      await client.createMemory(noa, spaceId, { title: `טיול מספר ${i}.`, date: day(-i * 10), text: 'הלכנו לאט.' });
    await phone.goto('/memories');
    const far = phone.getByRole('link', { name: 'טיול מספר 9.' });
    await far.scrollIntoViewIfNeeded();
    const before = await phone.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(300);
    await far.click();
    await expect(heading(phone, 'טיול מספר 9.')).toBeVisible();
    await phone.goBack();
    await expect(far).toBeInViewport();
    await expect.poll(() => phone.evaluate((y) => Math.abs(window.scrollY - y), before)).toBeLessThan(5);
  });

  await test.step('a link to a memory leads to it after signing in, and a broken one says so', async () => {
    await phone.context().clearCookies();
    await phone.goto(`/memories/${id}`);
    // This phone never signed in by itself (the test gave it a session), so it's offered to sign up first
    await phone.getByRole('link', { name: 'התחברות' }).click();
    await expect(phone.getByRole('button', { name: 'כניסה' })).toBeVisible();
    await expect(phone.getByText('סוף שבוע בגליל')).toHaveCount(0);
    await phone.getByLabel('אימייל').fill(noa.email);
    await phone.getByLabel('סיסמה').fill(PASSWORD);
    await phone.getByRole('button', { name: 'כניסה' }).click();
    await expect(heading(phone, 'סוף שבוע בגליל')).toBeVisible();

    await phone.goto(`/memories/${randomUUID()}`);
    await expect(heading(phone, 'החוויה לא נמצאה')).toBeVisible();
    await phone.getByRole('link', { name: 'לכל החוויות' }).click();
    await expect(heading(phone, 'החוויות שלנו')).toBeVisible();
    await phone.goto('/no-such-page');
    await expect(heading(phone, 'הדף לא נמצא')).toBeVisible();
  });

  await computers.close();
});
