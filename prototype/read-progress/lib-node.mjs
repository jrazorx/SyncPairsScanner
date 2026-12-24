// PROTOTYPE, throwaway. Helpers for the Node scripts, on top of those of `identify-pairs`.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { CAPTURES, PRIVATE } from '../identify-pairs/paths.mjs';
import { decodePng } from '../identify-pairs/png.mjs';
import { loadScreenshot, screenshotFiles, truth } from '../identify-pairs/lib-node.mjs';

export { isMainThread, isSetupPair, loadScreenshot, referenceFile, runPool, savePng, serveJobs, sheet, crop, screenshotFiles } from '../identify-pairs/lib-node.mjs';
export { truthOf } from '../identify-pairs/read-all.mjs';

export const OUT = join(PRIVATE, 'prototype-read-progress');
mkdirSync(OUT, { recursive: true });

/** The known marks, made by build-marks.mjs. They are cut from the private screenshots, so they stay out of the repository. */
const MARKS_FILE = join(OUT, 'marks.json');
export const marksText = () => readFileSync(MARKS_FILE, 'utf8');
export function writeMarks(marks) {
  const text = JSON.stringify(marks);
  writeFileSync(MARKS_FILE, text);
  return { bytes: text.length, compressed: gzipSync(text, { level: 9 }).length };
}

/** The screenshots with a filter on: only their header, tab and filter button are known, not their tiles. */
const FILTERED = join(CAPTURES, 'filter-on');
export const filteredFiles = readdirSync(FILTERED).filter((name) => name.endsWith('.png')).map((name) => join(FILTERED, name));
export const loadFile = (path) => decodePng(readFileSync(path));

export const screenshots = [...screenshotFiles.keys()].sort();
/** The number of pairs that every screenshot without a filter shows. */
export const TOTAL = Math.max(...truth.map((t) => t.tile));
/** The number that each filtered screenshot shows, read by eye: `counts.json`, a file name and its number per line. */
const counts = JSON.parse(readFileSync(join(OUT, 'counts.json'), 'utf8'));
/** One screenshot per number seen in the header, and that number. */
export const numbers = () => [{ picture: loadScreenshot(screenshots[0]), number: TOTAL }, ...filteredFiles.filter((file) => counts[basename(file)]).map((file) => ({ file, number: counts[basename(file)] }))];

export const tabOf = new Map(truth.map((t) => [t.screenshot, { 'role-ex': 'ex-role' }[t.tab] ?? t.tab]));
export { truth };

/** What a tile shows, in the words of progress.js. */
export function expected(tile) {
  const out = { stars: tile.stars, level: tile.syncLevel };
  if (tile.tab === 'role-ex') out.exRole = tile.band === 'dimmed' ? 'none' : tile.band;
  if (tile.tab === 'sync-grid') out.cap = tile.band === 'MAX' ? 70 : tile.band === 'none' ? 'none' : Number(tile.band.split('/')[1]);
  return out;
}

export const quantile = (list, p) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(p * (s.length - 1))] : NaN; };
