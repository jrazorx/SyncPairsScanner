// PROTOTYPE, throwaway. The hardest case for the pairs: the role icon hidden, on every tile of the pairs that share a trainer and a Pokemon with
// another one. With the points as they are, then with points added for each of these couples. `BLIND=1` also hides every point that sees a difference.
import { readFileSync } from 'node:fs'; import { join } from 'node:path';
import { decodePng } from '../identify-pairs/png.mjs'; import { isMainThread, runPool, serveJobs } from '../identify-pairs/lib-node.mjs'; import { DATA, REFERENCE } from '../identify-pairs/paths.mjs';
import { AREAS, loadReference, readTile, visibleCells } from '../identify-pairs/recognise.js'; import { HOME, SERIES, pick } from './series.mjs';
let ref;
serveJobs(import.meta.url, ({ path, scale, tiles }, { file, extra }) => {
  ref ??= { ...loadReference(file), hideRole: true, extra: extra && new Map(extra.map((e) => [`${e.pictures[0]},${e.pictures[1]}`, { ...e, cells: Uint16Array.from(e.cells) }])) };
  const picture = decodePng(readFileSync(path)); return tiles.map((t) => { const r = readTile(picture, t.x, t.y, scale, ref); return { key: r.pair.key, sure: r.sure, reasons: r.reasons, direct: r.direct }; });
});
/** Up to 12 points where two pictures differ most, taken from every point of the trainer's picture. */
export function addPoints(couples, count = 12) {
  const b = readFileSync(join(DATA, 'prototype-identify-pairs', 'reference-all-points.bin')), n = b.readUInt32BE(0), header = JSON.parse(b.subarray(4, 4 + n)); let at = 4 + n; const blocks = {}; for (const x of header.blocks) { blocks[x.name] = b.subarray(at, at + x.bytes); at += x.bytes; }
  const area = AREAS.trainer, all = []; for (let row = 0; row < area.rows; row++) for (let col = 0; col < area.cols; col++) if (area.visible(area.x + ((col + 0.5) * area.width) / area.cols, area.y + ((row + 0.5) * area.height) / area.rows)) all.push(row * area.cols + col);
  const N = all.length, few = new Set(visibleCells(area)), rgb = blocks.trainer, ok = blocks.trainerOpaque;
  return couples.map(([p, q]) => { const best = all.map((cell, i) => ({ cell, i, d: few.has(cell) || !ok[p * N + i] || !ok[q * N + i] ? 0 : Math.hypot(...[0, 1, 2].map((c) => rgb[(p * N + i) * 3 + c] - rgb[(q * N + i) * 3 + c])) })).filter((x) => x.d > 12).sort((x, y) => y.d - x.d).slice(0, count).sort((x, y) => x.i - y.i), of = (r) => best.flatMap(({ i }) => [0, 1, 2].map((c) => rgb[(r * N + i) * 3 + c])); return { pictures: [p, q], cells: best.map((x) => x.cell), a: of(p), b: of(q) }; });
}
if (isMainThread) {
  const file = readFileSync(join(DATA, 'prototype-identify-pairs', 'reference.bin')), reference = loadReference(file), { pairs } = JSON.parse(readFileSync(join(REFERENCE, 'pairs.json'), 'utf8')), byKey = new Map(reference.pairs.map((p) => [p.key, p]));
  const ch = (x) => new Set(x.looks.map((l) => l.file.slice(0, 6))), pk = (x) => new Set(x.pokemon.map((l) => l.file)), couples = [];
  for (let i = 0; i < pairs.length; i++) for (let j = i + 1; j < pairs.length; j++) { const a = pairs[i], c = pairs[j]; if (a.looks.length && c.looks.length && [...ch(a)].some((k) => ch(c).has(k)) && [...pk(a)].some((f) => pk(c).has(f))) couples.push([byKey.get(a.key), byKey.get(c.key)]); }
  const wanted = new Set(couples.flat().map((p) => p.key)), extra = addPoints(couples.flatMap(([a, c]) => a.looks.flatMap((p) => c.looks.map((q) => [Math.min(p, q), Math.max(p, q)])))), jobs = [];
  const { order, answers } = JSON.parse(readFileSync(join(HOME, 'answers.json'), 'utf8'));
  for (const name of pick(process.argv.slice(2)).filter((n) => answers[n])) { const { shots } = JSON.parse(readFileSync(join(HOME, 'readings', 'step-5', name.replace(':', '-') + '.json'), 'utf8')), files = SERIES[name].files(), a = answers[name];
    shots.forEach((s, i) => { const w = a.shots[i], tiles = s.tiles.map((t) => ({ x: t.x, y: t.y, right: order[a.box][w.tab][(w.firstRow + t.row) * 4 + t.col] })).filter((t) => wanted.has(t.right)); if (tiles.length) jobs.push({ path: files[i], scale: s.pitch / 155.3, tiles }); }); }
  for (const [title, data] of [['one point in five', { file }], ['with the added points', { file, extra }]]) {
    const out = (await runPool(new URL(import.meta.url), jobs, { data, workers: 7 })).flatMap((l, i) => l.map((r, k) => ({ ...r, right: jobs[i].tiles[k].right })));
    const direct = out.filter((r) => r.direct), worst = Math.max(...direct.map((r) => Math.max(...r.direct)));
    console.log(`${title}: ${couples.length} couples, ${out.length} tiles of them, wrong ${out.filter((r) => r.key !== r.right).length}, of which without a flag ${out.filter((r) => r.key !== r.right && r.sure).length}, doubtful ${out.filter((r) => !r.sure).length} | settled directly ${direct.length}, worst place ${worst.toFixed(2)} (0 is the right one, 1 the other)`);
  }
  console.log(`added points: ${extra.reduce((n, e) => n + e.cells.length, 0)} for ${extra.length} couples of pictures`);
}
