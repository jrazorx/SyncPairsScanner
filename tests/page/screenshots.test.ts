// Picking screenshots, and seeing their tiles.
import type { Locator, Page } from '@playwright/test';
import { drawScreenshot, type DrawnScreenshot } from '../../drawing/screenshot.ts';
import { writePng } from '../../drawing/write-png.ts';
import { expect, test } from './fixtures.ts';
import { pick } from './player.ts';

const GROUND = [240, 249, 249];

/** What should be at each place of the rows that are shown: the colour of a tile, or the background where there is none. */
function places({ tiles }: DrawnScreenshot): number[][] {
  const empty = Math.ceil(tiles.length / 4) * 4 - tiles.length;
  return [...tiles.map(({ colour }) => [...colour]), ...Array<number[]>(empty).fill(GROUND)];
}

/** The average colour in the middle of each place of a picture that shows rows of four tiles. */
function colours(picture: Locator, rows: number): Promise<number[][]> {
  return picture.evaluate(async (image: HTMLImageElement, rows) => {
    await image.decode();
    const canvas = document.createElement('canvas'), pen = canvas.getContext('2d', { willReadFrequently: true })!;
    const across = canvas.width = image.naturalWidth / 4, down = canvas.height = image.naturalHeight / rows;
    return Array.from({ length: rows * 4 }, (_, i) => {
      pen.drawImage(image, -(i % 4) * across, -Math.floor(i / 4) * down);
      const { data } = pen.getImageData(across * 0.2, down * 0.2, across * 0.5, down * 0.5), sum = [0, 0, 0];
      for (let j = 0; j < data.length; j++) if (j % 4 < 3) sum[j % 4] += data[j];
      return sum.map((total) => Math.round(total / (data.length / 4)));
    });
  }, rows);
}

/** Checks that the page shows each of these screenshots, with its own tiles, each one at its place. */
async function expectTiles(page: Page, screenshots: Record<string, DrawnScreenshot>): Promise<void> {
  for (const [name, drawn] of Object.entries(screenshots)) {
    const screenshot = page.getByRole('listitem').filter({ hasText: name });
    await expect(screenshot).toContainText(`${drawn.tiles.length} tiles`);
    const expected = places(drawn), shown = await colours(screenshot.getByRole('img'), expected.length / 4);
    const gaps = expected.map((colour, i) => Math.max(...colour.map((value, c) => Math.abs(value - shown[i][c]))));
    // Two tiles of one screenshot differ by 11 or more.
    expect(Math.max(...gaps), `${name}: ${gaps}`).toBeLessThan(6);
  }
}

const screenshots = {
  'phone.png': drawScreenshot({ shape: 'phone', width: 1080, pairs: 200, hidden: 7.4 }),
  'wide.png': drawScreenshot({ shape: 'wide', width: 640, pairs: 41, hidden: 7 }),
  'tablet.png': drawScreenshot({ shape: 'tablet', width: 1536, pairs: 22 }),
};

test('picking several screenshots shows the tiles of each one', async ({ page }) => {
  await page.goto('/');
  await pick(page, screenshots);
  await expectTiles(page, screenshots);
});

test('the same tiles show in a browser that has no canvas in a Worker', async ({ page }) => {
  await page.goto('/no-canvas');
  await pick(page, screenshots);
  await expectTiles(page, screenshots);
});

test('screenshots picked before the reader has arrived are read as soon as it is there', async ({ page, site }) => {
  await page.goto('/held/reader', { waitUntil: 'commit' });
  await pick(page, screenshots);
  await expect(page.getByRole('listitem').filter({ hasText: '.png' })).toHaveCount(0);
  site.release();
  await expectTiles(page, screenshots);
});

for (const path of ['/', '/no-canvas']) {
  test(`a file that cannot be opened is named and does not stop the others, at ${path}`, async ({ page }) => {
    await page.goto(path);
    await pick(page, { 'broken.png': Buffer.from('not a picture'), ...screenshots });
    await expectTiles(page, screenshots);
    await expect(page.getByText('broken.png could not be opened.')).toBeVisible();
  });
}

test('a file that gave nothing is named above the instructions, and below them once a screenshot was read', async ({ page }) => {
  const named = page.getByText('broken.png could not be opened.'), instructions = page.getByText('How to take them');
  const height = async (shown: Locator) => (await shown.boundingBox())!.y;
  await page.goto('/');
  await pick(page, { 'broken.png': Buffer.from('not a picture') });
  await expect(named).toBeVisible();
  expect(await height(named)).toBeLessThan(await height(instructions));
  await pick(page, { 'wide.png': screenshots['wide.png'] });
  await expect(page.getByRole('listitem').filter({ hasText: 'wide.png' })).toBeVisible();
  expect(await height(named)).toBeGreaterThan(await height(instructions));
});

test('a picture without any tile says so', async ({ page }) => {
  await page.goto('/');
  await pick(page, { 'menu.png': drawScreenshot({ shape: 'phone', width: 720, pairs: 0 }), ...screenshots });
  await expectTiles(page, screenshots);
  const menu = page.getByRole('listitem').filter({ hasText: 'menu.png' });
  await expect(menu).toContainText('No tile found.');
  await expect(menu.getByRole('img')).toHaveCount(0);
});

test('the name of a file is only ever shown as text', async ({ page }) => {
  const name = '<img src=x onerror=alert(1)><b>box', drawn = screenshots['wide.png'];
  await page.goto('/');
  await pick(page, { [`${name}.png`]: drawn, [`${name}.txt`]: Buffer.from('not a picture') });
  await expectTiles(page, { [`${name}.png`]: drawn });
  await expect(page.getByText(`${name}.txt could not be opened.`, { exact: true })).toBeVisible();
  // The only image is the one of the tiles, and no word is in bold.
  await expect(page.locator('img')).toHaveCount(1);
  await expect(page.locator('b')).toHaveCount(0);
});

for (const path of ['/', '/no-canvas']) {
  test(`an HDR screenshot, with 16 bits for each colour, is read like the others, at ${path}`, async ({ page }) => {
    await page.goto(path);
    await pick(page, { ...screenshots, 'hdr.png': writePng(screenshots['phone.png'].picture, 16) });
    await expectTiles(page, { ...screenshots, 'hdr.png': screenshots['phone.png'] });
  });
}

for (const path of ['/', '/no-canvas']) {
  // A private tab of an iPhone gives a wrong one, and nothing says that the screenshots come from this device.
  test(`only the size of the pictures counts, and the page never asks for the one of the screen, at ${path}`, async ({ page }) => {
    await page.addInitScript(() => {
      const asked: string[] = [], given = { screen: { width: 414, height: 896 }, devicePixelRatio: 3 };
      Object.assign(window, { asked });
      for (const [name, value] of Object.entries(given)) {
        Object.defineProperty(window, name, { get: () => (asked.push(name), value) });
      }
    });
    await page.goto(path);
    await pick(page, screenshots);
    await expectTiles(page, screenshots);
    expect(await page.evaluate(() => (window as unknown as { asked: string[] }).asked)).toEqual([]);
  });
}
