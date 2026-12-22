// PROTOTYPE, throwaway. Finds where the game draws the trainer and the Pokemon inside a tile.
//
//   node explore-geometry.mjs
//
// For tiles whose pair is known, slides and resizes the right reference image until it matches best.
// Only the setup pairs are used.
import { isMainThread, isSetupPair, loadPokemon, loadScreenshot, loadTrainer, pairByKey, runPool, serveJobs, truth } from './lib-node.mjs';

const CELL = 155.3;

/** Masked normalised correlation, in colour, between the tile and the reference drawn at (dx, dy) with side `side`. */
function score(shot, tile, reference, side, dx, dy, inside, step = 1) {
  let n = 0, si = 0, sr = 0, sii = 0, srr = 0, sir = 0;
  const { width, data } = shot;
  for (let v = 0; v < 150; v += step) {
    for (let u = 0; u < 150; u += step) {
      if (!inside(u, v)) continue;
      const fx = ((u + 0.5 - dx) / side) * reference.width - 0.5;
      const fy = ((v + 0.5 - dy) / side) * reference.height - 0.5;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      if (x0 < 0 || y0 < 0 || x0 + 1 >= reference.width || y0 + 1 >= reference.height) continue;
      const ax = fx - x0, ay = fy - y0;
      const at = (y0 * reference.width + x0) * 4, below = at + reference.width * 4;
      const d = reference.data;
      if (d[at + 3] < 250 || d[at + 7] < 250 || d[below + 3] < 250 || d[below + 7] < 250) continue;
      const s = ((tile.y + v) * width + tile.x + u) * 4;
      for (let c = 0; c < 3; c++) {
        const r = (d[at + c] * (1 - ax) + d[at + 4 + c] * ax) * (1 - ay) + (d[below + c] * (1 - ax) + d[below + 4 + c] * ax) * ay;
        const i = data[s + c];
        n++; si += i; sr += r; sii += i * i; srr += r * r; sir += i * r;
      }
    }
  }
  if (n < 300) return { score: -1, n };
  const cov = sir - (si * sr) / n, vi = sii - (si * si) / n, vr = srr - (sr * sr) / n;
  return { score: cov / Math.sqrt(vi * vr), gain: cov / vr, n };
}

const face = (u, v) => u >= 34 && u < 112 && v >= 40 && v < 122 && Math.hypot(u - 106, v - 105) > 36;
const inCircle = (u, v) => Math.hypot(u - 106, v - 105) < 24 && v < 124;

/** Climbs from a coarse guess to the best size and position. */
function fit(shot, tile, reference, start, inside) {
  let best = { ...start, ...score(shot, tile, reference, start.side, start.dx, start.dy, inside, 2) };
  for (let dx = -10; dx <= 10; dx += 2.5)
    for (let dy = -10; dy <= 10; dy += 2.5)
      for (const side of [0.94, 0.97, 1, 1.03, 1.06]) {
        const p = { side: start.side * side, dx: start.dx + dx, dy: start.dy + dy };
        const s = score(shot, tile, reference, p.side, p.dx, p.dy, inside, 3);
        if (s.score > best.score) best = { ...p, ...s };
      }
  best = { ...best, ...score(shot, tile, reference, best.side, best.dx, best.dy, inside) };
  for (let step = 1.6; step > 0.1; step /= 2)
    for (let again = true; again; ) {
      again = false;
      for (const [ds, ddx, ddy] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [2, -1, -1], [-2, 1, 1]]) {
        const p = { side: best.side + ds * step, dx: best.dx + ddx * step, dy: best.dy + ddy * step };
        const s = score(shot, tile, reference, p.side, p.dx, p.dy, inside);
        if (s.score > best.score + 1e-6) { best = { ...p, ...s }; again = true; }
      }
    }
  return best;
}

const shots = new Map();
serveJobs(import.meta.url, ({ tile }) => {
  if (!shots.has(tile.screenshot)) { shots.clear(); shots.set(tile.screenshot, loadScreenshot(tile.screenshot)); }
  const shot = shots.get(tile.screenshot);
  const pair = pairByKey.get(tile.pair);
  const looks = pair.looks.map((look) => ({ look: look.look, ...fit(shot, tile, loadTrainer(look.file), { side: 0.93 * CELL, dx: 0, dy: 0 }, face) }));
  looks.sort((a, b) => b.score - a.score);
  const stages = pair.pokemon.map((p) => ({ file: p.file, ...fit(shot, tile, loadPokemon(p.file), { side: 0.32 * CELL, dx: 81, dy: 81 }, inCircle) }));
  stages.sort((a, b) => b.score - a.score);
  return { tile, trainer: looks[0], pokemon: stages[0], tera: pair.tags.length > 0 };
});

if (isMainThread) {
  const setup = truth.filter((t) => isSetupPair(t.pair) && !t.cutOff);
  const sample = setup.filter((_, i) => i % 5 === 0);
  const results = await runPool(new URL(import.meta.url), sample.map((tile) => ({ tile })));
  const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
  const spread = (list) => { const s = [...list].sort((a, b) => a - b); return `${median(s).toFixed(2)}  [${s[Math.floor(s.length * 0.1)].toFixed(2)} .. ${s[Math.floor(s.length * 0.9)].toFixed(2)}]`; };
  const show = (title, list) => {
    if (!list.length) return;
    console.log(`\n${title}: ${list.length} tiles   (median [10% .. 90%])`);
    for (const key of ['score', 'side', 'dx', 'dy', 'gain']) console.log(`  ${key.padEnd(6)} ${spread(list.map((r) => r[key]))}`);
  };
  const withTrainer = results.filter((r) => r.trainer);
  for (const band of [false, true]) {
    const part = results.filter((r) => (r.tile.band === 'dimmed') === band);
    show(`Trainer, ${band ? 'dimmed' : 'bright'}`, part.filter((r) => r.trainer).map((r) => r.trainer));
    show(`Pokemon in a circle, ${band ? 'dimmed' : 'bright'}`, part.filter((r) => !r.tera).map((r) => r.pokemon));
    show(`Pokemon of a Tera pair, ${band ? 'dimmed' : 'bright'}`, part.filter((r) => r.tera).map((r) => r.pokemon));
  }
  const looks = {};
  for (const r of withTrainer) { const k = `${r.tile.stars === 'EX' ? 'EX' : 'below EX'}: ${r.trainer.look}`; looks[k] = (looks[k] ?? 0) + 1; }
  console.log('\nbest look:', looks);
  console.log('lowest trainer scores:', withTrainer.map((r) => r.trainer.score).sort((a, b) => a - b).slice(0, 8).map((s) => s.toFixed(3)).join(' '));
  console.log('lowest Pokemon scores:', results.map((r) => r.pokemon.score).sort((a, b) => a - b).slice(0, 8).map((s) => s.toFixed(3)).join(' '));
}
