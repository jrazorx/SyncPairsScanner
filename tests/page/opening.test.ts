// What shows when the page opens, before anything is picked.
import { expect, test } from './fixtures.ts';

const PROMISE = 'Free, no account. Your screenshots never leave this device.';
const TOO_OLD = 'The scanner cannot start in this browser. It needs iOS 15.5, Chrome 111, Firefox 114 or Samsung Internet 22, or newer.';

/** Safari draws nothing of a page that is still arriving, unless it holds more than 200 letters or a picture. */
const isDrawn = () => performance.getEntriesByName('first-contentful-paint').length === 1 && document.readyState === 'loading';

test('the promise is there before any script has arrived', async ({ page, site }) => {
  await page.goto('/held/page', { waitUntil: 'commit' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your box, from screenshots to SyncPairsTracker');
  await expect(page.getByText(PROMISE)).toBeVisible();
  await expect.poll(() => page.evaluate(isDrawn)).toBe(true);
  await expect(page.getByText(TOO_OLD)).toBeHidden();
  site.release();
  await expect(page.getByRole('button', { name: 'Choose your screenshots' }).first()).toBeEnabled();
  await expect(page.getByText(TOO_OLD)).toBeHidden();
});

test('the button is there before the reader and the data have arrived', async ({ page, site }) => {
  await page.goto('/held/reader', { waitUntil: 'commit' });
  await expect(page.getByRole('button', { name: 'Choose your screenshots' }).first()).toBeEnabled();
  await expect.poll(() => page.evaluate(isDrawn)).toBe(true);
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
