// PROTOTYPE, throwaway. The number of pairs in the header, and the filter button.
//
//   node count.mjs
//
// The digits come from the same screenshots, so each number is read with the digits of the other ones only. A digit that
// no other screenshot shows must be flagged. The screenshots with a filter are in private/captures/filter-on, and their
// numbers, read by eye, in counts.json.
import { learnCount } from './build-marks.mjs';
import { CELL, alignGrid, findTiles, loadReference } from '../identify-pairs/recognise.js';
import { loadFile, marksText, numbers, referenceFile } from './lib-node.mjs';
import { LIMITS, loadMarks } from './progress.js';
import { readScreen } from './screen.js';

const all = numbers().map((n) => ({ ...n, picture: n.picture ?? loadFile(n.file) })), reference = loadReference(referenceFile()), tally = {}, right = [], unknown = [], next = [];
let filters = 0;
for (const one of all) {
  const text = String(one.number), others = learnCount(all.filter((n) => n !== one)), known = loadMarks(JSON.stringify({ ...JSON.parse(marksText()), count: others }));
  const grid = alignGrid(one.picture, findTiles(one.picture, reference.layout), reference), { count, filter, tab } = readScreen(one.picture, grid, known);
  const expected = Boolean(one.file);
  filters += filter.value === expected && !filter.reasons.length;
  count.details?.forEach((d, i) => {
    const seen = others.some((m) => m.value === Number(text[i])), sure = d.gap <= LIMITS.count && d.side >= LIMITS.side, result = `${seen ? 'digit seen elsewhere' : 'digit seen nowhere else'}: ${sure ? (d.value === Number(text[i]) ? 'right' : 'WRONG AND NOT FLAGGED') : 'flagged'}`;
    tally[result] = (tally[result] ?? 0) + 1;
    if (seen) { right.push(d.gaps[others.findIndex((m) => m.value === Number(text[i]))]); next.push(Math.min(...d.gaps.filter((_, k) => others[k].value !== Number(text[i])))); } else unknown.push(d.gap);
  });
  console.log(`${text.padStart(4)}: read ${count.value}${count.reasons.length ? ` (${count.reasons.join(', ')})` : ''}, filter ${filter.value}, tab ${tab.value}, scale ${(grid.pitch / CELL).toFixed(3)}`);
}
console.log(JSON.stringify(tally), `filter button right on ${filters} of ${all.length}`);
const f = (list, pick) => (list.length ? pick(...list).toFixed(1) : '-');
console.log(`limit ${LIMITS.count}; right digit at most ${f(right, Math.max)}, the next one at least ${f(next, Math.min)}, a digit seen nowhere else at least ${f(unknown, Math.min)}`);
