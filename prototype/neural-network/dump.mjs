// PROTOTYPE, throwaway. Cuts every tile once, so that each technique sees the same pictures. Writes into private/issue-17/dump/<name>/.
//   node dump.mjs refs                                    the reference pictures, sampled like the tiles
//   node dump.mjs drawn [--change ...]                    every look of every pair, drawn with the game's portraits
//   node dump.mjs real [series...] [--every 5] [--change width=720,quality=20] [--change gamma=0.8]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMainThread, loadPokemon, loadTrainer, pairs, runPool, serveJobs } from '../identify-pairs/lib-node.mjs';
import { DATA, PRIVATE } from '../identify-pairs/paths.mjs';
import { decodePng } from '../identify-pairs/png.mjs';
import { AREAS, CELL, PLACES, loadReference, ringColour, sampleGrid, scoreTile } from '../identify-pairs/recognise.js';
import { loadMarks } from '../read-progress/progress.js';
import { readScreenshot } from '../read-progress/scan.js';
import { change } from '../prove-recognition/change.mjs';
import { HOME as ISSUE11, SERIES, pick } from '../prove-recognition/series.mjs';

export const OUT = join(PRIVATE, 'issue-17', 'dump'), SIZES = { trainer: 128, circle: 48, pentagon: 48 };
const ref = (every) => readFileSync(join(DATA, 'prototype-identify-pairs', every === 1 ? 'reference-all-points.bin' : 'reference.bin'));
const WORK = pathToFileURL(join(PRIVATE, 'issue-14', 'work') + '/').href;

/** The whole place of a picture on a tile, `n` by `n`, as RGB bytes. */
function cut(picture, x, y, scale, name) {
  const p = PLACES[name], n = SIZES[name], rgb = new Float32Array(n * n * 3);
  sampleGrid(picture, x + p.dx * scale, y + p.dy * scale, p.side * scale, p.side * scale, n, n, rgb);
  return Uint8Array.from(rgb, Math.round);
}
function harder(picture, how) {
  const gamma = how.match(/gamma=([\d.]+)/)?.[1], rest = how.split(',').filter((x) => x && !x.startsWith('gamma')).join(',');
  const out = rest ? change(picture, rest) : { ...picture, data: new Uint8ClampedArray(picture.data) };
  if (gamma) { const table = Uint8ClampedArray.from({ length: 256 }, (_, i) => 255 * (i / 255) ** (1 / gamma)); for (let i = 0; i < out.data.length; i++) if (i % 4 < 3) out.data[i] = table[out.data[i]]; }
  return out;
}
let tools, drawn;
serveJobs(import.meta.url, async (job) => {
  if (job.refs) {
    const load = job.folder === 'trainer' ? loadTrainer : loadPokemon;
    return job.refs.map((file) => job.names.map((name) => { const p = PLACES[name], n = SIZES[name], rgb = new Float32Array(n * n * 3), a = new Float32Array(n * n); sampleGrid(load(file), 0, 0, 128, 128, n, n, rgb, a); const out = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(rgb[i * 3 + c]); out[i * 4 + 3] = Math.round(a[i] * 255); } return out; }));
  }
  tools ??= { reference: loadReference(ref()), known: loadMarks(readFileSync(join(DATA, 'prototype-read-progress', 'marks-fonts.json'), 'utf8')) };
  let full, right;
  if (job.from !== undefined) {
    if (!drawn) { const [box, draw, portraits] = await Promise.all(['box', 'draw', 'portraits'].map((f) => import(WORK + f + '.mjs'))); draw.pictures.trainer = portraits.trainer; draw.pictures.pokemon = portraits.pokemon; drawn = { ...box, ...draw }; drawn.looks = looksOf(drawn.makeBox(5)); }
    const part = drawn.looks.slice(job.from, job.from + 24), { picture, seen } = drawn.drawScreen({ width: 720, height: 1560, tab: 'ex-role', count: part.length, first: 0, tiles: drawn.shown(part, 'ex-role') }, drawn.raw, drawn.known);
    full = picture; right = (t, f) => seen.find((s) => Math.hypot(s.x * f - t.x, s.y * f - t.y) < 12 * f)?.t.pair.key;
  } else {
    full = decodePng(readFileSync(job.path));
    right = (t, f, pitch) => { const row = Math.round((t.y - job.y * f) / (job.pitch * f)); return job.list[(job.firstRow + row) * 4 + t.col]; };
  }
  const picture = job.how ? harder(full, job.how) : full, f = picture.width / full.width, shot = readScreenshot(picture, tools.reference, tools.known);
  const scale = shot.pitch / CELL, tiles = [], parts = { trainer: [], circle: [], pentagon: [], gt: [], gc: [], gp: [], roles: [], ring: [] };
  for (const t of shot.tiles) {
    const key = right(t, f); if (!key) continue;
    const s = scoreTile(picture, t.x, t.y, scale, tools.reference), r = t.read;
    tiles.push({ key, read: r.pair.key, sure: r.sure, reasons: r.reasons });
    for (const name of ['trainer', 'circle', 'pentagon']) parts[name].push(cut(picture, t.x, t.y, scale, name));
    parts.gt.push(s.trainer.gaps); parts.gc.push(s.circle.gaps); parts.gp.push(s.pentagon.gaps); parts.roles.push(s.role.scores); parts.ring.push(Float32Array.from(s.ring));
  }
  for (const [name, list] of Object.entries(parts)) writeFileSync(join(job.out, `${job.id}.${name}`), Buffer.concat(list.map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))));
  return { id: job.id, file: job.path && basename(job.path), name: job.name, bytes: picture.bytes, whole: shot.tiles.length, tiles };
});
const looksOf = (box) => box.flatMap((t) => (t.pair.looks.length ? t.pair.looks.map((look, i) => ({ ...t, look, picture: t.pair.pokemon[Math.min(i, t.pair.pokemon.length - 1)] })) : [t]));

if (isMainThread) {
  const [what, ...rest] = process.argv.slice(2), names = [], changes = []; let every = 1; const start = performance.now();
  for (let i = 0; i < rest.length; i++) if (rest[i] === '--change') changes.push(rest[++i]); else if (rest[i] === '--every') every = +rest[++i]; else names.push(rest[i]);
  if (!changes.length) changes.push('');
  const url = new URL(import.meta.url), workers = Number(process.env.WORKERS ?? 6);
  if (what === 'refs') {
    mkdirSync(OUT, { recursive: true });
    const trainers = [...new Set(pairs.flatMap((p) => p.looks.map((l) => l.file)))], pokemon = [...new Set(pairs.flatMap((p) => p.pokemon.map((l) => l.file)))], chunks = (l) => Array.from({ length: Math.ceil(l.length / 100) }, (_, i) => l.slice(i * 100, i * 100 + 100));
    const t = (await runPool(url, chunks(trainers).map((refs) => ({ refs, folder: 'trainer', names: ['trainer'] })), { workers })).flat(), p = (await runPool(url, chunks(pokemon).map((refs) => ({ refs, folder: 'pokemon', names: ['circle', 'pentagon'] })), { workers })).flat();
    writeFileSync(join(OUT, 'refs.trainer'), Buffer.concat(t.map((x) => x[0]))); writeFileSync(join(OUT, 'refs.circle'), Buffer.concat(p.map((x) => x[0]))); writeFileSync(join(OUT, 'refs.pentagon'), Buffer.concat(p.map((x) => x[1])));
    const r = loadReference(ref()), mask = (name) => { const a = AREAS[name], p = PLACES[name], n = SIZES[name]; return Array.from({ length: n * n }, (_, i) => { const u = p.dx + (((i % n) + 0.5) * p.side) / n, v = p.dy + ((Math.floor(i / n) + 0.5) * p.side) / n; return +(u >= a.x && u < a.x + a.width && v >= a.y && v < a.y + a.height && a.visible(u, v)); }); };
    writeFileSync(join(OUT, 'refs.json'), JSON.stringify({ trainers, pokemon, pairs: pairs.map((p, i) => ({ ...r.pairs[i], tera: p.tera, rarity: p.rarity })), pentagonOf: [...r.pentagonOf], roles: r.roles, types: r.types, masks: Object.fromEntries(Object.keys(SIZES).map((n) => [n, mask(n)])) }));
  } else {
    const { order, answers } = JSON.parse(readFileSync(join(ISSUE11, 'answers.json'), 'utf8')), jobs = [];
    for (const how of changes) {
      const out = join(OUT, what + (how ? '@' + how : '')); mkdirSync(out, { recursive: true }); let id = 0;
      if (what === 'drawn') for (let from = 0; from < looksOf(JSON.parse(JSON.stringify(loadReference(ref()).pairs)).map((pair) => ({ pair }))).length; from += 24) jobs.push({ from, how, out, id: id++ });
      else for (const name of names.length ? pick(names) : [...pick([]).filter((n) => answers[n]), 'iphone']) { const a = answers[name], files = SERIES[name].files(); a.shots.forEach((w, i) => { if (i % every) return; jobs.push({ path: files.find((f) => basename(f) === w.file) ?? files[i], name, how, out, id: id++, y: w.y, firstRow: w.firstRow, pitch: a.pitch, list: order[a.box][w.tab] }); }); }
    }
    const done = await runPool(url, jobs, { workers });
    for (const out of new Set(jobs.map((j) => j.out))) { const list = done.filter((_, i) => jobs[i].out === out); writeFileSync(join(out, 'tiles.json'), JSON.stringify(list)); const t = list.flatMap((l) => l.tiles); console.log(basename(out), list.length, 'pictures', t.length, 'tiles of', list.reduce((n, l) => n + l.whole, 0), '| read wrong', t.filter((x) => x.read !== x.key).length, 'silent', t.filter((x) => x.read !== x.key && x.sure).length, 'doubtful', t.filter((x) => !x.sure).length, '| mean bytes', Math.round(list.reduce((n, l) => n + (l.bytes ?? 0), 0) / list.length)); }
  }
  console.log(((performance.now() - start) / 1000).toFixed(0), 's');
}
