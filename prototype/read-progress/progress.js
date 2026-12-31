// PROTOTYPE, throwaway. The part worth keeping: what a tile says about the progress of its pair, and what the screen
// around the tiles says about the list. Pixels in, readings out. No DOM, no file, no network.
//
// It starts where `recognise.js` stops: the exact place of each tile, and the pair it shows. Lengths are the same as
// there: pixels of the first phone, measured from the corner of the tile's cell, and `scale` converts them.

// ---------------------------------------------------------------- Comparing a mark with the known ones

/**
 * Where the marks are on a tile, with one sample per unit, or one for `every` two units. The digits are compared by how
 * white they are, because they are the only pure white things around. The stars are compared by their colours.
 */
export const MARKS = {
  /** The part of the level's digit that no band covers. The digit is the same in the hexagon and in the swirl. */
  level: { u: 14, v: 105, w: 18, h: 14, white: true },
  /** One digit of the band. */
  digit: { v: 123, w: 12, h: 13, white: true },
  /** The two stars that are not always lit: the same drawing at two places. They are part of the tile's own picture. */
  star: { v: 24, w: 14, h: 14, every: 2, still: true },
  /** The letters of the EX star. */
  ex: { u: 47, v: 23, w: 26, h: 14, every: 2, still: true },
  /** One digit of the header. Its place comes from the header itself. */
  count: { w: 12, h: 20, white: true },
};
export const STAR_AT = [12.75, 27.5]; // the fourth star and the fifth one
/** Where the digits of `65/66` start, and those of `0/60`: the text is centred. */
export const ENERGY = [{ used: [51, 63], cap: [83.25, 95.25] }, { used: [57], cap: [77.25, 89.25] }];

/** For each cell along one side of a grid: the pixels under it, and the share of each one. */
function shares(from, step, count, size) {
  const most = Math.ceil(step) + 1, at = new Int32Array(count * most), share = new Float32Array(count * most);
  for (let i = 0, n = 0; i < count; i++) {
    const start = from + i * step, end = start + step;
    for (let k = 0, p = Math.floor(start); k < most; k++, p++, n++) {
      at[n] = Math.max(0, Math.min(size - 1, p));
      share[n] = Math.max(0, Math.min(p + 1, end) - Math.max(p, start)) / step;
    }
  }
  return { most, at, share };
}

/** The values of a rectangle of the picture, the average of each cell: how white it is, or its three colours. */
export function sampleMark({ data, width, height }, x, y, scale, { w, h, every = 1, white }) {
  const cols = w / every, rows = h / every, step = every * scale, X = shares(x, step, cols, width), Y = shares(y, step, rows, height);
  const out = new Float32Array(cols * rows * (white ? 1 : 3));
  for (let row = 0, n = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    let r = 0, g = 0, b = 0;
    for (let j = row * Y.most; j < (row + 1) * Y.most; j++) {
      if (!Y.share[j]) continue;
      for (let i = col * X.most; i < (col + 1) * X.most; i++) {
        const part = Y.share[j] * X.share[i], s = (Y.at[j] * width + X.at[i]) * 4;
        r += part * data[s]; g += part * data[s + 1]; b += part * data[s + 2];
      }
    }
    if (white) out[n++] = r < g ? (r < b ? r : b) : g < b ? g : b;
    else { out[n++] = r; out[n++] = g; out[n++] = b; }
  }
  return out;
}

/**
 * What is left between a sample and a known mark once brightness and contrast are matched: the usual difference, in
 * levels from 0 to 255. Only the samples that never change from tile to tile count: `used` lists them.
 */
export function difference(sample, { values, used }) {
  let s = 0, m = 0, ss = 0, mm = 0, sm = 0;
  const n = used.length;
  for (let k = 0; k < n; k++) { const i = used[k], a = sample[i], b = values[i]; s += a; m += b; ss += a * a; mm += b * b; sm += a * b; }
  const vs = ss - (s * s) / n, vm = mm - (m * m) / n, cov = sm - (s * m) / n;
  return cov > 0 ? Math.min(255, (Math.sqrt(Math.max(0, vs - (cov * cov) / vm) / n) * vm) / cov) : 255;
}

/** The file of the known marks, ready to be compared. `mask` tells quickly whether a sample is one of those `used`. */
export function loadMarks(text) {
  const known = JSON.parse(text);
  for (const set of Object.keys(MARKS)) known[set] = known[set].map((mark) => {
    const mask = new Uint8Array(mark.values.length);
    for (const i of mark.used) mask[i] = 1;
    return { ...mark, values: Float32Array.from(mark.values), used: Uint16Array.from(mark.used), mask };
  });
  // The other fonts of the game: the same object, with other digits at other places.
  const ready = (marks) => marks.map((mark) => { const mask = new Uint8Array(mark.values.length); for (const i of mark.used) mask[i] = 1; return { ...mark, values: Float32Array.from(mark.values), used: Uint16Array.from(mark.used), mask }; });
  known.headers = (known.counts ?? [{ name: 'latin', with: 'latin', pitch: 12.6, top: 6, left: -1.7, area: MARKS.count, marks: known.count }]).map((c) => ({ ...c, marks: c.marks[0].mask ? c.marks : ready(c.marks) }));
  known.name = 'latin'; known.limit = LIMITS.digit; known.areas = { level: MARKS.level, digit: MARKS.digit }; known.energy = ENERGY;
  known.sets = [known, ...(known.fonts ?? []).map((f) => ({ ...known, limit: LIMITS.hansDigit, ...f, level: ready(f.level), digit: ready(f.digit) }))];
  return known;
}

/** The set of digits that fits the levels of the tiles best. No word is read, and the language is never asked. */
export function chooseFont(picture, tiles, scale, known) {
  if (known.sets.length < 2) return known;
  const middle = (l) => l.sort((a, b) => a - b)[l.length >> 1];
  const gaps = known.sets.map((set) => middle(tiles.map(({ x, y }) => readMarks(picture, [{ x: x + set.areas.level.u * scale, y: y + set.areas.level.v * scale }], scale, set.areas.level, set.level).marks[0].gap)));
  return known.sets[gaps.indexOf(Math.min(...gaps))];
}

/**
 * Where a sample is on the way from another known mark to the closest one: 1 is the closest one itself, 0 the other one,
 * 0.5 halfway. What the two have in common does not count, nor does the noise that is on neither side.
 */
function sideOf(sample, { values: a, used }, { values: b, mask }) {
  let n = 0, s = 0, m = 0, mm = 0, sm = 0;
  for (const i of used) if (mask[i]) { n++; s += sample[i]; m += a[i]; mm += a[i] * a[i]; sm += sample[i] * a[i]; }
  const contrast = (sm - (s * m) / n) / (mm - (m * m) / n), light = (s - contrast * m) / n;
  let on = 0, all = 0;
  for (const i of used) if (mask[i]) { const way = a[i] - b[i]; on += ((sample[i] - light) / contrast - b[i]) * way; all += way * way; }
  return on / all;
}

/**
 * Reads marks that move together, such as the digits of one number. `places` gives the corner of each one, and `known`
 * the marks it may be. The game draws its texts on whole pixels, so they can be a fraction of a pixel away from their
 * usual place: all of them are slid together, one direction at a time, until they fit best, or well `enough`. When one of
 * them is further than `atMost`, sliding cannot help. `from` is where to start.
 * Returns the slide and, for each place, the closest known mark, how far it is, and on which side of the others.
 */
export function readMarks(picture, places, scale, area, known, { from = { dx: 0, dy: 0 }, steps = area.still ? [] : [0.4, 0.2], enough = 0, atMost = Infinity } = {}) {
  const tryAt = (dx, dy) => {
    const samples = places.map(({ x, y }) => sampleMark(picture, x + dx * scale, y + dy * scale, scale, area));
    const gaps = samples.map((sample) => known.map((mark) => difference(sample, mark)));
    return { dx, dy, samples, gaps, total: gaps.reduce((sum, list) => sum + Math.min(...list), 0) };
  };
  let best = tryAt(from.dx, from.dy);
  for (const step of steps) for (const [a, b] of [[0, step], [step, 0]]) for (const way of [1, -1]) {
    const worst = Math.max(...best.gaps.map((list) => Math.min(...list)));
    if (worst <= enough || worst > atMost) break;
    const next = tryAt(best.dx + a * way, best.dy + b * way);
    if (next.total < best.total) { best = next; break; }
  }
  const marks = best.gaps.map((gaps, k) => {
    const first = gaps.indexOf(Math.min(...gaps));
    let side = 1, rival = null;
    // A mark more than twice as far as the closest one can only be on the other side: no need to look.
    known.forEach((other, j) => { if (j === first || gaps[j] > 2 * gaps[first]) return; const at = sideOf(best.samples[k], known[first], other); if (at < side) { side = at; rival = other.value; } });
    return { value: known[first].value, gap: gaps[first], side, rival, gaps };
  });
  return { dx: best.dx, dy: best.dy, marks };
}

/**
 * How far a mark may be from the known one, in levels from 0 to 255, and how clearly it must be on its side of the
 * others. Colours: how far a colour may be from the known one. Set on the setup pairs only: see the measurements.
 */
export const LIMITS = { level: 42, digit: 20, hansDigit: 25, star: 60, ex: 60, count: 30, side: 0.6, colour: 60, blue: 0.06, outline: 1.15 };
export const clear = (mark, limit) => mark.gap <= limit && mark.side >= LIMITS.side;

// ---------------------------------------------------------------- Stars, move level, superawakening level

/** From 3 to 5, or EX. An EX star can also be missing: the pairs that cannot reach it have none. */
export function readStars(picture, x, y, scale, known) {
  const [four, five] = readMarks(picture, STAR_AT.map((u) => ({ x: x + u * scale, y: y + MARKS.star.v * scale })), scale, MARKS.star, known.star).marks;
  const [ex] = readMarks(picture, [{ x: x + MARKS.ex.u * scale, y: y + MARKS.ex.v * scale }], scale, MARKS.ex, known.ex).marks;
  const exStar = clear(ex, LIMITS.ex) ? ex.value : 'missing', reasons = [];
  if (!clear(four, LIMITS.star) || !clear(five, LIMITS.star)) reasons.push('stars not clear');
  // The stars are lit from left to right, and the EX star comes last.
  else if ((five.value === 'lit' && four.value !== 'lit') || (exStar === 'lit' && five.value !== 'lit')) reasons.push('impossible stars');
  const value = exStar === 'lit' ? 'EX' : 3 + (four.value === 'lit') + (five.value === 'lit');
  return { value, exStar, reasons, details: { four, five, ex } };
}

/** The mark that holds the level: a rainbow hexagon, or a blue swirl. */
export const SHAPE = { u: -2, v: 93, w: 45, h: 27 };
/** Around the digit, inside the mark. */
const INSIDE = Array.from({ length: SHAPE.w * SHAPE.h }, (_, i) => i).filter((i) => {
  const u = SHAPE.u + (i % SHAPE.w) + 0.5, v = SHAPE.v + Math.floor(i / SHAPE.w) + 0.5;
  return Math.hypot(u - 20.5, v - 113.5) < 17 && !(u > 13 && u < 33 && v > 104);
});
export const brightness = (rgb, i) => Math.max(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]);
/**
 * Hexagon or swirl, seen in two ways. The dark border of the swirl crosses parts that are always bright in the hexagon:
 * `swirl` goes from 0, bright as a hexagon, to 1, dark as this border. And the hexagon has warm colours, when the swirl
 * only has blues: `blue` is the share of blue minus the share of warm colours. The light that runs over the mark whitens
 * the colours, but it leaves the border alone.
 */
export function readShape(picture, x, y, scale, { points, hexagon, swirl, pictures }) {
  const rgb = sampleMark(picture, x + SHAPE.u * scale, y + SHAPE.v * scale, scale, SHAPE);
  let light = 0, blue = 0;
  for (const i of points) light += brightness(rgb, i) / points.length;
  for (const i of INSIDE) {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    if (b > 170 && b - r > 60) blue++;
    else if ((r > 170 && r - b > 40) || (r > 190 && r - g > 40)) blue--;
  }
  return { swirl: (hexagon - light) / (hexagon - swirl), blue: blue / INSIDE.length, outline: faded(rgb, pictures.swirl) / faded(rgb, pictures.hexagon) };
}
/**
 * How far a mark is from one of the two drawings, when a glint makes it paler. Each colour is then on its way from the drawn
 * one to white, by the same share for the whole mark. The outline of the swirl keeps its spikes, however pale it gets.
 */
function faded(rgb, { cells, rgb: drawn }) {
  let up = 0, down = 0, sum = 0;
  for (let i = 0; i < cells.length; i++) for (let c = 0; c < 3; c++) { const d = drawn[i * 3 + c], room = 255 - d; up += room * (rgb[cells[i] * 3 + c] - d); down += room * room; }
  const share = Math.max(0, Math.min(1, up / down));
  for (let i = 0; i < cells.length; i++) for (let c = 0; c < 3; c++) { const d = drawn[i * 3 + c]; sum += Math.min(80, Math.abs(rgb[cells[i] * 3 + c] - d - share * (255 - d))) ** 2; }
  return Math.sqrt(sum / cells.length / 3) + 1;
}

/** From 1 to 5 in the hexagon, from 6 to 10 in the swirl, as SyncPairsTracker counts. */
export function readLevel(picture, x, y, scale, known) {
  const { level } = known.areas, reasons = [];
  const { dx, dy, marks: [digit] } = readMarks(picture, [{ x: x + level.u * scale, y: y + level.v * scale }], scale, level, known.level, { enough: 0.2 * LIMITS.level });
  const shape = readShape(picture, x + dx * scale, y + dy * scale, scale, known.shape), pale = Math.abs(shape.swirl - 0.5) < LIMITS.side - 0.5 || shape.swirl > 0.5 !== shape.blue > LIMITS.blue, swirl = pale ? shape.outline < 1 : shape.swirl > 0.5;
  if (!clear(digit, LIMITS.level)) reasons.push('level digit not clear');
  // Colours that are not clear leave the decision to the outline. Clear ones must not go against it.
  if (pale ? Math.max(shape.outline, 1 / shape.outline) < LIMITS.outline : swirl !== shape.outline < 1) reasons.push('hexagon or swirl not clear');
  return { value: digit.value + (swirl ? 5 : 0), reasons, details: { digit, shape, dx, dy } };
}

// ---------------------------------------------------------------- The band

/** The foot of the band, below its text. Without a band, it is the background of the screen. */
const BAND = { u: 24, v: 134, w: 52, h: 4 };
const COLOURS = { blue: [73, 155, 189], red: [219, 107, 73], none: [226, 242, 242] };

/** Blue, red, or no band at all. No word is read: the same `MAX` means something else on each tab. */
export function readBand(picture, x, y, scale) {
  const rgb = sampleMark(picture, x + BAND.u * scale, y + BAND.v * scale, scale, BAND), n = rgb.length / 3;
  const usual = [0, 1, 2].map((c) => Float32Array.from({ length: n }, (_, i) => rgb[i * 3 + c]).sort()[n >> 1]);
  const gaps = Object.entries(COLOURS).map(([value, colour]) => ({ value, gap: Math.hypot(...usual.map((v, c) => v - colour[c])) })).sort((p, q) => p.gap - q.gap);
  return { value: gaps[0].value, reasons: gaps[0].gap <= LIMITS.colour ? [] : ['band colour not clear'], details: { gap: gaps[0].gap, next: gaps[1].gap } };
}

/**
 * The two numbers of `65/66`. Every digit is compared with the ten known ones, not only with those of the possible caps.
 * `from` is the slide of the level's digit: the texts of a tile move together.
 */
export function readEnergy(picture, x, y, scale, known, from) {
  const read = (layout) => {
    const places = [...layout.used, ...layout.cap].map((u) => ({ x: x + u * scale, y: y + known.areas.digit.v * scale }));
    const { marks } = readMarks(picture, places, scale, known.areas.digit, known.digit, { from, steps: [0.4, 0.2, 0.1], enough: 0.75 * known.limit, atMost: 8 * LIMITS.digit });
    return { layout, marks, worst: Math.max(...marks.map((d) => d.gap)) };
  };
  // Four digits are by far the most common. The other layout is only tried when they do not fit at all.
  let best = read(known.energy[0]);
  if (best.worst > known.limit) { const other = read(known.energy[1]); if (other.worst < best.worst) best = other; }
  const { layout, marks } = best;
  const number = (list) => list.reduce((n, d) => n * 10 + d.value, 0), digits = marks.slice(layout.used.length);
  const used = number(marks.slice(0, layout.used.length)), cap = number(digits), reasons = [];
  if (!digits.every((d) => clear(d, known.limit))) reasons.push('energy cap not clear');
  else if (!CAPS.includes(cap) || used > cap) reasons.push('impossible energy');
  return { value: cap, used, reasons, details: marks };
}
export const CAPS = [60, 62, 64, 66, 68, 70];

// ---------------------------------------------------------------- One tile

/**
 * Everything a tile shows, apart from its pair. `tab` is the open tab, `ex-role` or `sync-grid`: the same band means
 * something else on each one. What a tab does not show is left out, never guessed.
 */
export function readProgress(picture, x, y, scale, known, tab) {
  const out = { stars: readStars(picture, x, y, scale, known), level: readLevel(picture, x, y, scale, known) };
  if (tab !== 'ex-role' && tab !== 'sync-grid') return out;
  const { value: colour, reasons, details } = readBand(picture, x, y, scale), band = { value: colour, ...details };
  if (tab === 'ex-role') out.exRole = { value: { blue: 'locked', red: 'unlocked', none: 'none' }[colour], reasons, band };
  else if (colour !== 'blue') out.cap = { value: colour === 'red' ? 70 : 'none', max: colour === 'red', reasons, band };
  else {
    const energy = readEnergy(picture, x, y, scale, known, out.level.details);
    out.cap = { ...energy, reasons: [...reasons, ...energy.reasons], band };
  }
  return out;
}

/**
 * What cannot be true together, given what SyncPairsTracker lists for the pair. Each entry names the value that
 * becomes doubtful, and why.
 */
export function contradictions({ stars, level, exRole, cap }, pair) {
  const out = [], say = (name, why) => out.push([name, why]);
  const count = stars.value === 'EX' ? 6 : stars.value;
  if (count < pair.rarity) say('stars', 'fewer stars than the pair starts with');
  if (stars.value === 'EX' && !pair.canBeEx) say('stars', 'this pair has no EX');
  if ((stars.exStar === 'missing') === pair.canBeEx) say('stars', pair.canBeEx ? 'the EX star is missing' : 'an EX star on a pair that has none');
  if (level.value > 5 && !pair.superawakening) say('level', 'this pair has no superawakening');
  if (exRole) {
    if ((exRole.value === 'none') !== !pair.roleEX) say('exRole', pair.roleEX ? 'this pair has an EX Role in the list' : 'this pair has no EX Role in the list');
    if (exRole.value === 'unlocked' && stars.value !== 'EX') say('exRole', 'unlocked below EX');
  }
  if (cap && typeof cap.value === 'number' && cap.value > Math.min(70, 60 + 2 * level.value)) say('cap', 'more energy than the move level allows');
  return out;
}
