// One column on every screen, in the light or dark setting of the device.
import type { Page } from '@playwright/test';
import { drawScreenshot } from '../../drawing/screenshot.ts';
import { expect, test } from './fixtures.ts';
import { pick } from './player.ts';

/** Opens the page and fills it with what it can show so far. */
async function openFullPage(page: Page): Promise<void> {
  await page.goto('/');
  await pick(page, {
    'one.png': drawScreenshot({ shape: 'phone', width: 720, pairs: 200 }),
    [`${'a_name_without_a_space_'.repeat(4)}.png`]: drawScreenshot({ shape: 'wide', width: 720, pairs: 9 }),
    'broken.png': Buffer.from('not a picture'),
  });
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByText('broken.png could not be opened.')).toBeVisible();
  await page.getByText('How to take them').click(); // they folded once a screenshot was read
  await pick(page, {});
  await expect(page.getByText('No picture arrived.')).toBeVisible();
}

for (const [device, width, height] of [['phone', 320, 568], ['computer', 1440, 900]] as const) {
  test(`the page is one column on a ${device}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openFullPage(page);
    const { screen, blocks, outside } = await page.evaluate(() => {
      const middle = document.documentElement.clientWidth / 2, widest = Math.min(300, middle);
      const box = (element: Element) => element.getBoundingClientRect();
      return {
        screen: { width: document.documentElement.clientWidth, scrolled: document.documentElement.scrollWidth },
        blocks: [...document.querySelectorAll('header, h2, section > button, li')].map((block) => [box(block).top, box(block).bottom]),
        outside: [...document.querySelectorAll('h1, h2, h3, p, button, img, svg')]
          .filter((element) => box(element).width && (box(element).left < middle - widest || box(element).right > middle + widest))
          .map((element) => element.outerHTML),
      };
    });
    expect(screen.scrolled, 'nothing to scroll sideways').toBe(screen.width);
    expect(outside, 'everything stands in a column of 600 pixels, in the middle').toEqual([]);
    for (const [i, [top]] of blocks.entries()) if (i) expect(top, `block ${i} starts under the one before`).toBeGreaterThanOrEqual(blocks[i - 1][1]);
  });
}

/** How bright the page is behind its texts, from 0 to 1, and the texts that are hard to read there (WCAG 2, level AA). */
function readColours(): { ground: number; hardToRead: string[] } {
  const brightness = (colour: string) => {
    const [red, green, blue] = colour.match(/[\d.]+/g)!.map((part) => Number(part) / 255)
      .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const behind = (element: Element): number => {
    const { backgroundColor } = getComputedStyle(element);
    return /^rgba\(.*, 0\)$/.test(backgroundColor) ? behind(element.parentElement!) : brightness(backgroundColor);
  };
  const texts = [...document.querySelectorAll('body *:not(script)')].filter((element) => element.getClientRects().length
    && [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim()));
  return {
    ground: behind(document.body),
    hardToRead: texts.flatMap((element) => {
      const { color, fontSize, fontWeight } = getComputedStyle(element), size = parseFloat(fontSize);
      const [low, high] = [brightness(color), behind(element)].sort((a, b) => a - b), contrast = (high + 0.05) / (low + 0.05);
      const large = size >= 24 || (size >= 18.66 && Number(fontWeight) >= 700);
      return contrast < (large ? 3 : 4.5) ? [`${contrast.toFixed(2)}: ${element.textContent}`] : [];
    }),
  };
}

test('the page follows the light or dark setting of the device, and stays easy to read', async ({ page }) => {
  await openFullPage(page);
  for (const colorScheme of ['light', 'dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme });
    const { ground, hardToRead } = await page.evaluate(readColours);
    if (colorScheme === 'light') expect(ground).toBeGreaterThan(0.8);
    else expect(ground).toBeLessThan(0.05);
    expect(hardToRead, colorScheme).toEqual([]);
  }
});
