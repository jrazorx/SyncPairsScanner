// The player goes on using the page while it reads. These tests take times, so they run apart, one after the other (see
// scripts/test-page.ts). Whatever else the computer does can only make a time longer: the best of many tries counts. A try
// stops as soon as its time is too long, so a real fault, which spoils them all, is told quickly.
import { writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { drawScreenshot } from '../../drawing/screenshot.ts';
import { writePng } from '../../drawing/write-png.ts';
import { expect, test } from './fixtures.ts';
import { canvasInWorkers } from './player.ts';

const LIMIT = 100;
const TRIES = 15;

/** The largest screenshots there are, those of a 13-inch iPad. */
const LARGEST = { shape: 'tablet', width: 2064 } as const;
/** Those of the iPhones that stop at iOS 15, for which the page opens them itself. */
const OLD_IPHONE = { shape: 'wide', width: 750 } as const;

/** Weighs as much as a real one. A browser would open flat colours much faster. */
function heavyScreenshot(size: typeof LARGEST | typeof OLD_IPHONE): Buffer {
  const { picture } = drawScreenshot({ ...size, pairs: 60 });
  for (let i = 0, grain = 1; i < picture.data.length; i++) {
    grain = (Math.imul(grain, 1103515245) + 12345) >>> 0;
    picture.data[i] += (grain >>> 16) & 1;
  }
  return writePng(picture);
}

/** Starts a clock on the page, which asks for a turn every few milliseconds. Gives the longest time it waited for one. */
async function startClock(page: Page): Promise<() => Promise<number>> {
  const clock = await page.evaluateHandle(() => {
    const clock = { longest: 0 };
    let last = performance.now();
    const turn = () => {
      const now = performance.now();
      clock.longest = Math.max(clock.longest, now - last);
      last = now;
      setTimeout(turn);
    };
    turn();
    return clock;
  });
  return () => clock.evaluate(({ longest }) => Math.round(longest));
}

/**
 * Types and scrolls while the page reads 46 screenshots, or until it was blocked for too long. Gives the longest time that it
 * was blocked, in milliseconds.
 */
async function readMany(page: Page, screenshot: string): Promise<number> {
  // The page has no field of its own yet.
  await page.evaluate(() => document.body.prepend(document.createElement('textarea')));
  const field = page.getByRole('textbox'), read = page.getByRole('listitem').filter({ hasText: '.png' });
  const longest = await startClock(page), chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose your screenshots' }).first().click();
  await (await chooser).setFiles(Array<string>(46).fill(screenshot));

  await field.pressSequentially('Cynthia');
  await expect(field).toHaveValue('Cynthia');
  await expect(read.nth(2)).toBeAttached();
  await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await expect(page.getByText(/^Reading \d+ of 46$/)).toBeVisible();

  const ended = async () => await longest() >= LIMIT || await read.count() === 46;
  await expect.poll(ended, { intervals: [200], timeout: 60_000 }).toBe(true);
  return longest();
}

for (const path of ['/', '/no-canvas']) {
  test(`the player types and scrolls while 46 screenshots are read, never blocked for 0.1 s, at ${path}`, { tag: '@perf' }, async ({ page, browserName }, testInfo) => {
    test.skip(path === '/no-canvas' && browserName !== 'webkit', 'of the browsers that the page is for, only Safari has Workers without a canvas');
    test.setTimeout(180_000);
    await page.goto(path);
    const screenshot = testInfo.outputPath('heavy.png');
    writeFileSync(screenshot, heavyScreenshot(await canvasInWorkers(page) ? LARGEST : OLD_IPHONE));
    const times: number[] = [];
    do {
      await page.goto(path);
      times.push(await readMany(page, screenshot));
    } while (times.length < TRIES && Math.min(...times) >= LIMIT);
    console.log(`${testInfo.project.name} ${path}: the page was blocked for ${times.join(', ')} ms at most`);
    expect(Math.min(...times)).toBeLessThan(LIMIT);
  });
}
