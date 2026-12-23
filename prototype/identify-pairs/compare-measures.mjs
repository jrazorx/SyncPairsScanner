// PROTOTYPE, throwaway. Would another way to compare two pictures do better?
//
//   node compare-measures.mjs            every tile
//   node compare-measures.mjs --bright   without the dimmed tiles
//
// Every measure gets the same tiles, the same samples, the same list and the same rule: a reading is sure when exactly
// one pair fits. The limits are 1.2 times the largest difference of a right pair on the setup pairs, and the rates are
// counted on the other pairs. Left out: the Player's pairs, which have no trainer picture, and the twins.
import { AREAS, CELL, alignGrid, findTiles, loadReference, ratePairs, scoreTile, twinsOf, visibleCells } from './recognise.js';
import { isMainThread, isSetupPair, loadScreenshot, referenceFile, runPool, serveJobs } from './lib-node.mjs';
import { byShot, truthOf } from './read-all.mjs';

const MEASURES = ['Colours, brightness and contrast matched (kept)', 'Correlation score, the formula of OpenCV', 'The same, trainer and Pokemon in one piece', 'Colours as they are', 'Fingerprint of light and dark'];
const NONE = 1e6;

/** The colours of the reference file, before anything is prepared. */
function open(file) {
  const bytes = new Uint8Array(file), length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length))), blocks = {};
  let at = 4 + length;
  for (const b of header.blocks) { blocks[b.name] = bytes.subarray(at, at + b.bytes); at += b.bytes; }
  const raw = {};
  for (const name of ['trainer', 'circle', 'pentagon']) {
    const cells = visibleCells(AREAS[name]), next = [];
    cells.forEach((cell, i) => { if (cells[i + 1] === cell + 1 && (cell + 1) % AREAS[name].cols) next.push(i); });
    raw[name] = { rgb: blocks[name], opaque: blocks[name + 'Opaque'], size: cells.length, count: blocks[name + 'Opaque'].length / cells.length, next };
  }
  const reference = loadReference(file);
  return { ...reference, raw, twins: new Set(twinsOf(reference.pairs).flat().map((p) => p.key)) };
}

/** The other measures for one part of a tile, and the sums from which two parts can be compared in one piece. */
function measure(tile, { rgb, opaque, size, count, next }) {
  const plain = new Float32Array(count), print = new Float32Array(count), sums = new Float64Array(count * 6);
  for (let index = 0; index < count; index++) {
    const at = index * size;
    let n = 0, st = 0, stt = 0, sr = 0, srr = 0, str = 0, far = 0, bits = 0, other = 0;
    for (let i = 0; i < size; i++) if (opaque[at + i]) for (let c = 0; c < 3; c++) {
      const t = tile[i * 3 + c], r = rgb[(at + i) * 3 + c];
      n++; st += t; stt += t * t; sr += r; srr += r * r; str += t * r; far += Math.abs(t - r);
    }
    for (const i of next) if (opaque[at + i] && opaque[at + i + 1]) for (let c = 0; c < 3; c++) {
      bits++;
      if (tile[i * 3 + c] > tile[i * 3 + 3 + c] !== rgb[(at + i) * 3 + c] > rgb[(at + i) * 3 + 3 + c]) other++;
    }
    const enough = n >= size * 0.6;
    plain[index] = enough ? far / n : NONE;
    print[index] = enough && bits ? other / bits : NONE;
    sums.set([enough ? n : 0, st, stt, sr, srr, str], index * 6);
  }
  return { plain, print, sums };
}
function together(a, i, b, j) {
  if (!a[i * 6] || !b[j * 6]) return NONE;
  const [n, st, stt, sr, srr, str] = [0, 1, 2, 3, 4, 5].map((k) => a[i * 6 + k] + b[j * 6 + k]);
  return 1 - (str - (st * sr) / n) / Math.sqrt((stt - (st * st) / n) * (srr - (sr * sr) / n));
}

let R;
serveJobs(import.meta.url, ({ screenshot }, file) => {
  R ??= open(file);
  const shot = loadScreenshot(screenshot), grid = alignGrid(shot, findTiles(shot, R.layout), R), scale = grid.pitch / CELL, out = [];
  for (const { x, y } of grid.tiles) {
    const { tile } = truthOf(screenshot, x, y, grid.pitch), truth = tile && R.pairs.findIndex((p) => p.key === tile.pair);
    if (!tile || R.pairs[truth].player || R.twins.has(tile.pair)) continue;
    const s = scoreTile(shot, x, y, scale, R), { rated } = ratePairs(s, R);
    const [t, c, p] = ['trainer', 'circle', 'pentagon'].map((k) => measure(s[k].sample, R.raw[k]));
    const best = (list, get) => list.reduce((m, i) => Math.min(m, get(i)), NONE);
    const pokemon = (pair, ofCircle, ofPentagon) => Math.min(best(pair.pokemon, ofCircle), best(pair.pokemon.filter((i) => R.pentagonOf.has(i)), (i) => ofPentagon(R.pentagonOf.get(i))));
    const values = new Float32Array(R.pairs.length * MEASURES.length * 2);
    R.pairs.forEach((pair, k) => {
      const rows = [
        [rated[k].t ?? NONE, rated[k].p],
        [best(pair.looks, (i) => 1 - s.trainer.scores[i]), pokemon(pair, (i) => 1 - s.circle.scores[i], (i) => 1 - s.pentagon.scores[i])],
        [best(pair.looks, (l) => pokemon(pair, (i) => together(t.sums, l, c.sums, i), (i) => together(t.sums, l, p.sums, i))), 0],
        [best(pair.looks, (i) => t.plain[i]), pokemon(pair, (i) => c.plain[i], (i) => p.plain[i])],
        [best(pair.looks, (i) => t.print[i]), pokemon(pair, (i) => c.print[i], (i) => p.print[i])],
      ];
      rows.forEach((row, m) => values.set(row, (k * MEASURES.length + m) * 2));
    });
    out.push({ truth, setup: isSetupPair(tile.pair), dimmed: tile.band === 'dimmed', values, extra: Uint8Array.from(rated, (r) => (r.roleFits && r.typeFits ? 1 : 0)) });
  }
  return out;
});

if (isMainThread) {
  const tiles = (await runPool(new URL(import.meta.url), [...byShot.keys()].map((screenshot) => ({ screenshot })), { data: referenceFile() })).flat().filter((t) => !t.dimmed || !process.argv.includes('--bright'));
  const at = (tile, k, m, part) => tile.values[(k * MEASURES.length + m) * 2 + part];
  const others = tiles.filter((t) => !t.setup), pct = (n) => `${((100 * n) / others.length).toFixed(1)}%`;
  console.log(`limits from ${tiles.length - others.length} tiles, rates on ${others.length}, of which ${others.filter((t) => t.dimmed).length} dimmed`);
  MEASURES.forEach((name, m) => {
    const limits = m === 0 ? [14, 20] : [0, 1].map((part) => 1.2 * Math.max(...tiles.filter((t) => t.setup).map((t) => at(t, t.truth, m, part))) || 1);
    for (const extra of [false, true]) {
      let wrong = 0, doubtful = 0, silent = 0, unknown = 0;
      for (const t of others) {
        let best = -1, low = Infinity; const fits = [];
        for (let k = 0; k < t.extra.length; k++) {
          const a = at(t, k, m, 0) / limits[0], b = at(t, k, m, 1) / limits[1], ok = !extra || t.extra[k];
          if (a + b + (ok ? 0 : 1) < low) { low = a + b + (ok ? 0 : 1); best = k; }
          if (a <= 1 && b <= 1 && ok) fits.push(k);
        }
        const rest = fits.filter((k) => k !== t.truth);
        wrong += best !== t.truth; doubtful += fits.length !== 1; silent += fits.length === 1 && rest.length === 1; unknown += rest.length === 1;
      }
      console.log(`${(name + (extra ? ' + role and type' : '')).padEnd(66)} wrong ${pct(wrong)}  doubtful ${pct(doubtful)}  not flagged ${silent}  not flagged if the pair is missing ${pct(unknown)}   limits ${limits.map((l) => l.toFixed(3))}`);
    }
  });
}
