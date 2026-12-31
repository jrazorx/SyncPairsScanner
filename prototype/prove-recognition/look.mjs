// PROTOTYPE, throwaway. Distances behind the readings, to see where the limits stand.   node look.mjs <version> <series...>
import { readFileSync } from 'node:fs'; import { join } from 'node:path'; import { HOME, SERIES, pick } from './series.mjs';
const [version, ...names] = process.argv.slice(2), { order, boxes, answers } = JSON.parse(readFileSync(join(HOME, 'answers.json'), 'utf8'));
const q = (l, p) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor(p * (s.length - 1))].toFixed(2) : '-'; }, line = (l) => `median ${q(l, 0.5)}, 99% ${q(l, 0.99)}, most ${q(l, 1)}`, low = (l) => `median ${q(l, 0.5)}, 1% ${q(l, 0.01)}, least ${q(l, 0)}`;
for (const name of pick(names)) {
  const { shots } = JSON.parse(readFileSync(join(HOME, 'readings', version, name.replace(':', '-') + '.json'), 'utf8'));
  const g = { level: [], digit: [], count: [], star: [], ex: [] }, s = { level: [], digit: [], count: [], star: [], ex: [] }, shape = { hexagon: [], swirl: [] }, t = [], p = [], digits = {};
  for (const shot of shots) {
    for (const d of shot.screen.count?.details ?? []) { g.count.push(d.gap); s.count.push(d.side); }
    for (const x of shot.tiles) {
      if (x.read.best.t != null) t.push(x.read.best.t); p.push(x.read.best.p);
      const { level, cap, stars } = x.progress; g.level.push(level.details.digit.gap); s.level.push(level.details.digit.side); shape[level.value > 5 ? 'swirl' : 'hexagon'].push(level.details.shape.swirl);
      for (const d of [stars.details.four, stars.details.five]) { g.star.push(d.gap); s.star.push(d.side); }
      for (const d of (Array.isArray(cap?.details) ? cap.details : []).slice(-2)) { g.digit.push(d.gap); s.digit.push(d.side); (digits[d.value] ??= []).push(d.gap); }
    }
  }
  console.log(`${name}: trainer ${line(t)} | Pokemon ${line(p)}`);
  for (const k of ['level', 'digit', 'count', 'star']) if (g[k].length) console.log(`   ${k.padEnd(6)} gap ${line(g[k])} | side ${low(s[k])}`);
  console.log(`   hexagon ${line(shape.hexagon)} | swirl ${low(shape.swirl)}${Object.keys(digits).length ? ' | cap digits ' + Object.entries(digits).map(([d, l]) => `${d}: ${q(l, 0.5)} to ${q(l, 1)}`).join(', ') : ''}`);
}
