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

/** The two animations of step 2: the distance that is right, and the one that is too long. */
const animations = (page: Page) => [/^Good: /, /^Too far: /].map((name) => steps(page).nth(1).getByRole('img', { name }));

/** Stops everything that moves on the page at a moment of its loop, in seconds. */
const stopAt = (page: Page, moment: number) => page.evaluate((moment) => {
  for (const animation of document.getAnimations()) {
    animation.pause();
    animation.currentTime = moment * 1000;
  }
}, moment);

/** Stops an animation, and says from when to when it shows each of these words, in seconds from the start of its loop. */
function whenShown(animation: Locator, ...words: string[]): Promise<{ from: number; to: number }[]> {
  return animation.evaluate((sketch, words) => {
    const all = sketch.getAnimations({ subtree: true }), loop = Number(all[0].effect!.getComputedTiming().duration);
    // Stopped first: what a running one shows is not always that of the moment set here. WebKit on Linux adds the time that
    // went by since, and in a page open for long, a rounding can make it fall just before a limit.
    for (const animation of all) animation.pause();
    const seen = (part: Element): number => Number(getComputedStyle(part).opacity) * (part === sketch ? 1 : seen(part.parentElement!));
    const moments = Array.from({ length: loop / 50 }, (_, i) => i * 50);
    return words.map((words) => {
      const text = [...sketch.querySelectorAll('*')].find((part) => part.textContent!.replace(/\s+/g, ' ').trim() === words);
      if (!text) throw new Error(`"${words}" stands nowhere`);
      const shown = moments.filter((moment) => {
        for (const animation of all) animation.currentTime = moment;
        return seen(text) > 0.5;
      });
      return { from: shown[0] / 1000, to: (shown[shown.length - 1] + 50) / 1000 };
    });
  }, words);
}

/** From when to when an animation shows screenshot 1, then screenshot 2. */
const whenTaken = (animation: Locator) => whenShown(animation, 'Screenshot 1', 'Screenshot 2');

/** What shows of the yellow row: from where to where in the window, and its height for its width, which nothing ever cuts. */
interface Row { top: number; bottom: number; shape: number }

/** The yellow row in each column of something drawn. */
async function yellow(shown: Locator, columns = 1): Promise<Row[]> {
  const { top } = await edges(shown), picture = (await shown.screenshot()).toString('base64');
  return shown.evaluate(async (_, { picture, columns, above }) => {
    const image = new Image(), canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!;
    image.src = `data:image/png;base64,${picture}`;
    await image.decode();
    const wide = canvas.width = Math.floor(image.width / columns), high = canvas.height = image.height;
    return Array.from({ length: columns }, (_, column) => {
      pen.drawImage(image, -column * wide, 0);
      const { data } = pen.getImageData(0, 0, wide, high), across: number[] = [], down: number[] = [];
      for (let i = 0; i < wide * high; i++) {
        const [red, green, blue] = data.subarray(i * 4);
        if (red > 245 && Math.abs(green - 210) < 10 && Math.abs(blue - 62) < 20) across.push(i % wide), down.push(Math.floor(i / wide));
      }
      const top = above + Math.min(...down), bottom = above + Math.max(...down) + 1;
      return { top, bottom, shape: (bottom - top) / (Math.max(...across) + 1 - Math.min(...across)) };
    });
  }, { picture, columns, above: Math.round(top) });
}

/** Checks the yellow row in the two screenshots of each case, against a picture of it that nothing cuts. */
function expectRow(uncut: Row, good: Row[], tooFar: Row[]): void {
  const [whole, cut] = [0.9, 0.7].map((share) => share * uncut.shape);
  expect(good[0].shape, 'screenshot 1 cuts it').toBeLessThan(cut);
  expect(good[1].shape, 'screenshot 2 shows it whole').toBeGreaterThan(whole);
  expect(tooFar[0].shape, 'screenshot 1 cuts it').toBeLessThan(cut);
  expect(tooFar[1].shape, 'screenshot 2 cuts it again').toBeLessThan(cut);
  for (const [first, second] of [good, tooFar]) expect(first.top, 'from the bottom of the list to its top').toBeGreaterThan(second.bottom);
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

test('two animations show a row that one screenshot cuts: the next one shows it whole, or cuts it again after too long a scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 2000 }); // everything shows at once, and the bar covers nothing
  await page.goto('/no-policy'); // to take a picture of the page, Playwright adds a style, which the policy refuses in WebKit
  const both = animations(page), [first, second] = await whenTaken(both[0]);
  const rows = async (moment: number) => {
    await stopAt(page, moment);
    return [...await yellow(both[0]), ...await yellow(both[1])];
  };
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    const [uncut] = await rows((first.to + second.from) / 2); // on its way through the list
    const start = await rows((first.from + first.to) / 2), end = await rows((second.from + second.to) / 2);
    expectRow(uncut, [start[0], end[0]], [start[1], end[1]]);
    expect(start[1], 'the two start from the same screenshot').toEqual(start[0]);
    // Each screenshot stays still as long as its name shows.
    expect(await rows(first.to - 0.05)).toEqual(start);
    expect(await rows(second.to - 0.05)).toEqual(end);
  }
});

test('the two animations take their screenshots at the same moments, again and again, and leave about two seconds to look at each one', async ({ page }) => {
  await page.goto('/');
  const [good, tooFar] = animations(page), [first, second] = await whenTaken(good);
  expect(await whenTaken(tooFar)).toEqual([first, second]);
  expect(first.to).toBeLessThan(second.from);
  for (const { from, to } of [first, second]) expect(to - from).toBeGreaterThan(2);
  // All that moves in them shares one loop, which has no end.
  const loops = await steps(page).nth(1).evaluate((step) => step.getAnimations({ subtree: true }).map(({ effect }) => {
    const { duration, iterations } = effect!.getComputedTiming();
    return `${duration} x ${iterations}`;
  }));
  expect([...new Set(loops)]).toEqual([expect.stringContaining('x Infinity')]);
});

test('words say at any time which distance is good and why, to the eye and to a screen reader', async ({ page }) => {
  await page.goto('/');
  const [good, tooFar] = animations(page);
  await expect(good).toHaveAccessibleName('Good: a row that is cut at the bottom of screenshot 1 is whole in screenshot 2.');
  await expect(tooFar).toHaveAccessibleName('Too far: the same row is cut at the bottom of screenshot 1, and again at the top of screenshot 2.');
  const shown = [...await whenShown(good, 'Good', 'Row whole in screenshot 2'), ...await whenShown(tooFar, 'Too far', 'Row cut in both screenshots')];
  const [, second] = await whenTaken(good);
  for (const { from, to } of shown) {
    expect(from).toBe(0);
    expect(to).toBeGreaterThan(second.to);
  }
});

test('nothing runs while the instructions are folded', async ({ page }) => {
  const running = () => page.evaluate(() => document.getAnimations().filter(({ playState }) => playState === 'running').length);
  await page.goto('/');
  await expect.poll(running).toBeGreaterThan(0);
  await page.getByText('How to take them').click();
  await expect.poll(running).toBe(0);
  await page.getByText('How to take them').click();
  await expect.poll(running).toBeGreaterThan(0);
});

test('nothing moves for a player who asked for less motion: the two screenshots of each case stand next to each other', async ({ page }) => {
  await page.goto('/no-policy');
  const [good, tooFar] = animations(page), [first, second] = await whenTaken(good);
  await stopAt(page, (first.to + second.from) / 2);
  const [uncut] = await yellow(good); // on its way through the list
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 2000 });
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    expectRow(uncut, await yellow(good, 2), await yellow(tooFar, 2));
    for (const sketch of [good, tooFar]) {
      const [all, left, right] = await Promise.all([sketch, ...['Screenshot 1', 'Screenshot 2'].map((name) => sketch.getByText(name, { exact: true }))].map(edges));
      const middle = (all.left + all.right) / 2;
      expect(left.right, 'the name of each one stands above it').toBeLessThan(middle);
      expect(right.left).toBeGreaterThan(middle);
    }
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
      if (!before.width) return false; // not shown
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
