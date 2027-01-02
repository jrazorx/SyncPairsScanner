// The end of the page: the notice, and the bar that stays under it.
import { drawScreenshot } from '../../drawing/screenshot.ts';
import { expect, test } from './fixtures.ts';
import { pick } from './player.ts';

const LAST_LINE = 'Host: GitHub, Inc., 88 Colin P Kelly Jr St, San Francisco, CA 94107.';

test('at the end of the page, the bar is still at the bottom of the screen, and hides nothing', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Choose your screenshots' }).last();
  const opening = (await button.boundingBox())!;
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);

  const end = (await button.boundingBox())!, lastLine = (await page.getByText(LAST_LINE).boundingBox())!;
  expect(Math.abs(end.y - opening.y), 'the bar has not moved').toBeLessThan(1);
  expect(lastLine.y + lastLine.height, 'the notice ends above it').toBeLessThan(end.y);
});

test('a rights holder reaches the owner with one tap, and a scan stays open', async ({ page, context, complaints }) => {
  await context.route('https://github.com/**', (route) => route.fulfill({ body: 'GitHub' }));
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await pick(page, { 'one.png': drawScreenshot({ shape: 'phone', width: 720, pairs: 200 }) });
  await expect(page.getByRole('listitem')).toHaveCount(1);

  const opened = context.waitForEvent('page');
  await page.getByRole('link', { name: 'open an issue on GitHub' }).click();
  await (await opened).waitForURL('https://github.com/jrazorx/SyncPairsScanner/issues');
  await expect(page.getByRole('listitem')).toHaveCount(1);
  expect(complaints.splice(0), 'only what the tap asked for').toEqual(['asked for https://github.com/jrazorx/SyncPairsScanner/issues']);
});

test.describe('in a browser that cannot run the script', () => {
  test.use({ javaScriptEnabled: false });

  test('the notice is there too', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(LAST_LINE)).toBeVisible();
  });
});
