// What the player is told before taking the screenshots.
import type { Locator, Page } from '@playwright/test';
import { drawScreenshot } from '../../drawing/screenshot.ts';
import { expect, test } from './fixtures.ts';
import { pick } from './player.ts';

/** The languages of the game, each one in its own words, with its words for the Upgrades screen and for the two tabs. */
const LANGUAGES = [
  ['English', 'Sync Pairs > Upgrades', 'EX Role', 'Sync Grid'],
  ['Français', 'Duos > Renforcement', 'Rôle EX', 'Plateau Duo-Gemme'],
  ['Deutsch', 'Gefährten > Verstärken', 'EX-Rolle', 'Gefährtensteinbrett'],
  ['Español', 'Compis > Mejorar', 'Función EX', 'Tablero'],
  ['Italiano', 'Unità > Rinforzo', 'Ruolo EX', 'Teca'],
  ['日本語', 'バディーズ > 強化', 'EXロール', 'ボード'],
  ['한국어', '버디즈 > 강화', 'EX롤', '보드'],
  ['繁體中文', '拍檔組合 > 強化', 'EX體系', '拍檔石盤'],
];

const steps = (page: Page) => page.getByRole('list').filter({ hasText: 'scroll to the very top' }).getByRole('listitem');
const choice = (page: Page) => page.getByLabel('My game is in');

/** Where something stands in the window. */
async function edges(shown: Locator): Promise<{ left: number; top: number; right: number; bottom: number }> {
  const { x, y, width, height } = (await shown.boundingBox())!;
  return { left: x, top: y, right: x + width, bottom: y + height };
}

/** How low the yellow starts and ends in the left half of something shown, then in its right half: 0 is its top, 1 its bottom. */
async function yellow(shown: Locator): Promise<[from: number, to: number][]> {
  const picture = (await shown.screenshot()).toString('base64');
  return shown.evaluate(async (_, picture) => {
    const image = new Image(), canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!;
    image.src = `data:image/png;base64,${picture}`;
    await image.decode();
    const half = canvas.width = Math.floor(image.width / 2), height = canvas.height = image.height;
    return [0, half].map((left) => {
      pen.drawImage(image, -left, 0);
      const { data } = pen.getImageData(0, 0, half, height), found: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > 245 && Math.abs(data[i + 1] - 210) < 10 && Math.abs(data[i + 2] - 62) < 20) found.push(Math.floor(i / 4 / half) / height);
      }
      return [found[0], found[found.length - 1]];
    });
  }, picture);
}

test('the five steps are told before anything is picked', async ({ page }) => {
  await page.goto('/');
  await expect(steps(page)).toHaveText([
    /^Open the EX Role tab, with no filter, and scroll to the very top\./,
    /^Take a screenshot, scroll a little less than one screen, and repeat down to the last pair\. Each row must be whole in at least one screenshot\. Seeing a row twice is fine\./,
    /^Until the end, do not upgrade a pair, get a new one or change the sort\./,
    /^Do not crop the pictures\./,
    /^Optional: do the same on the Sync Grid tab, for the energy caps\./,
  ]);
});

test('the instructions fold once the first screenshots are read, and can be opened again', async ({ page }) => {
  const tilesOf = (file: string) => page.getByRole('listitem').filter({ hasText: file }).getByText('tiles');
  await page.goto('/');
  await pick(page, { 'one.png': drawScreenshot({ shape: 'phone', width: 720, pairs: 200 }) });
  await expect(tilesOf('one.png')).toBeVisible();
  await expect(steps(page)).toHaveCount(0);

  await page.getByText('How to take them').click();
  await expect(steps(page)).toHaveCount(5);

  // The player is taking more of them: what they opened stays open.
  await pick(page, { 'two.png': drawScreenshot({ shape: 'phone', width: 720, pairs: 200, hidden: 3 }) });
  await expect(tilesOf('two.png')).toBeVisible();
  await expect(steps(page)).toHaveCount(5);
});

test('the instructions stay open as long as no screenshot could be read', async ({ page }) => {
  await page.goto('/');
  await pick(page, { 'broken.png': Buffer.from('not a picture') });
  await expect(page.getByText('broken.png could not be opened.')).toBeVisible();
  await expect(steps(page)).toHaveCount(5);
});

test('the path to each tab is in the words of the game, in its eight languages', async ({ page }) => {
  await page.goto('/');
  await expect(choice(page).getByRole('option')).toHaveText(LANGUAGES.map(([name]) => name));
  for (const [name, screen, exRole, syncGrid] of LANGUAGES) {
    await choice(page).selectOption({ label: name });
    await expect(steps(page).nth(0)).toContainText(`${screen} > ${exRole}`);
    await expect(steps(page).nth(4)).toContainText(`${screen} > ${syncGrid}`);
  }
});

test('the choice starts from the language of the browser, and from English when the game does not have it', async ({ context }) => {
  for (const [browser, game] of [
    [['fr-CA', 'en-US'], 'Français'], [['de-AT'], 'Deutsch'], [['es-419', 'es'], 'Español'], [['it'], 'Italiano'],
    [['ja-JP'], '日本語'], [['ko-KR', 'en'], '한국어'], [['en-GB', 'fr'], 'English'],
    // The game writes Chinese in the Traditional way only.
    [['zh-TW', 'zh'], '繁體中文'], [['zh-Hant-HK'], '繁體中文'], [['zh-HK', 'en'], '繁體中文'],
    [['zh-CN', 'zh'], 'English'], [['zh-Hans-HK'], 'English'],
    // The next language of the player is a better start than English.
    [['pt-BR', 'pt', 'es'], 'Español'], [['pt-BR', 'pt'], 'English'], [['kok-IN'], 'English'], [[], 'English'],
  ] as const) {
    const page = await context.newPage();
    await page.addInitScript((value) => Object.defineProperty(navigator, 'languages', { value }), browser);
    await page.goto('/');
    await expect(choice(page).locator('option:checked'), `${browser}`).toHaveText(game);
    await expect(steps(page).nth(0)).toContainText(LANGUAGES.find(([name]) => name === game)![1]);
    await page.close();
  }
});

test('a sketch shows where the two tabs are, with their names in the game, on the smallest phone too', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  for (const [name, , exRole, syncGrid] of LANGUAGES) {
    await choice(page).selectOption({ label: name });
    const sketch = steps(page).nth(0).getByRole('img', { name: 'at the bottom of the screen' });
    await expect(sketch).toHaveAccessibleName(new RegExp(`${exRole} is the last tab of the first row, and ${syncGrid} the first tab of the second row`));
    const [screen, first, second] = await Promise.all([sketch, sketch.getByText(exRole), sketch.getByText(syncGrid)].map(edges));
    for (const tab of [first, second]) {
      expect(Math.min(tab.left - screen.left, tab.top - screen.top, screen.right - tab.right, screen.bottom - tab.bottom), name).toBeGreaterThan(0);
    }
    // The one of the first row stands higher, on the right, and the other one lower, on the left.
    expect(first.bottom, name).toBeLessThan(second.top);
    expect(screen.right - first.right, name).toBeLessThan(first.left - screen.left);
    expect(second.left - screen.left, name).toBeLessThan(screen.right - second.right);
  }
});

test('another sketch shows that the last whole row comes again at the top of the next screenshot', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 2000 }); // everything shows at once, and the bar covers nothing
  await page.goto('/no-policy'); // to take a picture of the page, Playwright adds a style, which the policy refuses in WebKit
  const sketch = steps(page).nth(1).getByRole('img', { name: 'The last whole row of a screenshot is also the top row of the next one.' });
  await expect(sketch).toBeVisible();
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    const [[low, lowest], [high, highest]] = await yellow(sketch);
    expect(low, colorScheme).toBeGreaterThan(0.5);
    expect(highest, colorScheme).toBeLessThan(0.35);
    expect(lowest - low, 'it is the same row').toBeCloseTo(highest - high, 2);
  }
});

test('the sketches pass under the bar at the bottom of the screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/');
  await expect(steps(page)).toHaveCount(5);
  // Each part of them is brought in turn to where the button of the bar stands.
  const over = await page.getByRole('button', { name: 'Choose your screenshots' }).last().evaluate((button) => {
    const { top, height } = button.getBoundingClientRect(), middle = top + height / 2;
    return [...document.querySelectorAll('[role=img] *')].filter((part) => {
      const before = part.getBoundingClientRect();
      scrollBy(0, before.top + before.height / 2 - middle);
      const { left, width } = part.getBoundingClientRect();
      return document.elementFromPoint(left + width / 2, middle) !== button;
    }).map((part) => part.textContent || part.tagName);
  });
  expect(over).toEqual([]);
});

test('one sentence tells iPhone players to tap Done once', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('On an iPhone, tap Done once and wait: nothing moves at first.')).toBeVisible();
});
