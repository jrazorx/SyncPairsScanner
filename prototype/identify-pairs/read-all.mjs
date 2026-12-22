// PROTOTYPE, throwaway. Reads the 61 screenshots in Node and gives back every tile with what it really shows.
import { CELL, alignGrid, findTiles, loadReference, readScrollBar, rowInList, scoreTile } from './recognise.js';
import { isMainThread, loadScreenshot, referenceFile, runPool, serveJobs, truth } from './lib-node.mjs';

export const VIEW = { top: 206, bottom: 1190 };
/** Measured on this phone for "Which game screens does the scanner ask for and accept?". */
export const SCREEN = { trackTop: 206, trackBottom: 1190, firstRow: 222 };
/** The number of pairs in the header. Reading it belongs to the ticket about the marks, so it is taken from the verified file. */
export const TOTAL = Math.max(...truth.map((t) => t.tile));

const byTab = Map.groupBy(truth, (t) => t.tab);
const atPlace = new Map([...byTab].map(([tab, tiles]) => [tab, new Map(tiles.map((t) => [t.row * 4 + t.col, t]))]));
export const byShot = Map.groupBy(truth, (t) => t.screenshot);

/** What the tile at (x, y) really shows, from the rows that were read by eye on the same screenshot. */
export function truthOf(screenshot, x, y, pitch = CELL) {
  const known = byShot.get(screenshot)[0];
  const row = known.row + Math.round((y - known.y) / pitch), col = known.col + Math.round((x - known.x) / pitch);
  const top = known.y + (row - known.row) * CELL;
  return { tile: atPlace.get(known.tab).get(row * 4 + col), whole: top - 3 >= VIEW.top && top + 137 <= VIEW.bottom, top };
}

let reference;
serveJobs(import.meta.url, (job, file) => {
  reference ??= loadReference(file);
  const shot = loadScreenshot(job.screenshot);
  const t0 = performance.now();
  const found = findTiles(shot, reference.layout);
  const t1 = performance.now();
  const grid = alignGrid(shot, found, reference);
  const t2 = performance.now();
  const scale = grid.pitch / CELL;
  const tiles = grid.tiles.map((t) => ({ ...t, scores: scoreTile(shot, t.x, t.y, scale, reference) }));
  const t3 = performance.now();
  const bar = readScrollBar(shot, grid);
  for (const t of tiles) t.rowInList = rowInList(t.y, bar, grid.pitch, TOTAL, SCREEN);
  return { bar, screenshot: job.screenshot, pitch: grid.pitch, left: grid.left, top: grid.top, anchors: grid.anchors, tiles, ms: { find: t1 - t0, align: t2 - t1, read: t3 - t2 } };
});

export async function readAll(shots = [...byShot.keys()]) {
  return runPool(new URL(import.meta.url), shots.map((screenshot) => ({ screenshot })), { data: referenceFile() });
}
export { isMainThread };
