// What the player is told before taking the screenshots.
import type { Page } from '@playwright/test';
import { drawScreenshot } from '../../drawing/screenshot.ts';
import { expect, test } from './fixtures.ts';
import { pick } from './player.ts';

/** The languages of the game, each one in its own words, with the path to the EX Role tab and the name of the Sync Grid tab. */
const PATHS = [
  ['English', 'Sync Pairs > Upgrades > EX Role', 'Sync Grid'],
  ['Français', 'Duos > Renforcement > Rôle EX', 'Plateau Duo-Gemme'],
  ['Deutsch', 'Gefährten > Verstärken > EX-Rolle', 'Gefährtensteinbrett'],
  ['Español', 'Compis > Mejorar > Función EX', 'Tablero'],
  ['Italiano', 'Unità > Rinforzo > Ruolo EX', 'Teca'],
  ['日本語', 'バディーズ > 強化 > EXロール', 'ボード'],
  ['한국어', '버디즈 > 강화 > EX롤', '보드'],
  ['繁體中文', '拍檔組合 > 強化 > EX體系', '拍檔石盤'],
];

const steps = (page: Page) => page.getByRole('list').filter({ hasText: 'scroll to the very top' }).getByRole('listitem');

test('the five steps are told before anything is picked', async ({ page }) => {
  await page.goto('/');
  await expect(steps(page)).toHaveText([
    /^Open the EX Role tab, with no filter, and scroll to the very top\./,
    /^Take a screenshot, scroll a little less than one screen, and repeat down to the last pair\. The last whole row must show again at the top of the next screenshot\./,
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
  const language = page.getByLabel('My game is in');
  await expect(language.getByRole('option')).toHaveText(PATHS.map(([name]) => name));
  for (const [name, exRole, syncGrid] of PATHS) {
    await language.selectOption({ label: name });
    await expect(steps(page).nth(0)).toContainText(exRole);
    await expect(steps(page).nth(4)).toContainText(exRole.replace(/[^>]+$/, ` ${syncGrid}`));
  }
});

test('the choice starts from the language of the browser, and from English when the game does not have it', async ({ page }) => {
  for (const [browser, game] of [
    [['fr-CA', 'en-US'], 'Français'], [['de-AT'], 'Deutsch'], [['es-419', 'es'], 'Español'], [['it'], 'Italiano'],
    [['ja-JP'], '日本語'], [['ko-KR', 'en'], '한국어'], [['en-GB', 'fr'], 'English'],
    // The game writes Chinese in the Traditional way only.
    [['zh-TW', 'zh'], '繁體中文'], [['zh-Hant-HK'], '繁體中文'], [['zh-HK', 'en'], '繁體中文'],
    [['zh-CN', 'zh'], 'English'], [['zh-Hans-HK'], 'English'],
    // The next language of the player is a better start than English.
    [['pt-BR', 'pt', 'es'], 'Español'], [['pt-BR', 'pt'], 'English'], [['kok-IN'], 'English'], [[], 'English'],
  ] as const) {
    await page.addInitScript((value) => Object.defineProperty(navigator, 'languages', { value, configurable: true }), browser);
    await page.goto('/');
    await expect(page.getByLabel('My game is in').locator('option:checked'), `${browser}`).toHaveText(game);
    await expect(steps(page).nth(0)).toContainText(PATHS.find(([name]) => name === game)![1]);
  }
});
