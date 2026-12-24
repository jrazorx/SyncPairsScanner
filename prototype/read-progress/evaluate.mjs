// PROTOTYPE, throwaway. Error and doubt rates.
//
//   node evaluate.mjs             the setup pairs, used to choose the limits
//   node evaluate.mjs --final     the other pairs, measured once the limits are frozen
import { loadReference, rowInList } from '../identify-pairs/recognise.js';
import { TOTAL, expected, isMainThread, isSetupPair, loadScreenshot, marksText, quantile, referenceFile, runPool, screenshots, serveJobs, tabOf, truth, truthOf } from './lib-node.mjs';
import { LIMITS, contradictions, loadMarks } from './progress.js';
import { gatherScan, readScreenshot } from './scan.js';

let reference, known;
serveJobs(import.meta.url, ({ screenshot }, { file, marks }) => {
  reference ??= loadReference(file);
  known ??= loadMarks(marks);
  const shot = loadScreenshot(screenshot), ms = {};
  let last = performance.now();
  const lap = (name) => { const now = performance.now(); ms[name] = now - last; last = now; };
  return { screenshot, ms, ...readScreenshot(shot, reference, known, lap) };
});

/** Every screenshot, read as the scanner would, with what each tile really shows. */
export async function readEverything(url = new URL(import.meta.url)) {
  const shots = await runPool(url, screenshots.map((screenshot) => ({ screenshot })), { data: { file: referenceFile(), marks: marksText() } });
  for (const s of shots) for (const t of s.tiles) Object.assign(t, truthOf(s.screenshot, t.x, t.y, s.pitch));
  return shots;
}

/** The lines of a scan made of the screenshots of some tabs. */
export async function evaluated(wanted) {
  const { facts } = JSON.parse(marksText());
  reference = loadReference(referenceFile());
  return { facts, ...gatherScan((await readEverything()).filter((s) => wanted(tabOf.get(s.screenshot))), reference, facts) };
}

const pct = (n, of) => `${((100 * n) / Math.max(1, of)).toFixed(1)}%`;
const f = (v) => (Number.isFinite(v) ? v.toFixed(1) : '-');

if (isMainThread && process.argv[1].endsWith('evaluate.mjs')) {
  reference = loadReference(referenceFile());
  const final = process.argv.includes('--final'), shots = await readEverything(), { facts } = JSON.parse(marksText());
  const tiles = shots.flatMap((s) => s.tiles.filter((t) => t.tile).map((t) => ({ ...t, shot: s.screenshot })));
  const mine = tiles.filter((t) => isSetupPair(t.tile.pair) !== final);
  console.log(final ? 'FINAL: pairs that were not used to set anything' : 'SETUP pairs', JSON.stringify(LIMITS));

  console.log(`\nTile by tile: ${mine.length} tiles`);
  for (const name of ['stars', 'level', 'exRole', 'cap']) {
    const list = mine.filter((t) => t.progress[name]).map((t) => {
      const r = t.progress[name], right = expected(t.tile)[name], against = contradictions(t.progress, facts[t.tile.pair]).filter(([n]) => n === name);
      return { t, r, right, wrong: r.value !== right, doubt: r.reasons.length > 0, against };
    });
    const wrong = list.filter((x) => x.wrong), silent = wrong.filter((x) => !x.doubt), doubt = list.filter((x) => x.doubt);
    console.log(`  ${name.padEnd(7)} ${String(list.length).padStart(5)} tiles  wrong ${wrong.length} (${pct(wrong.length, list.length)})  wrong and not flagged ${silent.length}  doubtful ${doubt.length} (${pct(doubt.length, list.length)})  contradicted by the pair list ${list.filter((x) => x.against.length).length}`);
    for (const x of [...new Set([...wrong, ...doubt, ...list.filter((x) => x.against.length)])].slice(0, 12)) console.log(`      ${x.t.shot} row ${x.t.row} column ${x.t.col}${x.t.whole ? '' : ' (cut)'}: read ${x.r.value}, shows ${x.right}  ${[...x.r.reasons, ...x.against.map((a) => a[1])].join(', ')}`);
  }

  console.log('\nRoom around the limits: how far the right mark is, how far the next one, and on which side (1 = the mark itself, 0 = its rival)');
  const marks = { 'level digit': (p) => [p.level.details.digit], 'star 4 and 5': (p) => [p.stars.details.four, p.stars.details.five], 'EX star': (p) => (p.stars.exStar === 'missing' ? [] : [p.stars.details.ex]), 'cap digits': (p) => (Array.isArray(p.cap?.details) ? p.cap.details.slice(-2) : []), 'used digits': (p) => (Array.isArray(p.cap?.details) ? p.cap.details.slice(0, -2) : []) };
  for (const [name, get] of Object.entries(marks)) {
    const list = mine.flatMap((t) => get(t.progress)), gap = list.map((d) => d.gap), next = list.map((d) => [...d.gaps].sort((a, b) => a - b)[1]), side = list.map((d) => d.side);
    console.log(`  ${name.padEnd(12)} ${String(list.length).padStart(5)} marks  right: median ${f(quantile(gap, 0.5))}, max ${f(quantile(gap, 1))}   next: min ${f(quantile(next, 0))}, median ${f(quantile(next, 0.5))}   side: median ${quantile(side, 0.5).toFixed(2)}, min ${quantile(side, 0).toFixed(2)}`);
  }
  for (const [name, key, k] of [['border of the swirl', 'swirl', 1], ['blue minus warm, %', 'blue', 100]]) {
    const list = (swirl) => mine.filter((t) => t.tile.syncLevel > 5 === swirl).map((t) => t.progress.level.details.shape[key] * k);
    console.log(`  ${name}: hexagon ${Math.min(...list(false)).toFixed(2)} to ${Math.max(...list(false)).toFixed(2)}, swirl ${Math.min(...list(true)).toFixed(2)} to ${Math.max(...list(true)).toFixed(2)}`);
  }
  const bands = mine.map((t) => (t.progress.exRole ?? t.progress.cap)?.band).filter(Boolean);
  for (const c of ['blue', 'red', 'none']) { const l = bands.filter((b) => b.value === c); if (l.length) console.log(`  band ${c.padEnd(5)} ${l.length} tiles: distance to its colour at most ${f(Math.max(...l.map((b) => b.gap)))}, to the next one at least ${f(Math.min(...l.map((b) => b.next)))}`); }

  // The two tabs that the scanner asks for, together, as in a real scan. The other tab only adds more views.
  for (const [title, some] of [['EX Role and Sync Grid', shots.filter((s) => tabOf.get(s.screenshot) !== 'level-up')], ['Level Up alone', shots.filter((s) => tabOf.get(s.screenshot) === 'level-up')]]) {
    const { lines, counts } = gatherScan(some, reference, facts), list = lines.filter((l) => isSetupPair(l.pair.key) !== final);
    const right = new Map(); for (const t of truth) if (some.some((s) => s.screenshot === t.screenshot)) right.set(t.pair, { ...right.get(t.pair), ...expected(t) });
    console.log(`\nPair by pair, ${title}: ${list.length} pairs, ${JSON.stringify(counts)}, each value seen ${f(list.reduce((n, l) => n + l.values.level.views, 0) / list.length)} times on average`);
    const bad = list.map((l) => ({ l, wrong: Object.keys(l.values).filter((k) => l.values[k].value !== right.get(l.pair.key)?.[k]), doubt: Object.keys(l.values).filter((k) => l.values[k].reasons.length) }));
    const silent = bad.filter((b) => !b.l.reasons.length && b.wrong.some((k) => !b.doubt.includes(k)));
    console.log(`  pairs with a wrong value ${bad.filter((b) => b.wrong.length).length} (${pct(bad.filter((b) => b.wrong.length).length, list.length)}), not flagged ${silent.length}, with a doubtful value ${bad.filter((b) => b.doubt.length).length} (${pct(bad.filter((b) => b.doubt.length).length, list.length)}), doubtful pair ${bad.filter((b) => b.l.reasons.length).length}`);
    for (const b of bad.filter((b) => b.wrong.length || b.doubt.length).slice(0, 10)) console.log(`      ${[...new Set([...b.wrong, ...b.doubt])].map((k) => `${k}: read ${b.l.values[k].value}, shows ${right.get(b.l.pair.key)?.[k]} (${b.l.values[k].reasons.join(', ')})`).join('; ')}${b.l.reasons.length ? `  pair: ${b.l.reasons.join(', ')}` : ''}`);
  }

  console.log('\nAround the tiles, on the 61 screenshots');
  const ok = (name, get) => { const bad = shots.filter((s) => !get(s)); console.log(`  ${name.padEnd(28)} ${shots.length - bad.length} of ${shots.length}${bad.length ? `: ${bad.slice(0, 5).map((s) => s.screenshot).join(', ')}` : ''}`); };
  ok('bar and tab panel found', (s) => !s.screen.missing.length);
  ok('open tab', (s) => s.screen.tab.value === tabOf.get(s.screenshot) && !s.screen.tab.reasons.length);
  ok('no filter', (s) => s.screen.filter.value === false && !s.screen.filter.reasons.length);
  ok('number of pairs', (s) => s.screen.count.value === TOTAL && !s.screen.count.reasons.length);
  ok('rows, from the scroll bar', (s) => s.tiles.every((t) => !t.tile || Math.round(rowInList(t.y, s.screen.scrollBar, s.pitch, TOTAL, s.screen.list)) === t.tile.row));
  const list = shots.map((s) => s.screen.list).filter(Boolean);
  if (list.length) console.log(`  scroll bar's track: top ${f(Math.min(...list.map((l) => l.trackTop)))} to ${f(Math.max(...list.map((l) => l.trackTop)))}, bottom ${f(Math.min(...list.map((l) => l.trackBottom)))} to ${f(Math.max(...list.map((l) => l.trackBottom)))}, first row ${f(Math.min(...list.map((l) => l.firstRow)))} to ${f(Math.max(...list.map((l) => l.firstRow)))}  (measured by eye: 206, 1190, 222)`);

  const times = {}; for (const s of shots) for (const k in s.ms) (times[k] ??= []).push(s.ms[k]);
  console.log(`\nMilliseconds per screenshot in Node (median): ${Object.entries(times).map(([k, l]) => `${k} ${f(quantile(l, 0.5))}`).join(', ')}`);
}
