// PROTOTYPE, throwaway. Reads series of screenshots with one version of the reader and keeps the readings in private/issue-11/readings/<version>/.
//   node read.mjs <version name> [series...]     CODE=<folder> reads with another copy of the reader, such as private/issue-15-points/prototype
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMainThread, runPool, serveJobs } from '../identify-pairs/lib-node.mjs';
import { DATA } from '../identify-pairs/paths.mjs';
import { HOME, SERIES, pick } from './series.mjs';

const from = pathToFileURL(resolve(process.env.CODE ?? join(import.meta.dirname, '..')) + '/').href;
let tools;
const load = async ({ reference, marks }) => {
  const [r, png, p, s] = await Promise.all(['identify-pairs/recognise.js', 'identify-pairs/png.mjs', 'read-progress/progress.js', 'read-progress/scan.js'].map((f) => import(from + f)));
  return { ...png, readScreenshot: s.readScreenshot, reference: r.loadReference(reference), known: p.loadMarks(marks) };
};
const small = (v) => JSON.parse(JSON.stringify(v, (k, x) => (k === 'portrait' || k === 'sample' || k === 'samples' || k === 'gaps' || k === 'views' && Array.isArray(x) ? undefined : typeof x === 'number' ? Math.round(x * 1000) / 1000 : x)));
serveJobs(import.meta.url, async ({ path }, data) => {
  tools ??= await load(data);
  const picture = tools.decodePng(readFileSync(path)), t = performance.now(), shot = tools.readScreenshot(picture, tools.reference, tools.known), ms = performance.now() - t;
  for (const t of shot.tiles) t.read = { ...t.read, best: { t: t.read.best.t, p: t.read.best.p, roleFits: t.read.best.roleFits, typeFits: t.read.best.typeFits, distance: t.read.best.distance }, second: undefined };
  return { file: basename(path), size: [picture.width, picture.height], ms, ...shot };
});
const short = (shot) => small({ ...shot, tiles: shot.tiles.map((x) => ({ ...x, read: { ...x.read, key: x.read.pair.key, pair: undefined } })) });
if (isMainThread) {
  const [version, ...names] = process.argv.slice(2), out = join(HOME, 'readings', version), start = performance.now();
  mkdirSync(out, { recursive: true });
  const data = { reference: readFileSync(join(DATA, 'prototype-identify-pairs', process.env.SPARSE === '1' ? 'reference-all-points.bin' : 'reference.bin')), marks: readFileSync(join(DATA, 'prototype-read-progress', process.env.MARKS ?? 'marks-fonts.json'), 'utf8') };
  const scan = await import(from + 'read-progress/scan.js'), own = { ...(await load(data)), facts: JSON.parse(data.marks).facts };
  // One pool for every series, so that the short ones do not wait for the long ones.
  const jobs = pick(names).flatMap((name) => SERIES[name].files().map((path) => ({ name, path }))), shots = await runPool(new URL(import.meta.url), jobs, { data, workers: Number(process.env.WORKERS ?? Math.max(2, availableParallelism() - 1)) });
  for (const [name, list] of Object.entries(Object.groupBy(shots, (_, i) => jobs[i].name))) {
    const shots = list.map(short), seen = list.filter((s) => s.tiles.length), { lines, counts } = scan.gatherScan(seen, own.reference, own.facts); // the whole series as one scan
    writeFileSync(join(out, name.replace(':', '-') + '.json'), JSON.stringify({ shots, scan: { counts, lines: lines.map((l) => ({ key: l.pair.key, reasons: l.reasons, values: small(l.values) })) } }));
  }
  console.log(shots.length, 'screenshots', shots.reduce((n, s) => n + s.tiles.length, 0), 'tiles');
  console.log(((performance.now() - start) / 1000).toFixed(0), 's');
}
