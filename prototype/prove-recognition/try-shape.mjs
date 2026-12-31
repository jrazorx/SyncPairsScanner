// PROTOTYPE, throwaway. Hexagon or swirl, by fitting each whole drawing faded towards white. On every whole tile of the open series.
import { readFileSync } from 'node:fs'; import { join } from 'node:path';
import { decodePng } from '../identify-pairs/png.mjs'; import { isMainThread, runPool, serveJobs } from '../identify-pairs/lib-node.mjs'; import { DATA } from '../identify-pairs/paths.mjs';
import { loadMarks, sampleMark, SHAPE } from '../read-progress/progress.js'; import { HOME, SERIES, pick } from './series.mjs';
let shape;
export function faded(rgb, { cells, rgb: drawn }) {
  // Each colour is the drawn one on its way to white: seen = drawn + t * (255 - drawn). One `t` for the whole mark, then what is left.
  let up = 0, down = 0; cells.forEach((c, i) => { for (let k = 0; k < 3; k++) { const d = drawn[i * 3 + k], w = 255 - d; up += w * (rgb[c * 3 + k] - d); down += w * w; } });
  const t = Math.max(0, Math.min(1, up / down)); let e = 0; cells.forEach((c, i) => { for (let k = 0; k < 3; k++) { const d = drawn[i * 3 + k]; e += Math.min(80, Math.abs(rgb[c * 3 + k] - d - t * (255 - d))) ** 2; } });
  return { t, gap: Math.sqrt(e / cells.length / 3) };
}
serveJobs(import.meta.url, ({ path, tiles, scale }, { marks }) => {
  shape ??= loadMarks(marks).shape; const picture = decodePng(readFileSync(path));
  return tiles.map(({ x, y, dx, dy, right }) => { const rgb = sampleMark(picture, x + (SHAPE.u + dx) * scale, y + (SHAPE.v + dy) * scale, scale, SHAPE), h = faded(rgb, shape.pictures.hexagon), s = faded(rgb, shape.pictures.swirl); return { right, h, s }; });
});
if (isMainThread) {
  const { order, boxes, answers } = JSON.parse(readFileSync(join(HOME, 'answers.json'), 'utf8')), data = { marks: readFileSync(join(DATA, 'prototype-read-progress', 'marks-fonts.json'), 'utf8') }, jobs = [];
  for (const name of pick(process.argv.slice(2)).filter((n) => answers[n])) { const shots = JSON.parse(readFileSync(join(HOME, 'readings', 'step-1', name.replace(':', '-') + '.json'), 'utf8')).shots, files = SERIES[name].files(), a = answers[name];
    shots.forEach((s, i) => { const w = a.shots[i]; jobs.push({ name, path: files[i], scale: s.pitch / 155.3, tiles: s.tiles.filter((t) => t.row >= 1 && t.row < 7).map((t) => ({ x: t.x, y: t.y, dx: t.progress.level.details.dx, dy: t.progress.level.details.dy, at: `${name} ${s.file} ${t.row}/${t.col}`, right: boxes[a.box][order[a.box][w.tab][(w.firstRow + t.row) * 4 + t.col]]?.level > 5 ? 'swirl' : 'hexagon' })) }); }); }
  const out = (await runPool(new URL(import.meta.url), jobs, { data, workers: 7 })).flatMap((l, i) => l.map((x, k) => ({ ...x, at: jobs[i].tiles[k].at })));
  const q = (l, p) => [...l].sort((a, b) => a - b)[Math.floor(p * (l.length - 1))]?.toFixed(2);
  for (const right of ['hexagon', 'swirl']) { const l = out.filter((x) => x.right === right), own = right[0], ratio = l.map((x) => (own === 'h' ? x.h.gap / x.s.gap : x.s.gap / x.h.gap)); console.log(right, l.length, 'tiles | own gap', q(l.map((x) => x[own].gap), 0.5), q(l.map((x) => x[own].gap), 0.99), q(l.map((x) => x[own].gap), 1), '| own gap / other gap', q(ratio, 0.5), q(ratio, 0.99), q(ratio, 1), '| faded', q(l.map((x) => x[own].t), 0.99), q(l.map((x) => x[own].t), 1));
    for (const x of l.map((x, i) => ({ ...x, ratio: ratio[i] })).sort((a, b) => b.ratio - a.ratio).slice(0, 7)) console.log('   ', x.at, 'ratio', x.ratio.toFixed(2), 'own', x[own].gap.toFixed(1), 'faded', x[own].t.toFixed(2)); }
}
