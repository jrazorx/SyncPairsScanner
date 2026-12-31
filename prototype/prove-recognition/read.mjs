// PROTOTYPE, throwaway. Reads series of screenshots with one version of the reader and keeps the readings in private/issue-11/readings/<version>/.
//   node read.mjs <version name> [series...] [--change width=640 --change quality=14,noise=1] [--every 4]
//        CODE=<folder> reads with another copy of the reader, such as private/issue-15-points/prototype
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMainThread, runPool, serveJobs } from '../identify-pairs/lib-node.mjs';
import { DATA } from '../identify-pairs/paths.mjs';
import { change } from './change.mjs';
import { HOME, SERIES, pick } from './series.mjs';

const from = pathToFileURL(resolve(process.env.CODE ?? join(import.meta.dirname, '..')) + '/').href;
let tools;
const load = async ({ reference, marks }) => {
  const [r, png, p, s] = await Promise.all(['identify-pairs/recognise.js', 'identify-pairs/png.mjs', 'read-progress/progress.js', 'read-progress/scan.js'].map((f) => import(from + f)));
  return { ...png, readScreenshot: s.readScreenshot, reference: r.loadReference(reference), known: p.loadMarks(marks) };
};
const small = (v) => JSON.parse(JSON.stringify(v, (k, x) => (k === 'portrait' || k === 'sample' || k === 'samples' || k === 'gaps' || k === 'views' && Array.isArray(x) ? undefined : typeof x === 'number' ? Math.round(x * 1000) / 1000 : x)));
serveJobs(import.meta.url, async ({ path, how }, data) => {
  tools ??= await load(data);
  const full = tools.decodePng(readFileSync(path)), picture = how ? change(full, how) : full, t = performance.now(), shot = tools.readScreenshot(picture, tools.reference, tools.known), ms = performance.now() - t;
  for (const t of shot.tiles) t.read = { ...t.read, best: { t: t.read.best.t, p: t.read.best.p, roleFits: t.read.best.roleFits, typeFits: t.read.best.typeFits, distance: t.read.best.distance }, second: undefined };
  return { file: basename(path), size: [picture.width, picture.height], bytes: picture.bytes, factor: picture.width / full.width, ms, ...shot };
});
const short = (shot) => small({ ...shot, tiles: shot.tiles.map((x) => ({ ...x, read: { ...x.read, key: x.read.pair.key, pair: undefined } })) });
if (isMainThread) {
  const names = [], changes = []; let version, every = 1; const start = performance.now();
  for (let a = process.argv.slice(2), i = 0; i < a.length; i++) if (a[i] === '--change') changes.push(a[++i]); else if (a[i] === '--every') every = +a[++i]; else if (!version) version = a[i]; else names.push(a[i]);
  if (!changes.length) changes.push('');
  const data = { reference: readFileSync(join(DATA, 'prototype-identify-pairs', process.env.SPARSE === '1' ? 'reference-all-points.bin' : 'reference.bin')), marks: readFileSync(join(DATA, 'prototype-read-progress', process.env.MARKS ?? 'marks-fonts.json'), 'utf8') };
  const scan = await import(from + 'read-progress/scan.js'), own = { ...(await load(data)), facts: JSON.parse(data.marks).facts };
  // One pool for every series, so that the short ones do not wait for the long ones.
  const jobs = changes.flatMap((how) => pick(names).flatMap((name) => SERIES[name].files().filter((_, i) => i % every === 0).map((path) => ({ name, path, how }))));
  const shots = await runPool(new URL(import.meta.url), jobs, { data, workers: Number(process.env.WORKERS ?? Math.max(2, availableParallelism() - 1)) });
  for (const how of changes) {
    const out = join(HOME, 'readings', version + (how ? '@' + how : '')); mkdirSync(out, { recursive: true });
    for (const [name, list] of Object.entries(Object.groupBy(shots.filter((_, i) => jobs[i].how === how), (_, i) => jobs.filter((j) => j.how === how)[i].name))) {
      const short_ = list.map(short), seen = list.filter((s) => s.tiles.length), { lines, counts } = scan.gatherScan(seen, own.reference, own.facts); // the whole series as one scan
      writeFileSync(join(out, name.replace(':', '-') + '.json'), JSON.stringify({ shots: short_, scan: { counts, lines: lines.map((l) => ({ key: l.pair.key, reasons: l.reasons, values: small(l.values) })) } }));
    }
  }
  console.log(shots.length, 'screenshots', shots.reduce((n, s) => n + s.tiles.length, 0), 'tiles');
  console.log(((performance.now() - start) / 1000).toFixed(0), 's');
}
