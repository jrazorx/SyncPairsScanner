// PROTOTYPE, throwaway. Ways to place the digits of the band in the Korean font, on setup pairs only.
import { readFileSync } from 'node:fs'; import { join } from 'node:path';
import { decodePng } from '../identify-pairs/png.mjs'; import { isSetupPair } from '../identify-pairs/lib-node.mjs'; import { DATA } from '../identify-pairs/paths.mjs';
import { loadMarks, readMarks, difference, sampleMark } from '../read-progress/progress.js'; import { HOME, SERIES } from './series.mjs';
const known = loadMarks(readFileSync(join(DATA, 'prototype-read-progress', 'marks-fonts.json'), 'utf8')).sets[1], { order, boxes, answers } = JSON.parse(readFileSync(join(HOME, 'answers.json'), 'utf8')), a = answers.ko;
const readings = JSON.parse(readFileSync(join(HOME, 'readings', 'step-2', 'ko.json'), 'utf8')).shots, files = SERIES.ko.files(), jobs = [];
a.shots.forEach((w, i) => { if (w.tab !== 'sync-grid') return; const picture = decodePng(readFileSync(files[i])); for (const t of readings[i].tiles) { const key = order['12-25']['sync-grid'][(w.firstRow + t.row) * 4 + t.col], cap = boxes['12-25'][key].cap; if (isSetupPair(key) && typeof cap === 'number' && t.progress.cap.details?.length) jobs.push({ picture, t, cap, scale: readings[i].pitch / 155.3 }); } });
const q = (l, p) => [...l].sort((x, y) => x - y)[Math.floor(p * (l.length - 1))].toFixed(1);
for (const [name, start, steps, dv] of [['as it is', true, [0.2, 0.1], 0], ['from the level, wider', true, [0.6, 0.3, 0.15], 0], ['from the level, 0.4', true, [0.4, 0.2, 0.1], 0], ['from 0, wider', false, [0.6, 0.3, 0.15], 0]]) {
  const other = [], gaps = [], sides = [], dx = [], dy = []; let wrong = 0;
  for (const { picture, t, cap, scale } of jobs) {
    const layout = known.energy[t.progress.cap.details.length === 4 ? 0 : 1], places = [...layout.used, ...layout.cap].map((u) => ({ x: t.x + u * scale, y: t.y + (known.areas.digit.v + dv) * scale }));
    const r = readMarks(picture, places, scale, known.areas.digit, known.digit, { from: start ? t.progress.level.details : { dx: 0, dy: 0 }, steps, enough: 3 }), m = r.marks.slice(-2);
    gaps.push(...m.map((d) => d.gap)); m.forEach((d, i) => other.push(Math.min(...d.gaps.filter((_, v) => v !== [Math.floor(cap / 10), cap % 10][i])))); sides.push(...m.map((d) => d.side)); dx.push(r.dx); dy.push(r.dy); if (m[0].value * 10 + m[1].value !== cap) wrong++;
  }
  const over = jobs.length && gaps.filter((g) => g > 20).length; console.log(`over 20: ${over} of ${gaps.length}, over 26: ${gaps.filter((g) => g > 26).length} |`, name.padEnd(24), jobs.length, 'tiles, wrong', wrong, '| gap', q(gaps, 0.5), q(gaps, 0.95), q(gaps, 1), '| closest wrong digit', q(other, 0), q(other, 0.05), '| least side', q(sides, 0), '| slide', q(dx, 0.1), q(dx, 0.5), q(dx, 0.9), '/', q(dy, 0.1), q(dy, 0.5), q(dy, 0.9));
}
