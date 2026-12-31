// PROTOTYPE, throwaway. What every tile of every screenshot really shows, in a file that a test can read:
// private/issue-11/answers.json. The pair comes from the place in the list, never from what was read on that tile.
//   node make-answers.mjs [version of the readings used to find the place of each screenshot]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { PRIVATE } from '../identify-pairs/paths.mjs';
import { HOME, SERIES } from './series.mjs';

const version = process.argv[2] ?? 'before', json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const readings = (name) => { const f = join(HOME, 'readings', version, name.replace(':', '-') + '.json'); return existsSync(f) ? json(f).shots : null; };
const twin = (k) => k.replace(/^(001\|0869)\|\d$/, '$1');
const boxes = { '12-22': json(join(PRIVATE, 'issue-8', 'truth-2026-12-22.json')), '12-25': json(join(PRIVATE, 'issue-8', 'truth-2026-12-25.json')) };
if (existsSync(join(HOME, 'truth-2026-12-29.json'))) boxes['12-29'] = json(join(HOME, 'truth-2026-12-29.json'));

// The order of the list. On 22 December it was read by eye. On the 25th it comes from one series, whose scrolling is known exactly.
const eye = json(join(PRIVATE, 'jra-verified-tiles.json')), byEye = eye['level-up'].map((t) => t.pair), eyeTab = { 'ex-role': eye['role-ex'], 'sync-grid': eye['sync-grid'] }, order = { '12-22': {}, '12-25': {}, '12-29': {} };
for (const tab of ['ex-role', 'sync-grid']) {
  order['12-22'][tab] = []; for (const t of eyeTab[tab]) order['12-22'][tab][t.tile - 1] = t.pair;
  // Several series, because one of them may have missed a tile.
  const places = new Map();
  for (const name of ['fr-1080', 'fr-720', 'fr-16:9']) {
    const { steps, where } = json(join(SERIES[name].log, tab + '.json')), shots = readings(name); let gone = 0, start = null;
    for (const step of steps) {
      gone += step.moved; const shot = shots.find((s) => s.file === step.file); start ??= Math.min(...shot.tiles.map((t) => t.y));
      for (const t of shot.tiles) { const at = Math.round((t.y + gone - start) / where.pitch) * 4 + t.col; places.set(at, (places.get(at) ?? new Set()).add(twin(t.read.key))); }
    }
  }
  const list = [...places].sort((a, b) => a[0] - b[0]).map(([, s]) => [...s]), odd = list.filter((s) => s.length > 1).length;
  let twins = 0; order['12-25'][tab] = list.map(([k]) => (k === '001|0869' ? byEye.filter((x) => twin(x) === k)[twins++] : k));
  const now = order['12-25'][tab], same = [...now].sort().join() === [...byEye].sort().join();
  console.log(`${tab}: ${now.length} places, ${odd} read in two ways, ${same ? 'each pair of the 22nd exactly once' : 'NOT the pairs of the 22nd'}, ${order['12-22'][tab].filter((k, i) => k !== now[i]).length} at another place than on the 22nd, of ${order['12-22'][tab].length} known`);
}
if (existsSync(join(HOME, 'order-2026-12-29.json'))) order['12-29'] = json(join(HOME, 'order-2026-12-29.json'));

const answers = {};
for (const [name, s] of Object.entries(SERIES)) {
  const shots = readings(name); if (!shots || !s.box || !boxes[s.box] || !order[s.box]['ex-role']) continue;
  const out = [], notes = [];
  for (const shot of shots) {
    const n = +(shot.file.match(/_(\d{6})_/)?.[1] ?? 0);
    const tab = shot.file.startsWith('ex') ? 'ex-role' : shot.file.startsWith('sync') ? 'sync-grid' : name === 'first' ? (n < 112230 ? 'ex-role' : 'sync-grid') : shot.screen.tab.value;
    const list = order[s.box][tab]; let best = { right: -1 }, second = 0;
    for (let row = -3; row * 4 < list.length; row++) {
      const right = shot.tiles.filter((t) => list[(row + t.row) * 4 + t.col] !== undefined && twin(list[(row + t.row) * 4 + t.col]) === twin(t.read.key)).length;
      if (right > best.right) { second = Math.max(0, best.right); best = { row, right }; } else second = Math.max(second, right);
    }
    if (best.right < shot.tiles.length - 1) notes.push(`${shot.file}: ${best.right} of ${shot.tiles.length} tiles agree with the place found, the next best place has ${second}`);
    // The distance between two rows is the same on the whole series, and exact on nearly every screenshot.
    out.push({ file: shot.file, tab, count: boxes[s.box] ? Object.keys(boxes[s.box]).length : 0, y: shot.top, pitch: shot.pitch, left: shot.left, firstRow: best.row, screen: shot.screen.list });
  }
  const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1], pitch = mid(out.map((o) => o.pitch)), left = mid(out.map((o) => o.left)), seen = out.filter((o) => o.screen);
  let top = seen.length ? mid(seen.map((o) => o.screen.trackTop)) : null, bottom = seen.length ? mid(seen.map((o) => o.screen.trackBottom)) : null;
  if (top === null) { const same = answers['fr-720']; top = same.top; bottom = same.bottom; } // no header found: the same phone and size as this one
  answers[name] = { box: s.box, pitch, left, top, bottom, shots: out.map(({ file, tab, count, firstRow, y, pitch: p }) => ({ file, tab, count, y, firstRow, off: Math.abs(p / pitch - 1) > 0.003 ? +(p / pitch).toFixed(4) : undefined })) };
  console.log(`${name}: ${out.length} screenshots, pitch ${pitch.toFixed(2)}, list from ${top?.toFixed(0)} to ${bottom?.toFixed(0)}${answers[name].shots.some((o) => o.off) ? ', another pitch on ' + answers[name].shots.filter((o) => o.off).map((o) => `${o.file} (${o.off})`).join(', ') : ''}`);
  for (const n of notes) console.log('   ', n);
}
writeFileSync(join(HOME, 'answers.json'), JSON.stringify({ order, boxes, answers }));
