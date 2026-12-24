// PROTOTYPE, throwaway. Learns the known marks: an average picture of each digit and each star.
//
//   node build-marks.mjs
//
// Only the tiles of the setup pairs are used, one pair in three. It also keeps what SyncPairsTracker lists for each
// pair and that a reading can contradict: its first stars, whether it can be EX, its EX Role, its superawakening.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REFERENCE } from '../identify-pairs/paths.mjs';
import { CELL, alignGrid, findTiles, loadReference } from '../identify-pairs/recognise.js';
import { isMainThread, isSetupPair, loadFile, loadScreenshot, numbers, quantile, referenceFile, runPool, serveJobs, truth, writeMarks } from './lib-node.mjs';
import { ENERGY, MARKS, SHAPE, STAR_AT, brightness, difference, sampleMark } from './progress.js';
import { findCount, readScreen } from './screen.js';

const STEPS = [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9];
const digitOf = (level) => ((level - 1) % 5) + 1;

/** The marks of one tile, with what they are. `canBeEx` tells whether the tile has an EX star. */
function marksOf(tile, canBeEx) {
  const out = [{ set: 'level', value: digitOf(tile.syncLevel), u: MARKS.level.u, v: MARKS.level.v }];
  out.push({ set: 'star', value: tile.stars === 'EX' || tile.stars >= 5 ? 'lit' : 'unlit', u: STAR_AT[1], v: MARKS.star.v });
  if (canBeEx) out.push({ set: 'ex', value: tile.stars === 'EX' ? 'lit' : 'unlit', u: MARKS.ex.u, v: MARKS.ex.v });
  if (tile.tab === 'sync-grid' && tile.band.includes('/')) {
    const [used, cap] = tile.band.split('/'), layout = ENERGY[2 - used.length];
    [...used].forEach((d, i) => out.push({ set: 'digit', value: Number(d), u: layout.used[i], v: MARKS.digit.v }));
    [...cap].forEach((d, i) => out.push({ set: 'digit', value: Number(d), u: layout.cap[i], v: MARKS.digit.v }));
  }
  return out;
}

let reference;
serveJobs(import.meta.url, ({ screenshot, tiles }, { file, canBeEx }) => {
  reference ??= loadReference(file);
  const shot = loadScreenshot(screenshot), grid = alignGrid(shot, findTiles(shot, reference.layout), reference), scale = grid.pitch / CELL;
  return tiles.flatMap((tile) => {
    const near = grid.tiles.find((g) => Math.hypot(g.x - tile.x, g.y - tile.y) < 8);
    if (!near) return [];
    // Every place a mark may be at, so that the averages can be aligned without opening the screenshot again.
    const at = (m, area, dx, dy) => sampleMark(shot, near.x + (m.u + dx) * scale, near.y + (m.v + dy) * scale, scale, area);
    const marks = marksOf(tile, canBeEx.includes(tile.pair)).map((m) => ({ ...m, samples: MARKS[m.set].still ? [at(m, MARKS[m.set], 0, 0)] : STEPS.flatMap((dy) => STEPS.map((dx) => at(m, MARKS[m.set], dx, dy))) }));
    // The mark around the level's digit moves with it, up and down only.
    marks[0].swirl = tile.syncLevel > 5;
    marks[0].around = STEPS.map((dy) => { const rgb = at(SHAPE, SHAPE, 0, dy); return Uint8Array.from({ length: SHAPE.w * SHAPE.h }, (_, i) => brightness(rgb, i)); });
    return marks;
  });
});

/** The average of the samples, each one slid to where it fits the average best, and the values that never change. */
function average(list, limit) {
  const middle = (list[0].samples.length - 1) / 2, n = list[0].samples[0].length;
  let picks = list.map(() => middle), values, used;
  for (let round = 0; round < 4; round++) {
    const mean = new Float64Array(n), square = new Float64Array(n);
    list.forEach((m, k) => { const s = m.samples[picks[k]]; for (let i = 0; i < n; i++) { mean[i] += s[i] / list.length; square[i] += (s[i] * s[i]) / list.length; } });
    values = [...mean].map(Math.round);
    used = [...mean.keys()].filter((i) => Math.sqrt(Math.max(0, square[i] - mean[i] ** 2)) < limit);
    const all = { values, used };
    picks = list.map((m) => { let best = 0, low = Infinity; m.samples.forEach((s, k) => { const g = difference(s, all); if (g < low) { low = g; best = k; } }); return best; });
  }
  list.forEach((m, k) => (m.pick = picks[k]));
  return { values, used };
}

/** Where the border of the swirl is always dark, when the hexagon is always bright, and how bright each one is there. */
function border(levels) {
  const around = levels.map((m) => ({ swirl: m.swirl, light: m.around[Math.floor(m.pick / STEPS.length)] }));
  const [hexagons, swirls] = [false, true].map((swirl) => around.filter((a) => a.swirl === swirl).map((a) => a.light));
  const points = [...hexagons[0].keys()].filter((i) => Math.max(...swirls.map((l) => l[i])) < 135 && quantile(hexagons.map((l) => l[i]), 0.01) > 175);
  const usual = (list) => Math.round(quantile(list.map((l) => points.reduce((sum, i) => sum + l[i] / points.length, 0)), 0.5));
  console.log(`shape  ${hexagons.length} hexagons, ${swirls.length} swirls, ${points.length} points: ${usual(hexagons)} against ${usual(swirls)}`);
  return { points, hexagon: usual(hexagons), swirl: usual(swirls) };
}

/** The digits of the header, whose number is known. */
export function countMarks(picture, number) {
  const base = loadReference(referenceFile()), grid = alignGrid(picture, findTiles(picture, base.layout), base), scale = grid.pitch / CELL;
  const top = readScreen(picture, grid, { count: [] }).header, found = findCount(picture, top, grid, scale), text = String(number);
  if (found?.length !== text.length) throw new Error(`the header shows ${text}, but ${found?.length} digits were found`);
  return found.places(text.length).map(({ x, y }, i) => ({ value: Number(text[i]), samples: STEPS.flatMap((dy) => STEPS.map((dx) => sampleMark(found.dark, x + dx * scale, y + dy * scale, scale, MARKS.count))) }));
}

/** The header has another font. It is learned from one screenshot per number, since the same number is always drawn alike. */
export function learnCount(list) {
  const digits = list.flatMap(({ file, number, picture }) => countMarks(picture ?? loadFile(file), number));
  return [...Map.groupBy(digits, (m) => m.value)].sort((a, b) => a[0] - b[0]).map(([value, some]) => ({ value, ...average(some, 999), from: some.length }));
}

if (isMainThread && process.argv[1].endsWith('build-marks.mjs')) {
  const { tracker, pairs } = JSON.parse(readFileSync(join(REFERENCE, 'pairs.json'), 'utf8'));
  const response = await fetch(tracker);
  if (!response.ok) throw new Error(`pair list: ${response.status}`);
  const list = (await response.json()).SYNCPAIRS;
  if (list.length !== pairs.length) throw new Error('the pair list has changed');
  const facts = Object.fromEntries(pairs.map((p, i) => [p.key, { rarity: p.rarity, canBeEx: list[i].syncPairEXPose, roleEX: p.roleEX, superawakening: p.superawakening }]));

  const setup = truth.filter((t) => isSetupPair(t.pair) && !t.cutOff);
  const jobs = [...Map.groupBy(setup, (t) => t.screenshot)].map(([screenshot, tiles]) => ({ screenshot, tiles }));
  const canBeEx = pairs.map((p) => p.key).filter((key) => facts[key].canBeEx);
  const marks = (await runPool(new URL(import.meta.url), jobs, { data: { file: referenceFile(), canBeEx } })).flat();
  const known = { facts };
  for (const [set, all] of Map.groupBy(marks, (m) => m.set)) {
    const limit = MARKS[set].white ? 24 : 30; // levels, once aligned: the rest is background
    known[set] = [...Map.groupBy(all, (m) => m.value)].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([value, some]) => ({ value, ...average(some, limit), from: some.length }));
    console.log(set.padEnd(6), known[set].map((m) => `${m.value}: ${m.from} marks, ${m.used.length} of ${m.values.length} samples`).join('  |  '));
  }
  known.shape = border(marks.filter((m) => m.set === 'level'));
  known.count = learnCount(numbers());
  console.log('count ', known.count.map((m) => `${m.value}: ${m.from} marks`).join('  |  '));
  const { bytes, compressed } = writeMarks(known);
  console.log(`marks.json: ${(bytes / 1024).toFixed(0)} KB, ${(compressed / 1024).toFixed(0)} KB compressed`);
}
