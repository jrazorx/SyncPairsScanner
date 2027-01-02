// Many screenshots at once, read while the page goes on.
import type { Page } from '@playwright/test';
import { drawScreenshot, type DrawnScreenshot } from '../../drawing/screenshot.ts';
import { expect, test } from './fixtures.ts';
import { pick } from './player.ts';

/** From 1 to 16 tiles. */
const drawn = Array.from({ length: 16 }, (_, i) => drawScreenshot({ shape: 'wide', width: 640, pairs: i + 1 }));

/** `count` screenshots of a player, numbered from `first` on. */
const screenshots = (count: number, first = 1): Record<string, DrawnScreenshot> => (
  Object.fromEntries(Array.from({ length: count }, (_, i) => [`Screenshot_${first + i}.png`, drawn[(first + i) % drawn.length]]))
);

/** Checks that the page shows each of them with its own tiles, in the order in which they were picked. */
async function expectAll(page: Page, picked: Record<string, DrawnScreenshot>): Promise<void> {
  const shown = page.getByRole('listitem'), files = Object.entries(picked);
  await expect(shown).toHaveCount(files.length);
  await expect(shown.getByRole('heading')).toHaveText(files.map(([name]) => name));
  await expect(shown.getByText(/^\d+ tiles?$/)).toHaveText(files.map(([, { tiles }]) => (tiles.length === 1 ? '1 tile' : `${tiles.length} tiles`)));
}

/** Writes down everything that the counter says from now on. */
async function writeDownCounter(page: Page): Promise<() => Promise<string[]>> {
  const said = await page.evaluateHandle(() => {
    const said: string[] = [];
    new MutationObserver(() => {
      const now = document.body.innerText.match(/Reading \d+ of \d+/)?.[0];
      if (now && now !== said.at(-1)) said.push(now);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    return said;
  });
  return () => said.jsonValue();
}

test('46 screenshots picked at once are all read, while a counter goes up', async ({ page }) => {
  await page.goto('/');
  const said = await writeDownCounter(page), picked = screenshots(46);
  await pick(page, picked);
  await expectAll(page, picked);

  const counter = await said(), steps = counter.map((text) => Number(text.split(' ')[1]));
  expect(counter[0]).toBe('Reading 1 of 46');
  expect(counter.at(-1)).toBe('Reading 46 of 46');
  expect(steps).toEqual([...new Set(steps)].sort((a, b) => a - b));
  await expect(page.getByText(/^Reading/)).toHaveCount(0);
});

/** Opens the page on a device with this number of cores. */
async function openWithCores(page: Page, cores: number): Promise<void> {
  await page.addInitScript((cores) => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => cores }), cores);
  await page.goto('/');
}

/** Whether the Workers of this browser can open pictures. Otherwise the page does it, one at a time, with one Worker. */
async function canvasInWorkers(page: Page): Promise<boolean> {
  await expect.poll(() => page.workers().length).toBeGreaterThan(0);
  return page.workers()[0].evaluate(() => typeof OffscreenCanvas !== 'undefined');
}

/**
 * A slow reading, without waiting for any given time: the first Worker now only gives what it read when it is told to, as
 * many times as it is told. What it says at its start goes through.
 */
async function slowDown(page: Page): Promise<(count: number) => Promise<void>> {
  await expect.poll(() => page.workers().length).toBe(1);
  const reader = await page.workers()[0].evaluateHandle(() => {
    const worker = self as unknown as { postMessage(answer: object, ...rest: unknown[]): void };
    const send = worker.postMessage.bind(self), held: (() => void)[] = [];
    let allowed = 0;
    const go = () => { for (; allowed && held.length; allowed--) held.shift()!(); };
    worker.postMessage = (answer, ...rest) => {
      if ('opens' in answer) return send(answer, ...rest);
      held.push(() => send(answer, ...rest));
      go();
    };
    return { allow(count: number) { allowed += count; go(); } };
  });
  return (count) => reader.evaluate((reader, count) => reader.allow(count), count);
}

test('more screenshots can be added while the first ones are read', async ({ page }) => {
  await openWithCores(page, 2);
  const answer = await slowDown(page);
  await pick(page, screenshots(4));
  await expect(page.getByText('Reading 1 of 4')).toBeVisible();
  await answer(2);
  await expect(page.getByText('Reading 3 of 4')).toBeVisible();
  await pick(page, screenshots(3, 5));
  await expect(page.getByText('Reading 3 of 7')).toBeVisible();
  await answer(5);
  await expectAll(page, screenshots(7));
  await expect(page.getByText(/^Reading/)).toHaveCount(0);
});

for (const [cores, most] of [[1, 1], [2, 1], [4, 3], [5, 4], [16, 4]] as const) {
  test(`a device with this number of cores reads with this number of Workers: ${cores}, ${most}`, async ({ page }) => {
    await openWithCores(page, cores);
    await pick(page, screenshots(12));
    await expectAll(page, screenshots(12));
    expect(page.workers()).toHaveLength(await canvasInWorkers(page) ? most : 1);
  });
}

test('a screenshot that takes longer does not stop the others, and keeps its place', async ({ page }) => {
  await openWithCores(page, 5);
  test.skip(!await canvasInWorkers(page), 'one Worker reads them all, one after the other');
  const answer = await slowDown(page);
  await pick(page, screenshots(6));
  await expect(page.getByRole('listitem')).toHaveCount(5);
  await expect(page.getByText('Reading 6 of 6')).toBeVisible();
  await answer(1);
  await expectAll(page, screenshots(6));
});
