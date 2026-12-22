// PROTOTYPE, throwaway. Where, inside each area, does the right picture still differ from the tile? Setup pairs only.
import { AREAS, CELL, PLACES, alignGrid, findTiles, loadReference, sampleGrid } from './recognise.js';
import { byShot, truthOf } from './read-all.mjs';
import { isMainThread, isSetupPair, loadPokemon, loadScreenshot, loadTrainer, pairByKey, referenceFile, runPool, serveJobs } from './lib-node.mjs';

let reference;
const ref = (picture, area) => {
  const place = PLACES[area.place], k = picture.width / place.side, n = area.cols * area.rows;
  const rgb = new Float32Array(n * 3), alpha = new Float32Array(n);
  sampleGrid(picture, (area.x - place.dx) * k, (area.y - place.dy) * k, area.width * k, area.height * k, area.cols, area.rows, rgb, alpha);
  return { rgb, alpha };
};
serveJobs(import.meta.url, ({ screenshot }, file) => {
  reference ??= loadReference(file);
  const shot = loadScreenshot(screenshot);
  const grid = alignGrid(shot, findTiles(shot, reference.layout), reference), scale = grid.pitch / CELL, out = [];
  for (const t of grid.tiles) {
    const { tile } = truthOf(screenshot, t.x, t.y, grid.pitch);
    if (!tile || !isSetupPair(tile.pair)) continue;
    const pair = pairByKey.get(tile.pair);
    for (const name of ['trainer', 'circle', 'pentagon']) {
      const area = AREAS[name], n = area.cols * area.rows;
      if (name === 'pentagon' ? !pair.tera || /Ogerpon/.test(pair.name) : name === 'circle' && pair.tera) continue;
      const seen = new Float32Array(n * 3);
      sampleGrid(shot, t.x + area.x * scale, t.y + area.y * scale, area.width * scale, area.height * scale, area.cols, area.rows, seen);
      let best;
      for (const p of name === 'trainer' ? pair.looks.map((l) => loadTrainer(l.file)) : pair.pokemon.map((l) => loadPokemon(l.file))) {
        const r = ref(p, area), gain = tile.band === 'dimmed' ? 0.5 : 1, map = new Float32Array(n).fill(-1);
        let sum = 0, count = 0;
        for (let i = 0; i < n; i++) {
          if (r.alpha[i] < 0.98) continue;
          map[i] = Math.sqrt([0, 1, 2].reduce((s, c) => s + (seen[i * 3 + c] / gain - r.rgb[i * 3 + c]) ** 2, 0) / 3);
          sum += Math.min(map[i], 60); count++;
        }
        if (count && (!best || sum / count < best.e)) best = { e: sum / count, map };
      }
      if (best) out.push({ name, map: best.map, band: tile.band, pair: tile.pair, screenshot, col: t.col, row: t.row });
    }
  }
  return out;
});

if (isMainThread) {
  const all = (await runPool(new URL(import.meta.url), [...byShot.keys()].map((screenshot) => ({ screenshot })), { data: referenceFile() })).flat();
  for (const name of ['trainer', 'circle', 'pentagon']) {
    const area = AREAS[name], list = all.filter((r) => r.name === name);
    console.log(`\n${name}: ${list.length} tiles. 80th percentile of the difference, per sample; brackets mark the samples in use`);
    for (let row = 0; row < area.rows; row++) {
      let text = String(Math.round(area.y + ((row + 0.5) * area.height) / area.rows)).padStart(4) + ' ';
      for (let col = 0; col < area.cols; col++) {
        const values = list.map((r) => r.map[row * area.cols + col]).filter((v) => v >= 0).sort((a, b) => a - b);
        const v = values.length ? String(Math.min(99, Math.round(values[Math.floor(values.length * 0.8)]))) : '..';
        const used = area.visible(area.x + ((col + 0.5) * area.width) / area.cols, area.y + ((row + 0.5) * area.height) / area.rows);
        text += used ? `[${v.padStart(2)}]` : ` ${v.padStart(2)} `;
      }
      console.log(text);
    }
  }
}
