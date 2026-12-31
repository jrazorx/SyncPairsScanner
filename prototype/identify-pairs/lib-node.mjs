// PROTOTYPE, throwaway. Helpers for the Node scripts: loading the private material, contact sheets, worker pool.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { CAPTURES, OUT, PRIVATE, REFERENCE } from './paths.mjs';
import { decodePng, encodePng } from './png.mjs';
import { AREAS } from './recognise.js';

// VARIANT=trainerCols,trainerRows,circleCols,circleRows,pentagonCols,pentagonRows tries other sampling grids.
const variant = process.env.VARIANT?.split(',').map(Number);
if (variant) ['trainer', 'circle', 'pentagon'].forEach((name, i) => Object.assign(AREAS[name], { cols: variant[i * 2], rows: variant[i * 2 + 1] }));
const REFERENCE_FILE = join(OUT, `reference${variant ? '-' + variant.join('-') : ''}.bin`);

mkdirSync(OUT, { recursive: true });

export const screenshotFiles = new Map(
  readdirSync(CAPTURES)
    .filter((name) => name.endsWith('.png'))
    .map((name) => [name.match(/_(\d{6})_/)[1], join(CAPTURES, name)]),
);
export const loadScreenshot = (time) => decodePng(readFileSync(screenshotFiles.get(time)));
export const loadTrainer = (file) => decodePng(readFileSync(join(REFERENCE, 'trainer', file)));
export const loadPokemon = (file) => decodePng(readFileSync(join(REFERENCE, 'pokemon', file)));
export const pairs = JSON.parse(readFileSync(join(REFERENCE, 'pairs.json'), 'utf8')).pairs;
export const pairByKey = new Map(pairs.map((pair) => [pair.key, pair]));

const verified = JSON.parse(readFileSync(join(PRIVATE, 'jra-verified-tiles.json'), 'utf8'));
/** Every verified tile of the three tabs. */
export const truth = Object.entries(verified).flatMap(([tab, tiles]) => tiles.map((tile) => ({ tab, ...tile })));

/**
 * One pair in three is used to set things up. The other two thirds only serve for the final measurement.
 * The split is by pair, not by tile, because the same drawing appears on the three tabs.
 */
export function isSetupPair(key) {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return hash % 3 === 0;
}

/** The file made by build-reference.mjs. */
/** SPARSE=1 reads the file that holds every point, the default one point in five. */
export const referenceFile = () => readFileSync(process.env.SPARSE === '1' ? join(OUT, 'reference-all-points.bin') : REFERENCE_FILE);
export const writeReferenceFile = (bytes) => writeFileSync(REFERENCE_FILE, bytes);

export function savePng(name, picture) {
  const path = join(OUT, name);
  writeFileSync(path, encodePng(picture));
  return path;
}

/** Puts pictures side by side on a grid, each one enlarged by `zoom` without smoothing. */
export function sheet(pictures, { columns, zoom = 1, gap = 4, background = [60, 60, 60] }) {
  const w = Math.max(...pictures.map((p) => p.width)) * zoom + gap;
  const h = Math.max(...pictures.map((p) => p.height)) * zoom + gap;
  const width = w * Math.min(columns, pictures.length) + gap;
  const height = h * Math.ceil(pictures.length / columns) + gap;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set([...background, 255], i * 4);
  pictures.forEach((p, index) => {
    const left = gap + (index % columns) * w;
    const top = gap + Math.floor(index / columns) * h;
    for (let y = 0; y < p.height * zoom; y++) {
      for (let x = 0; x < p.width * zoom; x++) {
        const s = (Math.floor(y / zoom) * p.width + Math.floor(x / zoom)) * 4;
        const d = ((top + y) * width + left + x) * 4;
        const a = p.data[s + 3] / 255;
        for (let c = 0; c < 3; c++) data[d + c] = p.data[s + c] * a + data[d + c] * (1 - a);
      }
    }
  });
  return { width, height, data };
}

export function crop(picture, x, y, width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let j = 0; j < height; j++) {
    if (y + j < 0 || y + j >= picture.height) continue;
    const from = ((y + j) * picture.width + x) * 4;
    data.set(picture.data.subarray(from, from + width * 4), j * width * 4);
  }
  return { width, height, data };
}

/** Runs `jobs` through several copies of the script `url`. Each copy answers with `serveJobs`. */
export async function runPool(url, jobs, { workers = Number(process.env.WORKERS ?? 6), data } = {}) {
  const results = new Array(jobs.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(workers, jobs.length) }, () => {
      const worker = new Worker(url, { workerData: { entry: url.href, data: data ?? null } });
      return new Promise((resolve, reject) => {
        let current;
        const give = () => {
          if (next >= jobs.length) return worker.terminate().then(resolve);
          current = next++;
          worker.postMessage(jobs[current]);
        };
        worker.on('message', (result) => {
          results[current] = result;
          give();
        });
        worker.on('error', reject);
        give();
      });
    }),
  );
  return results;
}

/** Answers the jobs of `runPool`, but only when `url` is the script the pool was started with, not an import. */
export function serveJobs(url, handler) {
  if (isMainThread || workerData.entry !== url) return;
  parentPort.on('message', async (job) => parentPort.postMessage(await handler(job, workerData.data)));
}
export { isMainThread };
