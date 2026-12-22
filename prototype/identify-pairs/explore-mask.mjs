// PROTOTYPE, throwaway. Maps which pixels of a tile always show the trainer, or the Pokemon.
//
//   node explore-mask.mjs
//
// Draws the right reference image over each setup tile and counts, pixel by pixel, how often the tile differs.
import { isMainThread, isSetupPair, loadPokemon, loadScreenshot, loadTrainer, pairByKey, runPool, savePng, serveJobs, sheet, truth } from './lib-node.mjs';

const W = 156;
const TRAINER = { side: 144, dx: 0.2, dy: -2.3 };
const CIRCLE = { side: 50.4, dx: 81.2, dy: 78.5 };

export function draw(ref, { side, dx, dy }) {
  const out = new Float32Array(W * W * 4);
  const n = ref.width;
  for (let v = 0; v < W; v++)
    for (let u = 0; u < W; u++) {
      const fx = ((u + 0.5 - dx) / side) * n - 0.5, fy = ((v + 0.5 - dy) / side) * n - 0.5;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
      const d = (v * W + u) * 4;
      // When the picture is drawn smaller than its file, average the pixels it covers instead of picking four.
      const span = Math.max(1, n / side);
      if (span > 1.2) {
        const cx = ((u + 0.5 - dx) / side) * n, cy = ((v + 0.5 - dy) / side) * n;
        let total = 0;
        for (let y = Math.floor(cy - span / 2); y < cy + span / 2; y++)
          for (let x = Math.floor(cx - span / 2); x < cx + span / 2; x++) {
            const wx = Math.min(x + 1, cx + span / 2) - Math.max(x, cx - span / 2), wy = Math.min(y + 1, cy + span / 2) - Math.max(y, cy - span / 2);
            if (wx <= 0 || wy <= 0) continue;
            total += wx * wy;
            if (x < 0 || y < 0 || x >= n || y >= n) continue;
            const s = (y * n + x) * 4, a = ref.data[s + 3] * wx * wy;
            for (let c = 0; c < 3; c++) out[d + c] += ref.data[s + c] * a;
            out[d + 3] += a;
          }
        if (out[d + 3]) for (let c = 0; c < 3; c++) out[d + c] /= out[d + 3];
        out[d + 3] /= total;
        continue;
      }
      for (const [x, y, w] of [[x0, y0, (1 - ax) * (1 - ay)], [x0 + 1, y0, ax * (1 - ay)], [x0, y0 + 1, (1 - ax) * ay], [x0 + 1, y0 + 1, ax * ay]]) {
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        const s = (y * n + x) * 4, a = ref.data[s + 3] * w;
        for (let c = 0; c < 3; c++) out[d + c] += ref.data[s + c] * a;
        out[d + 3] += a;
      }
      if (out[d + 3]) for (let c = 0; c < 3; c++) out[d + c] /= out[d + 3];
    }
  return out;
}

/** Colour difference per pixel, or -1 where the reference is not opaque. */
function difference(shot, tile, drawn, gain) {
  const out = new Float32Array(W * W).fill(-1);
  for (let v = 0; v < W; v++)
    for (let u = 0; u < W; u++) {
      const d = v * W + u;
      if (drawn[d * 4 + 3] < 252) continue;
      const s = ((tile.y - 4 + v) * shot.width + tile.x - 4 + u) * 4;
      let e = 0;
      for (let c = 0; c < 3; c++) e += (shot.data[s + c] - gain * drawn[d * 4 + c]) ** 2;
      out[d] = Math.sqrt(e / 3);
    }
  return out;
}
const mean = (map, u0, u1, v0, v1) => {
  let s = 0, n = 0;
  for (let v = v0; v < v1; v++) for (let u = u0; u < u1; u++) if (map[v * W + u] >= 0) { s += map[v * W + u]; n++; }
  return n ? s / n : Infinity;
};

const shift = (g) => ({ ...g, dx: g.dx + 4, dy: g.dy + 4 });
serveJobs(import.meta.url, ({ screenshot, tiles }) => {
  const shot = loadScreenshot(screenshot);
  return tiles.map((tile) => {
    const pair = pairByKey.get(tile.pair);
    const gain = tile.band === 'dimmed' ? 0.5 : 1;
    let trainer;
    for (const look of pair.looks) {
      const map = difference(shot, tile, draw(loadTrainer(look.file), shift(TRAINER)), gain);
      const e = mean(map, 45, 90, 55, 95);
      if (!trainer || e < trainer.e) trainer = { e, map, look: look.look };
    }
    let pokemon;
    for (const p of pair.pokemon) {
      const map = difference(shot, tile, draw(loadPokemon(p.file), shift(CIRCLE)), gain);
      const e = mean(map, 100, 120, 100, 120);
      if (!pokemon || e < pokemon.e) pokemon = { e, map };
    }
    return { tile, trainer, pokemon, tera: pair.tags.length > 0 };
  });
});

if (isMainThread) {
  const setup = truth.filter((t) => isSetupPair(t.pair) && !t.cutOff);
  const byShot = Map.groupBy(setup, (t) => t.screenshot);
  const results = (await runPool(new URL(import.meta.url), [...byShot].map(([screenshot, tiles]) => ({ screenshot, tiles })))).flat();
  const heat = (list, pick) => {
    const seen = new Float32Array(W * W), bad = new Float32Array(W * W);
    for (const r of list) {
      const map = pick(r)?.map;
      if (!map) continue;
      for (let i = 0; i < map.length; i++) if (map[i] >= 0) { seen[i]++; if (map[i] > 24) bad[i]++; }
    }
    const data = new Uint8ClampedArray(W * W * 4);
    for (let i = 0; i < seen.length; i++) {
      const share = seen[i] ? bad[i] / seen[i] : 1;
      const color = seen[i] < 5 ? [40, 40, 90] : share < 0.02 ? [0, 200, 0] : share < 0.05 ? [160, 220, 0] : share < 0.15 ? [255, 200, 0] : share < 0.4 ? [255, 110, 0] : [150, 0, 0];
      data.set([...color, 255], i * 4);
    }
    return { width: W, height: W, data };
  };
  const bright = results.filter((r) => r.tile.band !== 'dimmed'), dimmed = results.filter((r) => r.tile.band === 'dimmed');
  console.log('tiles', results.length, 'bright', bright.length, 'dimmed', dimmed.length, 'tera', results.filter((r) => r.tera).length);
  const q = (list, p) => [...list].sort((a, b) => a - b)[Math.floor(p * (list.length - 1))].toFixed(1);
  for (const [name, list] of [['bright', bright], ['dimmed', dimmed]]) {
    const t = list.filter((r) => r.trainer).map((r) => r.trainer.e), p = list.filter((r) => !r.tera).map((r) => r.pokemon.e);
    console.log(name, 'trainer face difference: median', q(t, 0.5), ' 90%', q(t, 0.9), ' max', q(t, 1), '| Pokemon centre: median', q(p, 0.5), ' 90%', q(p, 0.9), ' max', q(p, 1));
  }
  console.log(savePng('view-mask.png', sheet([
    heat(bright, (r) => r.trainer), heat(dimmed, (r) => r.trainer),
    heat(bright.filter((r) => !r.tera), (r) => r.pokemon), heat(dimmed.filter((r) => !r.tera), (r) => r.pokemon),
  ], { columns: 4, zoom: 3 })));
}
