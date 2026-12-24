// PROTOTYPE, throwaway. The part worth keeping: from one screenshot to its readings, then from all the screenshots of a
// scan to one line per pair. The page's Workers and the Node scripts both run this.
import { CELL, alignGrid, findTiles, gather, readTile, rowInList } from '../identify-pairs/recognise.js';
import { contradictions, readProgress } from './progress.js';
import { readScreen } from './screen.js';

/** One screenshot. `lap`, when given, is called after each step, to time them. */
export function readScreenshot(picture, reference, known, lap = () => {}) {
  const found = findTiles(picture, reference.layout);
  lap('find');
  if (found.tiles.length < 3) return { screen: { missing: ['tiles'] }, tiles: [] };
  const grid = alignGrid(picture, found, reference), scale = grid.pitch / CELL;
  lap('align');
  const screen = readScreen(picture, grid, known);
  lap('screen');
  const pairs = grid.tiles.map((t) => readTile(picture, t.x, t.y, scale, reference));
  lap('pairs');
  const tiles = grid.tiles.map(({ row, col, x, y }, i) => ({ row, col, x, y, read: pairs[i], progress: readProgress(picture, x, y, scale, known, screen.tab.value) }));
  lap('progress');
  return { width: picture.width, height: picture.height, pitch: grid.pitch, left: grid.left, top: grid.top, screen, tiles };
}

/** The number of pairs of a tab: what most of its screenshots show. */
export function countOf(shots) {
  const votes = new Map();
  for (const { screen: { count } } of shots) if (count?.value && !count.reasons.length) votes.set(count.value, (votes.get(count.value) ?? 0) + 1);
  return [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

const NAMES = ['stars', 'level', 'exRole', 'cap'];
/** The higher, the further. */
const height = (name, value) => (name === 'stars' ? (value === 'EX' ? 6 : value) : name === 'exRole' ? ['none', 'locked', 'unlocked'].indexOf(value) : value === 'none' ? 0 : value);
function groupBy(list, get) {
  const groups = new Map();
  for (const item of list) { const key = get(item); groups.has(key) ? groups.get(key).push(item) : groups.set(key, [item]); }
  return groups;
}

/** One value of a pair, from every tile that shows it. */
export function agree(name, views) {
  // A clear view speaks before one that is not. When two clear views disagree, the higher value is offered, since
  // progress never goes down in the game, and it is a doubt.
  const clear = views.filter((v) => !v.reasons.length), speak = clear.length ? clear : views;
  const best = speak.reduce((a, b) => (height(name, b.value) > height(name, a.value) ? b : a)), same = speak.every((v) => v.value === best.value);
  return { ...best, reasons: [...best.reasons, ...(same ? [] : ['two views disagree'])], views: views.length };
}

/**
 * All the screenshots of a scan, both tabs together. Returns one line per pair: each value and the reasons to doubt it,
 * and the number of pairs that each tab announces. `facts` is what SyncPairsTracker lists for each pair.
 */
export function gatherScan(shots, reference, facts) {
  const pairs = new Map(), counts = {};
  for (const [tab, list] of groupBy(shots.filter((s) => s.tiles.length), (s) => s.screen.tab.value)) {
    const total = countOf(list), tiles = [];
    for (const s of list) for (const t of s.tiles) {
      const place = total && s.screen.list && s.screen.scrollBar ? Math.round(rowInList(t.y, s.screen.scrollBar, s.pitch, total, s.screen.list)) * 4 + t.col : null;
      tiles.push({ ...t.read, place: place ?? `?${tiles.length}`, progress: t.progress });
    }
    const byPlace = groupBy(tiles, (t) => t.place), entries = gather(tiles, reference);
    counts[tab] = { announced: total, seen: entries.length };
    for (const entry of entries) {
      const line = pairs.get(entry.pair.key) ?? { pair: entry.pair, reasons: [], views: [] };
      if (!entry.sure) line.reasons.push(...entry.reasons);
      for (const t of byPlace.get(entry.place)) line.views.push({ tab, ...t.progress });
      pairs.set(entry.pair.key, line);
    }
  }
  for (const line of pairs.values()) {
    line.values = {};
    for (const name of NAMES) {
      const views = line.views.map((v) => v[name]).filter(Boolean);
      if (views.length) line.values[name] = agree(name, views);
    }
    for (const [name, why] of contradictions(line.values, facts[line.pair.key])) line.values[name].reasons.push(why);
  }
  return { lines: [...pairs.values()], counts };
}
