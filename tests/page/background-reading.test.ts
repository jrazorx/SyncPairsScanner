// Many screenshots at once, read while the page goes on.
import type { Page } from '@playwright/test';
import { drawScreenshot, type DrawnScreenshot } from '../../drawing/screenshot.ts';
import { expect, test } from './fixtures.ts';
import { canvasInWorkers, pick } from './player.ts';

/** From 1 to 16 tiles. */
const drawn = Array.from({ length: 16 }, (_, i) => drawScreenshot({ shape: 'wide', width: 640, pairs: i + 1 }));

/** `count` screenshots of a player, numbered from `first` on. */
const screenshots = (count: number, first = 1): Record<string, DrawnScreenshot> => (
  Object.fromEntries(Array.from({ length: count }, (_, i) => [`Screenshot_${first + i}.png`, drawn[(first + i) % drawn.length]]))
);

/** What the page shows of each screenshot. The steps of the instructions are a list too. */
const shownOn = (page: Page) => page.getByRole('listitem').filter({ hasText: '.png' });

/** Checks that the page shows each of them with its own tiles, in the order in which they were picked. */
async function expectAll(page: Page, picked: Record<string, DrawnScreenshot>): Promise<void> {
  const shown = shownOn(page), files = Object.entries(picked);
  await expect(shown).toHaveCount(files.length, { timeout: 25_000 }); // on a computer that does many other things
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

for (const path of ['/', '/no-canvas']) {
  test(`46 screenshots picked at once are all read, while a counter goes up, at ${path}`, async ({ page }) => {
    await page.goto(path);
    const said = await writeDownCounter(page), picked = screenshots(46);
    await pick(page, picked);
    await expectAll(page, picked);

    const counter = await said(), steps = counter.map((text) => Number(text.split(' ')[1]));
    expect(counter[0]).toBe('Reading 1 of 46');
    expect(counter.at(-1)).toBe('Reading 46 of 46');
    expect(steps).toEqual([...new Set(steps)].sort((a, b) => a - b));
    await expect(page.getByText(/^Reading/)).toHaveCount(0);
  });
}

/** Opens the page on a device with this number of cores. */
async function openWithCores(page: Page, cores: number | undefined, path = '/'): Promise<void> {
  await page.addInitScript((cores) => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => cores }), cores);
  await page.goto(path);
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

test('a pick that gives nothing leaves the counter in sight', async ({ page }) => {
  await openWithCores(page, 2);
  const answer = await slowDown(page);
  await pick(page, screenshots(4));
  await answer(1);
  await pick(page, {});
  await expect(page.getByText('No picture arrived.')).toBeInViewport();
  await expect(page.getByText('Reading 2 of 4')).toBeInViewport();
  await answer(3);
  await expectAll(page, screenshots(4));
});

for (const [cores, most] of [[undefined, 1], [1, 1], [2, 1], [4, 3], [5, 4], [16, 4]] as const) {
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
  await expect(shownOn(page)).toHaveCount(5);
  await expect(page.getByText('Reading 6 of 6')).toBeVisible();
  await answer(1);
  await expectAll(page, screenshots(6));
});

/** Runs on the page or in a Worker: what a browser does when it is short of memory, with any picture wider than 640 pixels. */
function refusePixels(): void {
  for (const name of ['CanvasRenderingContext2D', 'OffscreenCanvasRenderingContext2D'] as const) {
    if (!(name in globalThis)) continue;
    const { prototype } = globalThis[name], give = prototype.getImageData;
    prototype.getImageData = function (this: never, x: number, y: number, width: number, height: number) {
      if (width > 640) throw new RangeError('Out of memory');
      return give.call(this, x, y, width, height);
    };
  }
}

for (const path of ['/', '/no-canvas']) {
  test(`a screenshot that goes wrong is named, and the others are read, at ${path}`, async ({ page, complaints }) => {
    await page.addInitScript(refusePixels);
    await openWithCores(page, 2, path);
    await expect.poll(() => page.workers().length).toBe(1);
    await page.workers()[0].evaluate(refusePixels);
    const heavy = drawScreenshot({ shape: 'wide', width: 720, pairs: 3 });
    await pick(page, { ...screenshots(2), 'heavy.png': heavy, ...screenshots(3, 3) });
    await expectAll(page, screenshots(5));
    await expect(page.getByText('heavy.png could not be read.', { exact: true })).toBeVisible();
    await expect(page.getByText(/^Reading/)).toHaveCount(0);
    await expect.poll(() => page.workers().length, 'a Worker in trouble does not stay beside the one that replaces it').toBe(1);
    complaints.length = 0;
  });
}

test('when the reader cannot start, every screenshot is named, and the page waits for nothing', async ({ page, complaints }) => {
  await page.goto('/no-reader');
  await pick(page, screenshots(6));
  await expect(page.getByText(/^Screenshot_\d\.png could not be read\.$/)).toHaveCount(6);
  await expect(page.getByText(/^Reading/)).toHaveCount(0);
  await expect(shownOn(page)).toHaveCount(0);
  complaints.length = 0;
});

/** Runs on the page or in a Worker: keeps every image that is opened, and every canvas on which a picture is drawn. */
function keepHolders(): void {
  const kept = new Set<HTMLImageElement | HTMLCanvasElement | OffscreenCanvas>();
  Object.assign(globalThis, { kept });
  for (const name of ['CanvasRenderingContext2D', 'OffscreenCanvasRenderingContext2D'] as const) {
    if (!(name in globalThis)) continue;
    const { prototype } = globalThis[name], draw = prototype.drawImage;
    prototype.drawImage = function (this: CanvasRenderingContext2D, ...given: unknown[]) {
      kept.add(this.canvas);
      (draw as (...given: unknown[]) => void).apply(this, given);
    };
  }
  if (!('HTMLImageElement' in globalThis)) return;
  const { prototype } = HTMLImageElement, open = prototype.decode;
  prototype.decode = function () {
    kept.add(this);
    return open.call(this);
  };
}

/** Runs where `keepHolders` ran: the size of what each one holds now. */
const sizes = () => [...(globalThis as unknown as { kept: Set<HTMLImageElement | HTMLCanvasElement> }).kept].map((holder) => (
  'naturalWidth' in holder ? [holder.naturalWidth, holder.naturalHeight] : [holder.width, holder.height]
));

for (const path of ['/', '/no-canvas']) {
  test(`once screenshots are read, no canvas and no image keeps their memory, at ${path}`, async ({ page }) => {
    await page.addInitScript(keepHolders);
    await openWithCores(page, 2, path);
    await expect.poll(() => page.workers().length).toBe(1);
    const [worker] = page.workers();
    await worker.evaluate(keepHolders);
    await pick(page, screenshots(3));
    await expectAll(page, screenshots(3));
    const left = [...await page.evaluate(sizes), ...await worker.evaluate(sizes)];
    expect(left.length).toBeGreaterThan(0);
    expect(left.filter(([width, height]) => width || height)).toEqual([]);
  });
}
