// What shows when the page opens, before anything is picked.
import { expect, test } from './fixtures.ts';

const TOO_OLD = 'The scanner cannot start in this browser. It needs iOS 15.5, Chrome 111, Firefox 114 or Samsung Internet 22, or newer.';

test('the promise and the button are there before the reader and the data have arrived', async ({ page, site }) => {
  await page.goto('/held', { waitUntil: 'commit' });

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your box, from screenshots to SyncPairsTracker');
  await expect(page.getByText('Free, no account. Your screenshots never leave this device.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Choose your screenshots' }).first()).toBeEnabled();
  await expect(page.getByText(TOO_OLD)).toHaveCount(0);
  // Safari draws nothing of a page that is still arriving, unless it holds more than 200 letters or a picture.
  const drawn = () => page.evaluate(() => performance.getEntriesByName('first-contentful-paint').length);
  await expect.poll(drawn, 'the page is drawn').toBe(1);
  expect(await page.evaluate(() => document.readyState)).toBe('loading');
  site.release();
});

test.describe('in a browser that cannot run the script', () => {
  test.use({ javaScriptEnabled: false });

  test('a message says which browsers the scanner needs', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(TOO_OLD)).toBeVisible();
    await expect(page.getByText('Free, no account. Your screenshots never leave this device.')).toBeVisible();
  });
});
