// The browser's picker: what the page says while it is open, and when it closes without a picture.
import type { FileChooser, Page } from '@playwright/test';
import { drawScreenshot } from '../../drawing/screenshot.ts';
import { writePng } from '../../drawing/write-png.ts';
import { expect, test } from './fixtures.ts';
import { pick } from './player.ts';

const WAITING = 'Waiting for your pictures';
const NOTHING = 'No picture arrived. If you chose some, try again with fewer at a time.';
const screenshot = drawScreenshot({ shape: 'wide', width: 640, pairs: 5 });

/** Opens the picker, and leaves it open. */
async function openPicker(page: Page): Promise<FileChooser> {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose your screenshots' }).first().click();
  return chooser;
}

test('the page waits for the pictures, then reads them', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(WAITING)).toHaveCount(0);
  const chooser = await openPicker(page);
  await expect(page.getByText(WAITING)).toBeVisible();
  await expect(page.getByText(NOTHING)).toHaveCount(0);
  await chooser.setFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await expect(page.getByText('broken.png could not be opened.')).toBeVisible();
  await expect(page.getByText(WAITING)).toHaveCount(0);
});

/** How the page learns that the picker has closed without a picture. */
const CLOSINGS: [how: string, close: (page: Page, chooser: FileChooser) => Promise<void>][] = [
  ['the browser says so', (page) => page.locator('input[type=file]').dispatchEvent('cancel')],
  ['the browser gives an empty list', (_, chooser) => chooser.setFiles([])],
  // Before iOS 16.4 and Chrome 113, no event comes. But nobody can touch the page as long as the picker is over it.
  ['the player is back on the page', (page) => page.getByRole('heading', { level: 1 }).click()],
  ['the player is back on the page, with a keyboard', (page) => page.keyboard.press('Tab')],
];

for (const [how, close] of CLOSINGS) {
  test(`when no picture arrives, the page suggests fewer at a time: ${how}`, async ({ page }) => {
    await page.goto('/');
    await close(page, await openPicker(page));
    await expect(page.getByText(NOTHING)).toBeVisible();
    await expect(page.getByText(WAITING)).toHaveCount(0);
    await expect(page.getByText(/^Reading/)).toHaveCount(0);

    // The next try starts afresh, and a picture that arrives takes the advice away.
    await pick(page, { 'one.png': screenshot });
    await expect(page.getByRole('listitem')).toHaveCount(1);
    await expect(page.getByText(NOTHING)).toHaveCount(0);
    await expect(page.getByText(WAITING)).toHaveCount(0);
  });
}

test('the advice is in sight wherever the page is scrolled, and a screen reader says it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/');
  // A screen reader says what comes into an element that was there before, and may miss one that comes with its words.
  const spoken = await page.getByRole('status').elementHandle();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose your screenshots' }).last().click();
  const lastStep = page.getByText('do the same on the Sync Grid tab');
  await lastStep.scrollIntoViewIfNeeded();
  await (await chooser).setFiles([]);
  await expect(page.getByText(NOTHING)).toBeInViewport({ ratio: 1 });
  await expect(lastStep).toBeInViewport();
  expect(await spoken!.textContent()).toBe(NOTHING);
});

test('when screenshots are there already, the advice comes with a button to add some', async ({ page }) => {
  const read = page.getByRole('listitem').filter({ hasText: '.png' }), add = page.getByRole('button', { name: 'Add screenshots' });
  await page.goto('/');
  await pick(page, { 'one.png': screenshot });
  await expect(read).toHaveCount(1);
  await pick(page, {});
  await expect(page.getByText(NOTHING)).toBeInViewport({ ratio: 1 });
  await expect(add).toHaveCount(2);

  const chooser = page.waitForEvent('filechooser');
  await add.last().click();
  await (await chooser).setFiles({ name: 'two.png', mimeType: 'image/png', buffer: writePng(screenshot.picture) });
  await expect(read).toHaveCount(2);
  await expect(page.getByText(NOTHING)).toHaveCount(0);
});
