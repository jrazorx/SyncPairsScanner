// Picking screenshots, and seeing their tiles.
import type { Locator, Page } from '@playwright/test';
import { drawScreenshot, type DrawnScreenshot } from '../../drawing/screenshot.ts';
import { writePng } from '../../drawing/write-png.ts';
import { expect, test } from './fixtures.ts';

const GROUND = [240, 249, 249];

/** Picks files as a player does, with the first button of the page. */
async function pick(page: Page, files: { name: string; buffer: Buffer }[]): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose your screenshots' }).first().click();
  await (await chooser).setFiles(files.map((file) => ({ mimeType: 'image/png', ...file })));
}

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

test('picking several screenshots shows the tiles of each one', async ({ page }) => {
  const screenshots = {
    'phone.png': drawScreenshot({ shape: 'phone', width: 1080, pairs: 200, hidden: 7.4 }),
    'wide.png': drawScreenshot({ shape: 'wide', width: 640, pairs: 41, hidden: 7 }),
    'tablet.png': drawScreenshot({ shape: 'tablet', width: 1536, pairs: 22 }),
  };
  await page.goto('/');
  await pick(page, Object.entries(screenshots).map(([name, { picture }]) => ({ name, buffer: writePng(picture) })));

  for (const [name, drawn] of Object.entries(screenshots)) {
    const screenshot = page.getByRole('listitem').filter({ hasText: name });
    await expect(screenshot).toContainText(`${drawn.tiles.length} tiles`);
    const expected = places(drawn), shown = await colours(screenshot.getByRole('img'), expected.length / 4);
    const gaps = expected.map((colour, i) => Math.max(...colour.map((value, c) => Math.abs(value - shown[i][c]))));
    // Two tiles of one screenshot differ by 11 or more.
    expect(Math.max(...gaps), `${name}: ${gaps}`).toBeLessThan(6);
  }
});
