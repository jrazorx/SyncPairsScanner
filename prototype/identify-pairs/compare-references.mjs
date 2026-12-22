// PROTOTYPE, throwaway. Which pairs look alike? Compares the reference images with each other, no screenshot involved.
//
//   node compare-references.mjs
//
// Each picture plays the tile in turn, over the backgrounds the game uses, and is compared with all the others.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AREAS, correlate, loadReference, visibleCells } from './recognise.js';
import { isMainThread, referenceFile, runPool, serveJobs } from './lib-node.mjs';
import { OUT } from './paths.mjs';

// Gold, silver, and two tints of the rainbow of EX tiles. The Pokemon sits on a tint of its type.
const BACKGROUNDS = [[244, 206, 92], [203, 204, 217], [255, 190, 200], [170, 235, 215]];

function blocks(file) {
  const bytes = new Uint8Array(file);
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)));
  const out = {};
  let at = 4 + length;
  for (const b of header.blocks) { out[b.name] = bytes.subarray(at, at + b.bytes); at += b.bytes; }
  return out;
}

let reference, raw;
serveJobs(import.meta.url, ({ name, from, to }, file) => {
  if (!reference) { reference = loadReference(file); raw = blocks(file); }
  const size = visibleCells(AREAS[name]).length, set = reference[name], out = [];
  for (let i = from; i < to; i++) {
    const best = new Float32Array(set.count).fill(-1);
    for (const colour of name === 'trainer' ? BACKGROUNDS : [BACKGROUNDS[1], [120, 120, 120]]) {
      const tile = new Float32Array(size * 3);
      for (let k = 0; k < size; k++) for (let c = 0; c < 3; c++) tile[k * 3 + c] = raw[`${name}Opaque`][i * size + k] ? raw[name][(i * size + k) * 3 + c] : colour[c];
      const scores = correlate(tile, set);
      for (let j = 0; j < set.count; j++) best[j] = Math.max(best[j], scores[j]);
    }
    out.push(best);
  }
  return out;
});

if (isMainThread) {
  const file = referenceFile();
  const ref = loadReference(file);
  const table = async (name) => {
    const n = ref[name].count, jobs = [];
    for (let from = 0; from < n; from += 40) jobs.push({ name, from, to: Math.min(n, from + 40) });
    return (await runPool(new URL(import.meta.url), jobs, { data: file })).flat();
  };
  const T = await table('trainer'), C = await table('circle'), P5 = await table('pentagon');
  const P = (i, j) => {
    const a = ref.pentagonOf.get(i), b = ref.pentagonOf.get(j);
    return Math.max(C[i][j], a !== undefined && b !== undefined ? P5[a][b] : -1);
  };

  const small = (name) => { const s = ref[name]; return [...s.used].filter((n) => n < s.size * 0.6).length; };
  console.log(`pictures with little to compare (under 60% opaque): trainer ${small('trainer')}, circle ${small('circle')}`);

  const rivals = [];
  for (const a of ref.pairs) for (const b of ref.pairs) {
    if (a === b) continue;
    let worst = null;
    for (const look of a.looks.length ? a.looks : [null]) for (const stage of a.pokemon) {
      const t = look === null || !b.looks.length ? null : Math.max(...b.looks.map((l) => T[look][l]));
      const p = Math.max(...b.pokemon.map((l) => P(stage, l)));
      const sum = (t ?? 0) + p;
      if (!worst || sum > worst.sum) worst = { t, p, sum };
    }
    rivals.push({ a, b, ...worst });
  }
  const both = rivals.filter((r) => r.t !== null && r.a.key < r.b.key).sort((x, y) => y.sum - x.sum);
  const sameMarks = (r) => (r.a.role === r.b.role ? 'same role' : 'other role') + ', ' + (r.a.type === r.b.type ? 'same type' : 'other type');
  console.log(`\nPairs whose trainer AND Pokemon both look alike (over 0.80 each): ${both.filter((r) => r.t > 0.8 && r.p > 0.8).length}`);
  for (const r of both.filter((r) => r.t > 0.8 && r.p > 0.8)) console.log(`  trainer ${r.t.toFixed(3)}  Pokemon ${r.p.toFixed(3)}  ${r.a.name}  /  ${r.b.name}  (${sameMarks(r)})`);

  const sameTrainer = both.filter((r) => r.t > 0.97).sort((x, y) => y.p - x.p);
  console.log(`\nSame trainer picture (over 0.97), closest Pokemon: ${sameTrainer.length} couples`);
  for (const r of sameTrainer.slice(0, 14)) console.log(`  Pokemon ${r.p.toFixed(3)}  ${r.a.name}  /  ${r.b.name}  (${sameMarks(r)})`);
  const samePokemon = both.filter((r) => r.p > 0.97).sort((x, y) => y.t - x.t);
  console.log(`\nSame Pokemon picture (over 0.97), closest trainer: ${samePokemon.length} couples`);
  for (const r of samePokemon.slice(0, 24)) console.log(`  trainer ${r.t.toFixed(3)}  ${r.a.name}  /  ${r.b.name}  (${sameMarks(r)})`);

  console.log('\nThe Player: ordinary pairs with the same Pokemon picture (over 0.90)');
  for (const a of ref.pairs.filter((p) => p.player)) {
    const list = rivals.filter((r) => r.a === a && r.p > 0.9);
    console.log(`  ${a.name} [${a.key}] ${a.role}, ${a.type}:`, list.map((r) => `${r.b.name} (${sameMarks(r)}, ${r.p.toFixed(3)})`).join('; ') || 'none');
  }
  writeFileSync(join(OUT, 'lookalikes.json'), JSON.stringify(both.slice(0, 200).map((r) => ({ a: r.a.key, b: r.b.key, names: [r.a.name, r.b.name], trainer: +r.t.toFixed(4), pokemon: +r.p.toFixed(4) })), null, 1));
}
