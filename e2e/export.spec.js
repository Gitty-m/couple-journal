import fs from 'node:fs/promises';
import yauzl from 'yauzl';
import { expect, test } from './fixtures.js';

test('a copy of the journals downloads from the settings, and its page opens by itself with the photos', async ({
  page,
  couple,
  client,
  openAs,
}, testInfo) => {
  await client.createMemoryWithPhoto(couple.yoav, couple.spaceId, { title: 'טיול בצפון' });
  await page.goto('/settings');
  await page.getByRole('link', { name: /עותק וגיבוי/ }).click();
  const card = page.locator('#export');
  await expect(card).toContainText('חוויה אחת, תמונה אחת');
  const downloading = page.waitForEvent('download');
  await card.getByRole('link', { name: 'הורדת עותק' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^couple-journal-.*\.zip$/);
  await expect(card.getByRole('link', { name: 'ההורדה מתחילה...' })).toBeVisible();

  // Opened from the disk, as people do
  const dir = testInfo.outputPath('copy');
  const zip = await yauzl.openPromise(await download.path(), { lazyEntries: true });
  for await (const entry of zip.eachEntry()) {
    const file = `${dir}/${entry.fileName}`;
    await fs.mkdir(file.slice(0, file.lastIndexOf('/')), { recursive: true });
    await fs.writeFile(file, await zip.openReadStreamPromise(entry));
  }
  const reader = await openAs();
  await reader.goto(`file:///${dir.replaceAll('\\', '/')}/index.html`);
  await expect(reader.getByRole('heading', { name: 'טיול בצפון' })).toBeVisible();
  const photo = reader.locator('.photos img');
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(() => photo.evaluate((img) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
});

test('before disconnecting it says what stays, what closes and what comes back, and the way out keeps it all', async ({
  page,
  couple,
}) => {
  expect(couple.spaceId).toBeTruthy();
  await page.goto('/settings/leaving');
  await page.getByRole('button', { name: 'ניתוק היומן הזוגי' }).click();
  const question = page.getByRole('alertdialog');
  for (const said of [
    'נשאר לכל אחד מכם',
    'לא ייפתח יותר באפליקציה',
    'במשך 30 יום שניכם יכולים להוריד עותק',
    'לא נמחק כלום',
  ])
    await expect(question).toContainText(said);
  await question.getByRole('button', { name: 'ביטול' }).click();
  await expect(page.getByRole('button', { name: 'ניתוק היומן הזוגי' })).toBeVisible();
});
