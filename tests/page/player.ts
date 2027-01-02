// What a player does on the page, and what the browser lets the page do.
import { expect, type Page } from '@playwright/test';
import type { DrawnScreenshot } from '../../drawing/screenshot.ts';
import { writePng } from '../../drawing/write-png.ts';

/** Picks files with the first button of the page: drawn screenshots, or any bytes, by the name of their file. */
export async function pick(page: Page, files: Record<string, DrawnScreenshot | Buffer>): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /^(Choose your|Add) screenshots$/ }).first().click();
  await (await chooser).setFiles(Object.entries(files).map(([name, file]) => (
    { name, mimeType: 'image/png', buffer: Buffer.isBuffer(file) ? file : writePng(file.picture) }
  )));
}

/** Whether the Workers of this browser can open pictures. Otherwise the page does it, one at a time, with one Worker. */
export async function canvasInWorkers(page: Page): Promise<boolean> {
  await expect.poll(() => page.workers().length).toBeGreaterThan(0);
  return page.workers()[0].evaluate(() => typeof OffscreenCanvas !== 'undefined');
}
