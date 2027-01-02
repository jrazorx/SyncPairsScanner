// The browser's picker: what the page says while it is open, and when it closes without a picture.
import type { FileChooser, Page } from '@playwright/test';
import { drawScreenshot } from '../../drawing/screenshot.ts';
import { expect, test } from './fixtures.ts';
import { pick } from './player.ts';

const WAITING = 'Waiting for your pictures';
const NOTHING = 'No picture arrived. If you chose some, try again with fewer at a time.';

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
    await pick(page, { 'one.png': drawScreenshot({ shape: 'wide', width: 640, pairs: 5 }) });
    await expect(page.getByRole('listitem')).toHaveCount(1);
    await expect(page.getByText(NOTHING)).toHaveCount(0);
    await expect(page.getByText(WAITING)).toHaveCount(0);
  });
}
