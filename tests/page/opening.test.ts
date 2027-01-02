// What shows when the page opens, before anything is picked.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const PROMISE = 'Free, no account. Your screenshots never leave this device.';
const TOO_OLD = 'The scanner cannot start in this browser. It needs iOS 15.5, Chrome 111, Firefox 114 or Samsung Internet 22, or newer.';

/**
 * Opens the page over a slow network, and checks that it shows although its end has not arrived. Safari only does so when
 * the page already holds more than 200 letters or a drawing. An <img> opens a little after the rest, now and then too late
 * to count, even when the file holds it. Here none ever opens: what shows first must do without.
 */
async function openSlowly(page: Page, path: string): Promise<void> {
  await page.addInitScript(() => new MutationObserver(() => {
    for (const image of document.images) image.removeAttribute('src');
  }).observe(document, { childList: true, subtree: true }));
  await page.goto(path, { waitUntil: 'commit' });
  const isDrawn = () => performance.getEntriesByName('first-contentful-paint').length === 1 && document.readyState === 'loading';
  await expect.poll(() => page.evaluate(isDrawn), 'it shows before its end has arrived').toBe(true);
}

test('the promise is there before any script has arrived', async ({ page, site }) => {
  await openSlowly(page, '/held/page');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your box, from screenshots to SyncPairsTracker');
  await expect(page.getByText(PROMISE)).toBeVisible();
  await expect(page.getByText(TOO_OLD)).toBeHidden();
  site.release();
  await expect(page.getByRole('button', { name: 'Choose your screenshots' }).first()).toBeEnabled();
  await expect(page.getByText(TOO_OLD)).toBeHidden();
});

test('the button is there before the reader and the data have arrived', async ({ page, site }) => {
  await openSlowly(page, '/held/reader');
  await expect(page.getByRole('button', { name: 'Choose your screenshots' }).first()).toBeEnabled();
  await expect(page.getByText(TOO_OLD)).toBeHidden();
  site.release();
});

test.describe('in a browser that cannot run the script', () => {
  test.use({ javaScriptEnabled: false });

  test('a message says which browsers the scanner needs', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(PROMISE)).toBeVisible();
    await expect(page.getByText(TOO_OLD)).toBeVisible();
  });
});
