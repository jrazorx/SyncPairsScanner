// PROTOTYPE, throwaway. Does the browser read the tiles like Node, where the rates were measured?
//
//   node compare-browser.mjs      after a run of the page on the screenshots of private/
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT } from './paths.mjs';
import { decide, loadReference } from './recognise.js';
import { referenceFile } from './lib-node.mjs';
import { readAll } from './read-all.mjs';

const browser = new Map(JSON.parse(readFileSync(join(OUT, 'browser-readings.json'), 'utf8')).map((s) => [s.name.slice(0, 6), s.tiles]));
const reference = loadReference(referenceFile());
let tiles = 0, missing = 0, other = 0, move = 0, t = 0, p = 0;
for (const shot of await readAll()) {
  const seen = new Map(browser.get(shot.screenshot).map((x) => [`${x.row},${x.col}`, x]));
  if (seen.size !== shot.tiles.length) missing += Math.abs(seen.size - shot.tiles.length);
  for (const tile of shot.tiles) {
    const b = seen.get(`${tile.row},${tile.col}`);
    if (!b) continue;
    const n = decide(tile.scores, reference);
    tiles++;
    if (b.key !== n.best.pair.key || JSON.stringify(b.fits) !== JSON.stringify(n.fits)) other++;
    move = Math.max(move, Math.hypot(b.x - tile.x, b.y - tile.y));
    if (n.best.t !== null) t = Math.max(t, Math.abs(b.t - n.best.t));
    p = Math.max(p, Math.abs(b.p - n.best.p));
  }
}
console.log(`${tiles} tiles read by both, ${missing} found by one only, ${other} read differently`);
console.log(`largest change: position ${move.toFixed(3)} px, trainer difference ${t.toFixed(2)}, Pokemon difference ${p.toFixed(2)}`);
