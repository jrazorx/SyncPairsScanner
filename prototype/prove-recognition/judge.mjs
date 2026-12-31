// PROTOTYPE, throwaway. Compares the readings of one version with private/issue-11/answers.json.
//   node judge.mjs <version> [series...]     NOTES=20 lists the differences
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rowInList } from '../identify-pairs/recognise.js';
import { HOME, SERIES, pick } from './series.mjs';

const [version, ...names] = process.argv.slice(2), { order, boxes, answers } = JSON.parse(readFileSync(join(HOME, 'answers.json'), 'utf8'));
const twin = (k) => k.replace(/^(001\|0869)\|\d$/, '$1'), KINDS = ['stars', 'level', 'exRole', 'cap'], limit = +process.env.NOTES || 0, sum = {};
const n0 = () => ({ shots: 0, whole: 0, lost: 0, pairWrong: 0, pairSilent: 0, pairDoubt: 0, values: 0, valueWrong: 0, valueSilent: 0, valueDoubt: 0, by: {}, cut: 0, cutWrong: 0, cutSilent: 0, tab: 0, count: 0, countSilent: 0, filter: 0, place: 0 });
if (!process.env.SHORT) console.log('series        shots | whole lost | pair wrong silent doubt | value wrong silent doubt: which | cut read wrong silent | tab count filter place read right | ms');
for (const name of pick(names)) {
  const f = join(HOME, 'readings', version, name.replace(':', '-') + '.json'), a = answers[name]; if (!a || !existsSync(f)) continue;
  const { shots, scan } = JSON.parse(readFileSync(f, 'utf8')), c = n0(), notes = [], truth = boxes[a.box];
  shots.forEach((shot) => {
    const known = a.shots.find((x) => x.file === shot.file), f = shot.factor ?? 1, w = { ...known, y: known.y * f }, pitch = a.pitch * f, u = pitch / 155.3, top = a.top * f, bottom = a.bottom * f, list = order[a.box][w.tab]; c.shots++;
    const s = shot.screen, say = (k, right) => { const ok = s[k]?.value === right; if (ok && !s[k].reasons.length) c[k]++; else notes.push(`${shot.file}: ${k} read ${s[k]?.value} (${s[k]?.reasons}), known ${right}`); if (!ok && s[k] && s[k].value != null && !s[k].reasons.length) c.countSilent++; };
    say('tab', w.tab); say('count', w.count); say('filter', false);
    // From the place of the screenshot in the list, each tile that it shows whole or in part.
    const last = Math.max(...shot.tiles.map((t) => t.row), 12), used = new Set();
    for (let row = -2; row <= last + 2; row++) for (let col = 0; col < 4; col++) {
      const right = list[(w.firstRow + row) * 4 + col], y = w.y + row * pitch; if (right === undefined || w.firstRow + row < 0) continue;
      const whole = y - 3 * u >= top - 1.5 * u && y + 138 * u <= bottom + 1.5 * u, t = shot.tiles.find((x) => x.col === col && Math.abs(x.y - y) < 0.2 * pitch);
      if (t) used.add(t); if (!t && !whole) continue;
      const at = `${shot.file} row ${row} col ${col} ${right}`; if (whole) c.whole++; else c.cut++;
      if (!t) { c.lost++; notes.push(`${at}: whole tile not read`); continue; }
      let wrong = 0, silent = 0;
      if (twin(t.read.key) !== twin(right)) { wrong++; if (t.read.sure) silent++; if (whole) { c.pairWrong++; if (t.read.sure) c.pairSilent++; notes.push(`${at}: read as ${t.read.key} ${t.read.sure ? 'SILENT' : t.read.reasons}`); } }
      if (whole && !t.read.sure) { c.pairDoubt++; if (twin(t.read.key) === twin(right)) notes.push(`${at}: doubtful pair, ${t.read.reasons} t ${t.read.best.t} p ${t.read.best.p}`); }
      for (const k of KINDS) { const v = t.progress[k]; if (!v) continue; const bad = v.value !== truth[right][k], flag = v.reasons.length > 0;
        if (bad) { wrong++; if (!flag) silent++; }
        if (!whole) continue;
        const b = (c.by[k] ??= { read: 0, wrong: 0, silent: 0, doubt: 0 }); c.values++; b.read++;
        if (bad) { c.valueWrong++; b.wrong++; if (!flag) { c.valueSilent++; b.silent++; } } if (flag) { c.valueDoubt++; b.doubt++; }
        if (bad || flag) notes.push(`${at}: ${k} read ${v.value}, known ${truth[right][k]}${flag ? ` (${v.reasons})` : ' SILENT'}`); }
      if (!whole) { if (wrong) c.cutWrong++; if (silent) c.cutSilent++; if (silent) notes.push(`${at}: cut tile, wrong SILENT`); }
    }
    const extra = shot.tiles.filter((t) => !used.has(t)).length; if (extra) notes.push(`${shot.file}: ${extra} tiles where there is none`);
    if (s.list && s.scrollBar && shot.tiles.length) { const t = shot.tiles[0], row = rowInList(t.y, s.scrollBar, shot.pitch, w.count, s.list); if (Math.abs(row - (w.firstRow + t.row)) < 0.4) c.place++; else notes.push(`${shot.file}: place in the list ${row.toFixed(2)}, known ${w.firstRow + t.row}`); }
  });
  const kinds = Object.entries(c.by).filter(([, b]) => b.wrong || b.doubt).map(([k, b]) => `${k} ${b.wrong}/${b.silent}/${b.doubt}`).join(', ');
  const num = (v, w) => String(v).padStart(w);
  if (!process.env.SHORT) console.log(name.padEnd(12), num(c.shots, 5), '|', num(c.whole, 5), num(c.lost, 4), '|', num(c.pairWrong, 10), num(c.pairSilent, 6), num(c.pairDoubt, 5), '|', num(c.valueWrong, 11), num(c.valueSilent, 6), num(c.valueDoubt, 5), (': ' + kinds).padEnd(30), '|', num(c.cut, 8), num(c.cutWrong, 5), num(c.cutSilent, 6), '|', num(c.tab, 3), num(c.count, 5) + (c.countSilent ? '!' + c.countSilent : ''), num(c.filter, 6), num(c.place, 5), '|', shots.map((s) => s.ms).sort((x, y) => x - y)[shots.length >> 1].toFixed(0));
  if (!process.env.SHORT && !version.includes('@') && ['fr-720', 'fr-1080', 'fr-1440', 'fr-16:9', 'fr-tablet', 'ko', 'zh', 'iphone'].includes(name)) {
    const keys = new Set(scan.lines.map((l) => l.key)), gone = Object.keys(truth).filter((k) => !keys.has(k)); let wrong = 0, silent = 0, doubt = 0; const doubtPairs = scan.lines.filter((l) => l.reasons.length).length;
    for (const l of scan.lines) for (const k of KINDS) { const v = l.values[k]; if (!v) continue; const bad = v.value !== truth[l.key]?.[k]; if (v.reasons.length) doubt++; if (bad) { wrong++; if (!v.reasons.length) { silent++; notes.push(`SCAN ${l.key} ${k} ${v.value}, known ${truth[l.key]?.[k]} SILENT`); } } }
    console.log(`   as one scan: ${keys.size} pairs, ${gone.length} missing${gone.length && gone.length < 9 ? ` (${gone.join(' ')})` : ''}, ${scan.lines.filter((l) => !truth[l.key]).length} not in the box, ${doubtPairs} doubtful | values: ${wrong} wrong, ${silent} without a flag, ${doubt} doubtful | announced ${JSON.stringify(scan.counts)}`);
  }
  for (const x of notes.slice(0, limit)) console.log('     ' + x); if (limit && notes.length > limit) console.log(`     and ${notes.length - limit} more`);
  for (const k in c) if (typeof c[k] === 'number') sum[k] = (sum[k] ?? 0) + c[k];
}
const pc = (n, of) => (of ? ((100 * n) / of).toFixed(2) + '%' : '-');
console.log(`ALL ${version}: ${sum.shots} screenshots, ${sum.whole} whole tiles, ${sum.lost} not read | pairs: ${sum.pairWrong} wrong, ${sum.pairSilent} silent, ${sum.pairDoubt} doubtful (${pc(sum.pairDoubt, sum.whole)}) | ${sum.values} values: ${sum.valueWrong} wrong, ${sum.valueSilent} silent, ${sum.valueDoubt} doubtful (${pc(sum.valueDoubt, sum.values)}) | cut tiles read ${sum.cut}, silent ${sum.cutSilent} | tab ${sum.tab}, count ${sum.count}, filter ${sum.filter}, place ${sum.place}`);
