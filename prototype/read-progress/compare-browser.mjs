// PROTOTYPE, throwaway. Does the browser read the tiles like Node, where the rates were measured?
//
//   node compare-browser.mjs      after a run of the page on the screenshots of private/
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readEverything } from './evaluate.mjs';
import { OUT } from './lib-node.mjs';

const browser = new Map(JSON.parse(readFileSync(join(OUT, 'browser-readings.json'), 'utf8')).map((s) => [s.name.slice(0, 6), s]));
let shots = 0, around = 0, tiles = 0, missing = 0, other = 0, gap = 0;
for (const shot of await readEverything()) {
  const seen = browser.get(shot.screenshot);
  if (!seen) continue;
  shots++;
  if (seen.tab !== shot.screen.tab.value || seen.count !== shot.screen.count.value) around++;
  const there = new Map(seen.tiles.map((t) => [`${t.row},${t.col}`, t]));
  missing += Math.abs(there.size - shot.tiles.length);
  for (const t of shot.tiles) {
    const b = there.get(`${t.row},${t.col}`);
    if (!b) continue;
    tiles++;
    const values = Object.fromEntries(Object.entries(t.progress).map(([k, v]) => [k, v.value])), doubts = Object.values(t.progress).flatMap((v) => v.reasons).length;
    if (b.pair !== t.read.pair.key || JSON.stringify(b.values) !== JSON.stringify(values) || b.doubts !== doubts) other++;
    gap = Math.max(gap, Math.abs(b.gap - t.progress.level.details.digit.gap));
  }
}
console.log(`${shots} screenshots, ${around} with another tab or number; ${tiles} tiles read by both, ${missing} found by one only, ${other} read differently; largest change of a digit's distance ${gap.toFixed(3)}`);
