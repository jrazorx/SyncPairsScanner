// PROTOTYPE, throwaway. Error and doubt rates.
//
//   node evaluate.mjs             the setup pairs, used to choose the limits
//   node evaluate.mjs --final     the other pairs, measured once the limits are frozen
import { LIMITS, checkAvatar, decide, gather, loadReference } from './recognise.js';
import { isSetupPair, referenceFile } from './lib-node.mjs';
import { readAll, truthOf } from './read-all.mjs';

const final = process.argv.includes('--final');
const reference = loadReference(referenceFile());
const shots = await readAll();
const byKey = new Map(reference.pairs.map((p) => [p.key, p]));
const q = (list, p) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(p * (s.length - 1))] : NaN; };
const f = (v) => (Number.isFinite(v) ? v.toFixed(1) : '-');

/** The same list without one pair, as if that pair had just come out and the scanner did not know it. */
const without = (key) => {
  const pairs = reference.pairs.filter((p) => p.key !== key), known = new Set(pairs.flatMap((p) => p.looks));
  return { ...reference, pairs, unknown: new Set(byKey.get(key).looks.filter((i) => !known.has(i))) };
};

const rows = [];
for (const s of shots) for (const t of s.tiles) {
  const { tile, whole } = truthOf(s.screenshot, t.x, t.y, s.pitch);
  if (!tile) continue;
  const portrait = t.scores.trainer.sample;
  const read = { ...decide(t.scores, reference), portrait }, unknown = { ...decide(t.scores, without(tile.pair)), portrait };
  const right = [read.best, read.second].find((r) => r.pair.key === tile.pair);
  const place = Math.round(t.rowInList) * 4 + t.col;
  read.place = place;
  rows.push({ rowError: t.rowInList - tile.row, tab: tile.tab, shot: s.screenshot, tile, whole, truth: byKey.get(tile.pair), read, unknown, right });
}
// The scanner sees one tab at a time, and all the tiles of it, whatever the split.
for (const tab of new Set(rows.map((r) => r.tab))) {
  const list = rows.filter((r) => r.tab === tab);
  checkAvatar(list.map((r) => r.read), reference);
  // One unknown pair at a time, among readings that are otherwise the usual ones.
  for (const r of list) if (r.unknown.pair.player) checkAvatar([...list.filter((o) => o !== r).map((o) => ({ ...o.read })), r.unknown], reference);
}
const mine = rows.filter((r) => isSetupPair(r.tile.pair) !== final);
const name = (r) => `${r.truth.name} [${r.tile.tab} ${r.shot}${r.whole ? '' : ', cut'}]`;
const report = (title, list) => {
  const wrong = list.filter((r) => r.read.pair.key !== r.tile.pair), doubtful = list.filter((r) => !r.read.sure);
  const silent = wrong.filter((r) => r.read.sure), silentUnknown = list.filter((r) => r.unknown.sure);
  console.log(`\n${title}: ${list.length} tiles, ${new Set(list.map((r) => r.tile.pair)).size} pairs`);
  console.log(`  wrong pair ${wrong.length}, of which not flagged ${silent.length}`);
  console.log(`  doubtful ${doubtful.length} (${((100 * doubtful.length) / list.length).toFixed(1)}%), of which the pair was right anyway ${doubtful.filter((r) => r.read.pair.key === r.tile.pair).length}`);
  console.log(`  if the pair were missing from the list: read as another one without a doubt ${silentUnknown.length}`);
  const ok = list.filter((r) => r.right);
  const t = ok.filter((r) => r.right.t !== null).map((r) => r.right.t), p = ok.map((r) => r.right.p);
  console.log(`  right picture, difference: trainer median ${f(q(t, 0.5))}, 99% ${f(q(t, 0.99))}, max ${f(q(t, 1))}  |  Pokemon median ${f(q(p, 0.5))}, 99% ${f(q(p, 0.99))}, max ${f(q(p, 1))}`);
  for (const r of doubtful) console.log(`    doubt: ${name(r)} -> ${r.read.pair.name}${r.read.pair.key === r.tile.pair ? '' : ' (WRONG)'}: ${r.read.reasons.join(', ')} (t ${f(r.read.best.t ?? NaN)}, p ${f(r.read.best.p)}, role ${r.read.roleSeen})`);
  for (const r of silent) console.log(`    SILENT: ${name(r)} -> ${r.read.pair.name}`);
  for (const r of silentUnknown) console.log(`    unknown pair not noticed: ${name(r)} -> ${r.unknown.pair.name} (t ${f(r.unknown.best.t ?? NaN)}, p ${f(r.unknown.best.p)})`);
};
console.log(final ? 'FINAL: pairs that were not used to set anything' : 'SETUP pairs', JSON.stringify(LIMITS));
report('Bright tiles', mine.filter((r) => r.tile.band !== 'dimmed'));
report('Dimmed tiles', mine.filter((r) => r.tile.band === 'dimmed'));

// How much room is there around the limits? The closest wrong pairs, role and type left aside.
const rivals = mine.flatMap((r) => [r.read.best, r.read.second].filter((x) => x.pair.key !== r.tile.pair && x.t !== null).map((x) => ({ r, x })));
console.log('\nclosest wrong pairs:', rivals.sort((a, b) => Math.max(a.x.t / LIMITS.trainer, a.x.p / LIMITS.pokemon) - Math.max(b.x.t / LIMITS.trainer, b.x.p / LIMITS.pokemon)).slice(0, 8).map(({ r, x }) => `${r.truth.name} / ${x.pair.name}: t ${f(x.t)}, p ${f(x.p)}, role ${x.roleFits ? 'same' : 'differs'}, type ${x.typeFits ? 'same' : 'differs'}`).join('\n  '));

const avatars = mine.filter((r) => r.truth.player);
console.log('\nPlayer pairs:', avatars.map((r) => `${r.truth.name} [${r.tab}] closest trainer ${f(r.read.closestTrainer)}, same avatar elsewhere ${f(r.read.avatarGap ?? NaN)}, ${r.read.sure ? 'sure' : 'doubt'}`).join('\n  '));

// ---- The same thing pair by pair, which is what the player gets ----
console.log('\nplace in the list from the scroll bar: worst error', Math.max(...rows.map((r) => Math.abs(r.rowError))).toFixed(2), 'row');
for (const tab of new Set(rows.map((r) => r.tab))) {
  const list = rows.filter((r) => r.tab === tab);
  const entries = gather(list.map((r) => ({ ...r.read })), reference);
  const shown = new Map(list.map((r) => [r.read.place, r.tile.pair]));
  const own = entries.filter((x) => isSetupPair(shown.get(x.place)) !== final);
  const wrong = own.filter((x) => x.pair.key !== shown.get(x.place)), doubt = own.filter((x) => !x.sure);
  console.log(`${tab}: ${own.length} places, ${new Set(own.map((x) => x.pair.key)).size} pairs, wrong ${wrong.length}, wrong and not flagged ${wrong.filter((x) => x.sure).length}, doubtful ${doubt.length} ${doubt.map((x) => `(${x.pair.name}: ${x.reasons.join(', ')})`).join(' ')}`);
}
