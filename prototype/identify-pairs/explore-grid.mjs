// PROTOTYPE, throwaway. Does the finder place the tiles where they were seen by eye?
//
//   node explore-grid.mjs            setup screenshots build the average edge map, then every screenshot is searched
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EDGE, addTileEdges, edgeMap, findTiles, isTile } from './recognise.js';
import { isMainThread, loadScreenshot, runPool, screenshotFiles, serveJobs, truth } from './lib-node.mjs';
import { OUT } from './paths.mjs';

const VIEW = { top: 206, bottom: 1190 };
serveJobs(import.meta.url, ({ screenshot, tiles, layout }) => {
  const shot = loadScreenshot(screenshot);
  if (!layout) {
    const map = edgeMap(shot);
    return tiles.map((t) => [...addTileEdges(map, t.x / map.factor, t.y / map.factor, 155.3 / map.factor, new Float32Array(EDGE.cells ** 2))]);
  }
  findTiles(shot, layout);
  const started = performance.now();
  const grid = findTiles(shot, layout);
  return { screenshot, ms: performance.now() - started, ...grid };
});

if (isMainThread) {
  const url = new URL(import.meta.url);
  const byShot = Map.groupBy(truth, (t) => t.screenshot);
  const shots = [...byShot.keys()];
  // Every third screenshot of each tab serves to build the average edge map.
  const setupShots = shots.filter((_, i) => i % 3 === 0);
  const maps = (await runPool(url, setupShots.map((screenshot) => ({ screenshot, tiles: byShot.get(screenshot).filter((t) => !t.cutOff) })))).flat();
  const layout = maps[0].map((_, i) => maps.reduce((s, m) => s + m[i], 0) / maps.length);
  writeFileSync(join(OUT, 'layout.json'), JSON.stringify({ ...EDGE, from: `${maps.length} tiles of ${setupShots.length} screenshots`, layout: layout.map((v) => +v.toFixed(2)) }));

  const found = await runPool(url, shots.map((screenshot) => ({ screenshot, layout })));
  const good = { upper: [], lower: [] }, bad = { worst: [] };
  const dx = [], dy = [], pitches = [];
  let whole = 0, missed = 0, extra = 0;
  for (const r of found) {
    const known = byShot.get(r.screenshot).filter((t) => !t.cutOff);
    const total = Math.max(...truth.filter((t) => t.tab === known[0].tab).map((t) => t.tile));
    pitches.push(r.pitch);
    for (const t of r.cells) {
      const { x, y } = t;
      // Which tile of the list is it? The rows seen by eye on this screenshot give the numbers of the others.
      const row = known[0].row + Math.round((y - known[0].y) / 155.3);
      const index = row * 4 + t.col + 1;
      const trueY = known[0].y + (row - known[0].row) * 155.3;
      const isWhole = index >= 1 && index <= total && trueY - 3 >= VIEW.top && trueY + 137 <= VIEW.bottom;
      const seen = isTile(t);
      if (isWhole) {
        whole++;
        if (!seen) { missed++; console.log('missed', r.screenshot, index, `${t.upper.toFixed(2)} ${t.lower.toFixed(2)}`); }
        for (const k of ['upper', 'lower']) good[k].push(t[k]);
        const k = known.find((q) => q.row === row && q.col === t.col);
        if (k) { dx.push(x - k.x); dy.push(y - k.y); }
      } else {
        if (seen) { extra++; console.log('extra', r.screenshot, index, 'y', y.toFixed(0), `${t.upper.toFixed(2)} ${t.lower.toFixed(2)}`); }
        bad.worst.push(Math.min(t.upper, t.lower));
      }
    }
  }
  const q = (list, p) => { const s = [...list].sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))].toFixed(2); };
  console.log(`layout from ${maps.length} tiles of ${setupShots.length} screenshots, searched ${shots.length} screenshots`);
  console.log(`whole tiles visible ${whole}, missed ${missed}, cut or empty cells taken for a tile ${extra}`);
  for (const k of ['upper', 'lower']) console.log(`whole tiles, fit ${k}: min ${q(good[k], 0)}, 1% ${q(good[k], 0.01)}, median ${q(good[k], 0.5)}`);
  console.log(`other cells, worse of top and bottom: median ${q(bad.worst, 0.5)}, 99% ${q(bad.worst, 0.99)}, max ${q(bad.worst, 1)}`);
  console.log(`pitch ${q(pitches, 0)} to ${q(pitches, 1)}; position error x ${q(dx, 0)} to ${q(dx, 1)}, y ${q(dy, 0)} to ${q(dy, 1)} (median ${q(dx, 0.5)}, ${q(dy, 0.5)})`);
  console.log(`time per screenshot: median ${q(found.map((r) => r.ms), 0.5)} ms`);
}
