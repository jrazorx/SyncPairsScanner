// PROTOTYPE, throwaway. The order of the list on the iPhone series, from the scroll bar alone, against the list of 25 December.
//   node iphone-order.mjs <version> [write <pairs checked by eye>]   writes private/issue-11/order-2026-12-29.json and truth-2026-12-29.json
import { readFileSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
import { rowInList } from '../identify-pairs/recognise.js'; import { HOME } from './series.mjs';
const json = (f) => JSON.parse(readFileSync(join(HOME, f), 'utf8')), { shots, scan } = json(`readings/${process.argv[2]}/iphone.json`), { order, boxes } = json('answers.json'), twin = (k) => k.replace(/^(001\|0869)\|\d$/, '$1'), out = {};
for (const tab of ['ex-role', 'sync-grid']) {
  const places = new Map(); let off = 0;
  for (const s of shots.filter((x) => x.screen.tab.value === tab)) { const t0 = s.tiles[0], exact = rowInList(t0.y, s.screen.scrollBar, s.pitch, 548, s.screen.list), row = Math.round(exact) - t0.row; off = Math.max(off, Math.abs(exact - Math.round(exact)));
    for (const t of s.tiles) { const at = (row + t.row) * 4 + t.col; places.set(at, (places.get(at) ?? new Set()).add(twin(t.read.key))); } }
  const list = []; for (const [at, s] of places) list[at] = [...s]; const odd = list.filter((s) => s?.length !== 1).length, now = list.map((s) => s?.[0]), old = order['12-25'][tab].map(twin);
  // The longest part of the two lists that is in the same order.
  const n = now.length, m = old.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = now[i] === old[j] ? 1 + L[i + 1][j + 1] : Math.max(L[i + 1][j], L[i][j + 1]);
  console.log(`${tab}: ${n} places, ${Object.keys(list).length} seen, ${odd} read in two ways or not seen, scroll bar at most ${off.toFixed(2)} row off, ${L[0][0]} of ${m} pairs in the same order as on the 25th`);
  const seen = {}; out[tab] = now.map((k) => { seen[k] = (seen[k] ?? 0) + 1; return k; }); const two = order['12-25'][tab].filter((k) => twin(k) === '001|0869'); let i = 0; out[tab] = out[tab].map((k) => (k === '001|0869' ? two[i++] : k)); console.log('  each once:', new Set(out[tab]).size === n);
}
if (process.argv[3] === 'write') {
  const changed = process.argv.slice(4); // the pairs whose level went up since, checked by eye
  const box = structuredClone(boxes['12-25']); for (const l of scan.lines) for (const k in l.values) { const v = l.values[k]; if (!v) continue; (box[l.key] ??= {})[k] = l.key in boxes['12-25'] && !changed.includes(l.key) ? box[l.key][k] : v.value; }
  writeFileSync(join(HOME, 'order-2026-12-29.json'), JSON.stringify(out)); writeFileSync(join(HOME, 'truth-2026-12-29.json'), JSON.stringify(box)); console.log('written', Object.keys(box).length, 'pairs');
}
