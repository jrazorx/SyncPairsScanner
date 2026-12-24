// PROTOTYPE, throwaway. The part worth keeping: what the screen around the tiles says about the list.
// Pixels in, readings out. No DOM, no file, no network.
//
// Nothing is looked for at a fixed place on the screen. The tiles give the scale, then two landmarks are found by
// their colour: the dark bar that holds the number of pairs, above the tiles, and the panel of the nine tab buttons,
// below them. Heights are in pixels of the first phone, from these two landmarks. Widths start from the left edge of the
// game, which is not the one of the picture when the screen has black bars.
import { CELL, readScrollBar } from '../identify-pairs/recognise.js';
import { LIMITS, MARKS, clear, readMarks } from './progress.js';

const BAR = [50, 120, 140], PANEL = [110, 169, 183], PALE = [222, 246, 244];

/** Two rows of buttons. Only the first, the fifth and the sixth one were ever seen open. */
const TABS = [
  { name: 'level-up', x: 17, width: 121, row: 0 }, { name: 'other', x: 157, width: 121, row: 0 }, { name: 'other', x: 298, width: 121, row: 0 },
  { name: 'other', x: 438, width: 121, row: 0 }, { name: 'ex-role', x: 577, width: 125, row: 0 },
  { name: 'sync-grid', x: 16, width: 158, row: 1 }, { name: 'other', x: 192, width: 158, row: 1 }, { name: 'other', x: 368, width: 158, row: 1 }, { name: 'other', x: 545, width: 157, row: 1 },
];
const TAB_LINES = [18, 86]; // above the words of each row of buttons, from the top of the panel
const TILES = 57; // from the left edge of the game to the first column of tiles
const DIGIT = { pitch: 12.6, top: 6, left: -1.7 }; // the digits are evenly spaced, and their middle is a little left of the shape's

const colourAt = (p, x, y) => {
  const i = Math.round(x), j = Math.round(y), s = (j * p.width + i) * 4;
  return i < 0 || j < 0 || i >= p.width || j >= p.height ? [0, 0, 0] : [p.data[s], p.data[s + 1], p.data[s + 2]];
};
const near = (c, d, limit) => Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]) <= limit;

/** The longest stretch of one colour along a line, small gaps allowed. */
function stretch(picture, at, from, to, colour, gap = 2) {
  let best = null, start = -1, last = -1;
  for (let i = Math.max(0, Math.ceil(from)); i <= to; i++) {
    if (!near(colourAt(picture, ...at(i)), colour, 45)) continue;
    if (start < 0 || i - last > gap + 1) start = i;
    last = i;
    if (!best || last - start > best.to - best.from) best = { from: start, to: last };
  }
  return best && { ...best, length: best.to - best.from + 1 };
}

/**
 * The open tab, the number of pairs, whether a filter is on, and where the list and its scroll bar are.
 * `missing` names what was not found: a picture without its bar or its panel is cropped, or is another screen.
 */
export function readScreen(picture, grid, known) {
  const scale = grid.pitch / CELL, left = grid.left - TILES * scale, missing = [];
  const firstTile = Math.min(...grid.tiles.map((t) => t.y)), lastTile = Math.max(...grid.tiles.map((t) => t.y));

  const bar = stretch(picture, (y) => [left + 50 * scale, y], 0, firstTile, BAR);
  const header = bar && bar.length > 22 * scale && bar.length < 45 * scale ? bar : null;
  const side = stretch(picture, (y) => [left + 4 * scale, y], lastTile, picture.height - 1, PANEL);
  const panel = side && side.length > 100 * scale && side.length < 200 * scale ? side : null;
  if (!header) missing.push('header');
  if (!panel) missing.push('tabs');

  return {
    missing,
    header: header?.from,
    tab: panel ? readTab(picture, panel.from, left, scale) : { value: null, reasons: ['tabs not found'] },
    filter: panel ? readFilter(picture, panel.from, grid, scale) : { value: null, reasons: ['filter button not found'] },
    count: header ? readCount(picture, header.from, grid, scale, known) : { value: null, reasons: ['header not found'] },
    /** What `rowInList` needs, without any measure made on one phone only. */
    list: header && panel ? { trackTop: header.from + 58 * scale, trackBottom: panel.from - 103 * scale, firstRow: header.from + 74 * scale } : null,
    scrollBar: readScrollBar(picture, grid),
  };
}

/** The open tab is the white button. */
function readTab(picture, top, left, scale) {
  const light = TABS.map(({ x, width, row }) => {
    let sum = 0, n = 0;
    for (let k = 0; k <= 20; k++) { const c = colourAt(picture, left + (x + (width * k) / 20) * scale, top + TAB_LINES[row] * scale); sum += (c[0] + c[1] + c[2]) / 3; n++; }
    return sum / n;
  });
  const order = light.map((_, i) => i).sort((a, b) => light[b] - light[a]);
  return { value: TABS[order[0]].name, reasons: light[order[0]] > 200 && light[order[0]] - light[order[1]] > 30 ? [] : ['open tab not clear'], details: light };
}

/** The filter button is white, and bright green when a filter is on. */
function readFilter(picture, top, grid, scale) {
  const lists = [[], [], []];
  for (let k = 0; k <= 60; k++) colourAt(picture, grid.left + (-8 + 4.4 * k) * scale, top - 73 * scale).forEach((v, c) => lists[c].push(v));
  const [, g, b] = lists.map((l) => l.sort((x, y) => x - y)[l.length >> 1]);
  return { value: g - b > 90, reasons: (g - b > 90 || g - b < 40) && g > 190 ? [] : ['filter button not clear'], details: g - b };
}

/** The number of pairs, in the pale shape on the dark bar. It is the number of filtered pairs when a filter is on. */
function readCount(picture, top, grid, scale, known) {
  const found = findCount(picture, top, grid, scale);
  if (!found) return { value: null, reasons: ['number of pairs not found'] };
  if (!known.count.length || !found.length) return { value: null, reasons: ['number of pairs not clear'] };
  const { marks } = readMarks(found.dark, found.places(found.length), scale, MARKS.count, known.count);
  return { value: marks.reduce((sum, d) => sum * 10 + d.value, 0), reasons: marks.every((d) => clear(d, LIMITS.count)) ? [] : ['number of pairs not clear'], details: marks };
}

/** Where the digits of the number are, and how many there are: the number is centred, and its digits evenly spaced. */
export function findCount(picture, top, grid, scale) {
  const shape = stretch(picture, (x) => [x, top + 4 * scale], grid.left, grid.left + 3 * grid.pitch, PALE);
  if (!shape || shape.length < 60 * scale) return null;
  const dark = darkened(picture, shape, top, scale), middle = (shape.from + shape.to + 1) / 2 - dark.x + DIGIT.left * scale;
  const left = (n, i) => middle + (i - n / 2) * DIGIT.pitch * scale;
  const places = (n) => Array.from({ length: n }, (_, i) => ({ x: left(n, i), y: DIGIT.top * scale }));
  // The number is as short as it can be, provided that nothing is written on either side of it.
  const length = [1, 2, 3, 4].find((n) => ink(dark, left(n, -1), scale) < 0.06 && ink(dark, left(n, n), scale) < 0.06) ?? 0;
  return { dark, places, length };
}

/** The pale shape alone, as white digits on black, so that they are compared like all the others. */
function darkened(picture, shape, top, scale) {
  const x = shape.from - Math.ceil(4 * scale), y = Math.round(top), width = shape.to - x + Math.ceil(4 * scale), height = Math.ceil(32 * scale);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const c = colourAt(picture, x + i, y + j), v = Math.max(0, Math.min(255, ((PALE[0] - c[0]) * 255) / (PALE[0] - BAR[0])));
    data.set([v, v, v, 255], (j * width + i) * 4);
  }
  return { x, y, width, height, data };
}
/** The share of a digit's place that is written on. */
function ink(dark, x, scale) {
  let sum = 0, n = 0;
  for (let j = Math.round(9 * scale); j < 24 * scale; j++) for (let i = Math.round(x + 1.5 * scale); i < x + 10.5 * scale; i++) { sum += i < 0 || i >= dark.width ? 0 : dark.data[(j * dark.width + i) * 4]; n++; }
  return sum / n / 255;
}
