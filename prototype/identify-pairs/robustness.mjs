// PROTOTYPE, throwaway. What each part of the method brings, and what happens to screenshots that are not perfect.
//
//   node robustness.mjs techniques | dimmed | images
//
// The limits are the frozen ones: nothing is set here. Rates are given for the pairs that were not used to set them.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { decodePng } from './png.mjs';
import { CELL, LIMITS, PLACES, alignGrid, findTiles, loadReference, ratePairs, scoreTile } from './recognise.js';
import { isMainThread, isSetupPair, loadPokemon, loadScreenshot, loadTrainer, pairByKey, pairs, referenceFile, runPool, screenshotFiles, serveJobs } from './lib-node.mjs';
import { byShot, truthOf } from './read-all.mjs';

const trainerFiles = [...new Set(pairs.flatMap((p) => p.looks.map((l) => l.file)))];
const pokemonFiles = [...new Set(pairs.flatMap((p) => p.pokemon.map((l) => l.file)))];

/** The picture resized and compressed by ffmpeg, as another phone or a messaging app would. */
function resave(shot, { width = shot.width, quality }) {
  const height = Math.round((shot.height * width) / shot.width);
  const raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba'];
  const run = (args, input) => {
    const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { input, maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Error(String(r.stderr));
    return r.stdout;
  };
  let data = run([...raw, '-s', `${shot.width}x${shot.height}`, '-i', '-', '-vf', `scale=${width}:${height}:flags=bicubic`, ...(quality ? ['-q:v', String(quality), '-pix_fmt', 'yuvj420p', '-f', 'mjpeg', '-'] : [...raw, '-'])], shot.data);
  const bytes = data.length;
  if (quality) data = run(['-f', 'mjpeg', '-i', '-', ...raw, '-'], data);
  return { width, height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), bytes };
}

const alphaAt = (picture, x, y) => {
  const ix = Math.floor(x - 0.5), iy = Math.floor(y - 0.5), fx = x - 0.5 - ix, fy = y - 0.5 - iy;
  const a = (px, py) => (px < 0 || py < 0 || px >= picture.width || py >= picture.height ? 0 : picture.data[(py * picture.width + px) * 4 + 3] / 255);
  return (a(ix, iy) * (1 - fx) + a(ix + 1, iy) * fx) * (1 - fy) + (a(ix, iy + 1) * (1 - fx) + a(ix + 1, iy + 1) * fx) * fy;
};

/** Darkens the trainer and the Pokemon of one tile by half, as the EX Role tab does. The rest is left alone. */
function dim(shot, x, y, scale, { trainer, pokemon, frame }) {
  const inFrame = frame === 'pentagon' ? (u, v) => v > 82 + Math.abs(u - 105) * 0.55 && u > 77 && u < 135 && v < 134 : (u, v) => Math.hypot(u - 106.3, v - 103.7) < 25.5;
  for (let py = Math.floor(y); py < y + 140 * scale; py++)
    for (let px = Math.floor(x); px < x + 145 * scale; px++) {
      if (px < 0 || py < 0 || px >= shot.width || py >= shot.height) continue;
      const u = (px + 0.5 - x) / scale, v = (py + 0.5 - y) / scale;
      if (u < 37 && v > 43 && v < 62) continue; // the role icon stays bright
      const place = inFrame(u, v) ? PLACES[frame] : Math.hypot(u - 106.3, v - 103.7) < 31 ? null : PLACES.trainer;
      const picture = place === PLACES.trainer ? trainer : pokemon;
      if (!place || !picture) continue;
      const k = 1 - 0.5 * alphaAt(picture, ((u - place.dx) * picture.width) / place.side, ((v - place.dy) * picture.width) / place.side);
      for (let c = 0; c < 3; c++) shot.data[(py * shot.width + px) * 4 + c] *= k;
    }
}

let reference;
const TECHNIQUES = {
  'trainer alone': (r) => [r.t ?? 255, r.t !== null && r.t <= LIMITS.trainer],
  'Pokemon alone': (r) => [r.p, r.p <= LIMITS.pokemon],
  'trainer + Pokemon': (r, seen) => [seen.t(r) / LIMITS.trainer + r.p / LIMITS.pokemon, seen.trainerFits(r) && r.p <= LIMITS.pokemon],
  'trainer + Pokemon + role': (r, seen) => [seen.t(r) / LIMITS.trainer + r.p / LIMITS.pokemon + !r.roleFits, seen.trainerFits(r) && r.p <= LIMITS.pokemon && r.roleFits],
  'trainer + Pokemon + role + type': (r, seen) => [seen.t(r) / LIMITS.trainer + r.p / LIMITS.pokemon + !r.roleFits + !r.typeFits, seen.trainerFits(r) && r.p <= LIMITS.pokemon && r.roleFits && r.typeFits],
};

serveJobs(import.meta.url, (job, file) => {
  reference ??= loadReference(file);
  let shot = job.raw ? decodePng(readFileSync(screenshotFiles.get(job.screenshot)), { convertProfile: false }) : loadScreenshot(job.screenshot), bytes = 0;
  const ratio = (job.width ?? shot.width) / shot.width;
  if (job.width || job.quality) ({ bytes } = shot = resave(shot, job));
  const read = () => {
    const grid = alignGrid(shot, findTiles(shot, reference.layout), reference);
    return { grid, scale: grid.pitch / CELL, tiles: grid.tiles.map((t) => ({ ...t, ...truthOf(job.screenshot, t.x / ratio, t.y / ratio, grid.pitch / ratio) })).filter((t) => t.tile) };
  };
  let { scale, tiles } = read();
  if (job.dimmed) {
    for (const t of tiles) {
      const pair = pairByKey.get(t.tile.pair);
      if (pair.roleEX) continue;
      const right = ratePairs(scoreTile(shot, t.x, t.y, scale, reference), reference).rated.find((r) => r.pair.key === pair.key);
      dim(shot, t.x, t.y, scale, { trainer: right.look >= 0 ? loadTrainer(trainerFiles[right.look]) : null, pokemon: loadPokemon(pokemonFiles[right.picture]), frame: right.frame });
    }
    ({ scale, tiles } = read());
  }
  return {
    bytes,
    wholeTiles: new Set(tiles.filter((t) => t.whole).map((t) => `${t.row},${t.col}`)).size,
    tiles: tiles.filter((t) => t.whole).map((t) => {
      const { rated, closestTrainer } = ratePairs(scoreTile(shot, t.x, t.y, scale, reference), reference);
      const seen = { t: (r) => r.t ?? (closestTrainer > LIMITS.avatar ? LIMITS.trainer / 2 : 3 * LIMITS.trainer), trainerFits: (r) => (r.t === null ? closestTrainer > LIMITS.avatar : r.t <= LIMITS.trainer) };
      const right = rated.find((r) => r.pair.key === t.tile.pair);
      const out = { why: [right.t !== null && !(right.t <= LIMITS.trainer) && 'trainer', !(right.p <= LIMITS.pokemon) && 'Pokemon', !right.roleFits && 'role', !right.typeFits && 'type'].filter(Boolean).join(' + ') || 'another pair fits too', pair: t.tile.pair, place: t.tile.row * 4 + t.tile.col, band: t.tile.band, tab: t.tile.tab, t: right.t, p: right.p, by: {} };
      for (const [name, rate] of Object.entries(TECHNIQUES)) {
        let best, bestScore = Infinity, wrongScore = Infinity, fits = 0;
        for (const r of rated) {
          const [score, fit] = rate(r, seen);
          if (fit) fits++;
          if (score < bestScore) { bestScore = score; best = r.pair.key; }
          if (r.pair.key !== t.tile.pair && score < wrongScore) wrongScore = score;
        }
        out.by[name] = { best, sure: fits === 1, right: rate(right, seen)[0], wrong: wrongScore };
      }
      return out;
    }),
  };
});

if (isMainThread && process.argv[1].endsWith('robustness.mjs')) {
  const url = new URL(import.meta.url), data = referenceFile(), all = [...byShot.keys()];
  const levelUp = all.filter((s) => byShot.get(s)[0].tab === 'level-up');
  const run = (change, shots = all) => runPool(url, shots.map((screenshot) => ({ screenshot, ...change })), { data });
  const q = (list, p) => { const s = list.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.floor(p * (s.length - 1))].toFixed(1) : '-'; };
  const twin = (key) => key.startsWith('001|0869'); // nothing tells these two apart: counted on their own
  const line = (title, tiles, name = 'trainer + Pokemon + role + type') => {
    const list = tiles.filter((t) => !twin(t.pair)), wrong = list.filter((t) => t.by[name].best !== t.pair), doubt = list.filter((t) => !t.by[name].sure);
    console.log(`${title.padEnd(34)} ${String(list.length).padStart(5)} tiles  wrong ${String(wrong.length).padStart(3)}  not flagged ${String(wrong.filter((t) => t.by[name].sure).length).padStart(3)}  doubtful ${String(doubt.length).padStart(4)} (${((100 * doubt.length) / list.length).toFixed(1)}%)`);
  };
  const held = (results) => results.flatMap((r) => r.tiles).filter((t) => !isSetupPair(t.pair));

  const part = process.argv[2] ?? 'techniques';
  const plain = await run({});
  if (part === 'techniques') {
  console.log('--- What each part brings, on the held-out pairs (the two Player & Alcremie left out)');
  for (const name of Object.keys(TECHNIQUES)) line(name, held(plain), name);
  console.log('\n--- Room between the right pair and the best wrong one (sum of the differences, 1 = one limit)');
  for (const name of Object.keys(TECHNIQUES)) {
    const list = held(plain).filter((t) => !twin(t.pair)).map((t) => t.by[name]);
    console.log(`${name.padEnd(34)} right: median ${q(list.map((x) => x.right), 0.5)}, max ${q(list.map((x) => x.right), 1)}   best wrong: min ${q(list.map((x) => x.wrong), 0)}, 1% ${q(list.map((x) => x.wrong), 0.01)}, median ${q(list.map((x) => x.wrong), 0.5)}   smallest gap ${Math.min(...list.map((x) => x.wrong - x.right)).toFixed(2)}`);
  }
  }

  if (part === 'dimmed') {
  console.log('--- Level Up tiles of the pairs without an EX Role, darkened by half');
  const dark = await run({ dimmed: true }, levelUp);
  const noRole = dark.flatMap((r) => r.tiles).filter((t) => !pairByKey.get(t.pair).roleEX);
  line('all pairs', noRole);
  line('held-out pairs', noRole.filter((t) => !isSetupPair(t.pair)));
  const real = new Map(plain.flatMap((r) => r.tiles).filter((t) => t.band === 'dimmed').map((t) => [t.pair, t]));
  const both = noRole.filter((t) => real.has(t.pair));
  console.log(`  right picture, difference: trainer median ${q(noRole.map((t) => t.t), 0.5)}, max ${q(noRole.map((t) => t.t), 1)}; Pokemon median ${q(noRole.map((t) => t.p), 0.5)}, max ${q(noRole.map((t) => t.p), 1)}`);
  console.log(`  the ${both.length} of them also photographed dimmed: trainer ${q(both.map((t) => t.t), 0.5)} against ${q(both.map((t) => real.get(t.pair).t), 0.5)} on the real ones, Pokemon ${q(both.map((t) => t.p), 0.5)} against ${q(both.map((t) => real.get(t.pair).p), 0.5)}`);
  }

  // What makes the right pair doubtful on very compressed screenshots.
  if (part === 'reasons') for (const quality of [14, 20, 28]) {
    const r = await run({ quality }), list = r.flatMap((x) => x.tiles).filter((t) => !twin(t.pair) && !t.by['trainer + Pokemon + role + type'].sure), n = {};
    for (const t of list) n[t.why] = (n[t.why] ?? 0) + 1;
    console.log(`JPEG q ${quality}, ${(r.reduce((s, x) => s + x.bytes, 0) / r.length / 1024).toFixed(0)} KB: ${list.length} doubtful`, n);
  }

  if (part === 'images') {
  console.log('--- Screenshots that are not perfect, all pairs');
  const visible = plain.reduce((s, r) => s + r.wholeTiles, 0);
  for (const [title, change] of [
    ['as taken', {}], ['colour profile ignored', { raw: true }], ['JPEG, light (q 3)', { quality: 3 }], ['JPEG, usual (q 6)', { quality: 6 }], ['JPEG, strong (q 14)', { quality: 14 }], ['JPEG, very strong (q 28)', { quality: 28 }],
    ['1080 px wide', { width: 1080 }], ['1440 px wide', { width: 1440 }], ['540 px wide', { width: 540 }], ['480 px wide, JPEG q 6', { width: 480, quality: 6 }], ['360 px wide', { width: 360 }],
  ]) {
    const r = title === 'as taken' ? plain : await run(change);
    const found = r.reduce((s, x) => s + x.wholeTiles, 0), size = r.reduce((s, x) => s + x.bytes, 0) / r.length / 1024;
    line(`${title}${change.quality ? `, ${size.toFixed(0)} KB` : ''}`, r.flatMap((x) => x.tiles));
    if (found !== visible) console.log(`    tiles found: ${found} of ${visible}`);
  }
  }
}
