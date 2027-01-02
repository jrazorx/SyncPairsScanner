// The page opened inside another app, such as Discord, where choosing pictures may fail.
import type { Browser } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const ADVICE = 'This page is open inside another app, where choosing pictures may not work. Please open it in Chrome or Safari.';

const WEBKIT = 'AppleWebKit/605.1.15 (KHTML, like Gecko)', BLINK = 'AppleWebKit/537.36 (KHTML, like Gecko)';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X)', MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
/** How each of them names itself. */
const INSIDE = {
  'an app on Android': `Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UD1A.230803.041; wv) ${BLINK} Version/4.0 Chrome/120.0.6099.43 Mobile Safari/537.36`,
  'an app on an iPhone': `${IPHONE} ${WEBKIT} Mobile/15E148`,
  'an app on an iPad, which passes for a Mac': `${MAC} ${WEBKIT}`,
  'Instagram, which passes for Safari': `${IPHONE} ${WEBKIT} Version/17.1 Mobile/15E148 Safari/604.1 Instagram 312.0.2.17.109`,
  'TikTok, which passes for Safari': `${IPHONE} ${WEBKIT} Version/17.1 Mobile/15E148 Safari/604.1 musical_ly_32.5.0 BytedanceWebview/d8a21c6`,
};
const BROWSERS = {
  'Chrome on Android': `Mozilla/5.0 (Linux; Android 10; K) ${BLINK} Chrome/120.0.0.0 Mobile Safari/537.36`,
  'Samsung Internet': `Mozilla/5.0 (Linux; Android 10; K) ${BLINK} SamsungBrowser/22.0 Chrome/111.0.5563.116 Mobile Safari/537.36`,
  'Firefox on Android': 'Mozilla/5.0 (Android 14; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0',
  'Safari on an iPhone': `${IPHONE} ${WEBKIT} Version/17.1 Mobile/15E148 Safari/604.1`,
  'Chrome on an iPhone': `${IPHONE} ${WEBKIT} CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1`,
  'Firefox on an iPhone': `${IPHONE} ${WEBKIT} FxiOS/121.0 Mobile/15E148 Safari/605.1.15`,
  'Safari on an iPad or a Mac': `${MAC} ${WEBKIT} Version/17.1 Safari/605.1.15`,
  'Chrome on a computer': `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${BLINK} Chrome/120.0.0.0 Safari/537.36`,
};

/** Which of them see the advice. */
async function advised(browser: Browser, url: string, names: Record<string, string>, prepare = () => {}): Promise<string[]> {
  const seen: string[] = [];
  for (const [name, userAgent] of Object.entries(names)) {
    const context = await browser.newContext({ userAgent }), page = await context.newPage();
    await page.addInitScript(prepare);
    await page.goto(url);
    await expect(page.getByRole('button', { name: 'Choose your screenshots' }).first()).toBeEnabled();
    if (await page.getByText(ADVICE).isVisible()) seen.push(name);
    await context.close();
  }
  return seen;
}

test('inside another app, the page invites the player to open it in Chrome or Safari', async ({ browser, site }) => {
  expect(await advised(browser, site.url, INSIDE)).toEqual(Object.keys(INSIDE));
});

test('in a browser of its own, the page says nothing of the sort', async ({ browser, site }) => {
  expect(await advised(browser, site.url, BROWSERS)).toEqual([]);
  // Opened from the home screen, Safari names itself like an app, and the picker works.
  const fromHomeScreen = () => Object.defineProperty(navigator, 'standalone', { value: true });
  expect(await advised(browser, site.url, { 'the home screen': INSIDE['an app on an iPhone'] }, fromHomeScreen)).toEqual([]);
});
