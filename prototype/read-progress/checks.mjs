// PROTOTYPE, throwaway. How many mistakes would each cross-check catch?
//
//   node checks.mjs
//
// The readings make no mistake on the real screenshots, so mistakes are made up: every value of every pair is replaced
// in turn by every other possible value. Then the checks run, with what the tile really shows for the other values.
import { evaluated } from './evaluate.mjs';
import { CAPS, contradictions } from './progress.js';

const VALUES = { stars: [3, 4, 5, 'EX'], level: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], exRole: ['none', 'locked', 'unlocked'], cap: ['none', ...CAPS] };
const LOOK_ALIKE = { stars: null, level: null, exRole: null, cap: { 60: [68], 62: [], 64: [], 66: [68, 60], 68: [66, 60], 70: [], none: [] } };
const pct = (n, of) => `${((100 * n) / Math.max(1, of)).toFixed(0)}%`.padStart(4);

const { lines, facts } = await evaluated((tab) => tab !== 'level-up');
for (const name of Object.keys(VALUES)) {
  let all = 0, list = 0, views = 0, neither = 0, close = 0, closeCaught = 0;
  for (const line of lines) {
    const read = line.values[name];
    if (!read) continue;
    for (const value of VALUES[name]) {
      if (value === read.value) continue;
      const change = { ...read, value };
      // A misread EX star is lit when it is not, or the opposite. The pairs without EX have none at all.
      if (name === 'stars') change.exStar = value === 'EX' ? 'lit' : read.exStar === 'missing' ? 'missing' : 'unlit';
      const caught = contradictions({ ...line.values, [name]: change }, facts[line.pair.key]).length > 0, twice = read.views > 1;
      all++; list += caught; views += twice; neither += !caught && !twice;
      if (LOOK_ALIKE[name]?.[read.value]?.includes(value)) { close++; closeCaught += caught; }
    }
  }
  console.log(`${name.padEnd(7)} ${String(all).padStart(5)} mistakes made up   caught by the pair list and the impossible combinations ${pct(list, all)}   by another view of the same pair ${pct(views, all)}   by neither ${pct(neither, all)}${close ? `   look-alike digits ${pct(closeCaught, close)} of ${close} caught by the first` : ''}`);
}
const twice = (name) => lines.filter((l) => l.values[name]?.views > 1).length, seen = (name) => lines.filter((l) => l.values[name]).length;
console.log(`seen more than once: ${Object.keys(VALUES).map((n) => `${n} ${pct(twice(n), seen(n))}`).join(', ')}`);
