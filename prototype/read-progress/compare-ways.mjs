// PROTOTYPE, throwaway. Other ways to read the same marks, on the same tiles.
//
//   node compare-ways.mjs             the setup pairs
//   node compare-ways.mjs --final     the other pairs
//
// For each way: how often the closest known mark is the wrong one, and the room it leaves. The room is the distance of
// the closest wrong mark, divided by the distance of the furthest right one: above 1, one limit can flag every mistake
// without a doubt on a good reading. Below 1, `to check` tells how many good readings such a limit would flag.
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePng, encodePng } from '../identify-pairs/png.mjs';
import { CELL, alignGrid, findTiles, loadReference, sampleGrid } from '../identify-pairs/recognise.js';
import { OUT, isMainThread, isSetupPair, loadScreenshot, marksText, quantile, referenceFile, runPool, screenshots, serveJobs, tabOf, truthOf } from './lib-node.mjs';
import { ENERGY, MARKS, STAR_AT, difference, loadMarks, sampleMark } from './progress.js';

const TRACKER = 'https://raw.githubusercontent.com/pomasters/SyncPairsTracker/5a58e93ddaca6dddf4fb71127691c8ea409b2085/images/';
/** Where SyncPairsTracker's own pictures of the level marks fall on a tile: found on the setup pairs. */
const PUBLIC = [{ end: '', side: 41.1, dx: 0.7, dy: 93.7 }, { end: '_2', side: 39.75, dx: 1.4, dy: 94.1 }];

const plain = (sample, { values, used }) => { let sum = 0; for (const i of used) sum += (sample[i] - values[i]) ** 2; return Math.sqrt(sum / used.length); };
const dots = (list) => { let low = Infinity, high = -Infinity; for (const v of list) { low = Math.min(low, v); high = Math.max(high, v); } const middle = (low + high) / 2; return Uint8Array.from(list, (v) => v > middle); };
const blackAndWhite = (sample, mark) => { const a = dots(sample), b = (mark.dots ??= dots(mark.values)); let n = 0; for (const i of mark.used) n += a[i] !== b[i]; return (255 * n) / mark.used.length; };

/** The same search as in progress.js, with another way to compare. */
function read(picture, places, scale, area, known, measure, steps) {
  const tryAt = (dx, dy) => { const gaps = places.map((p) => { const s = sampleMark(picture, p.x + dx * scale, p.y + dy * scale, scale, area); return known.map((m) => measure(s, m)); }); return { dx, dy, gaps, total: gaps.reduce((n, l) => n + Math.min(...l), 0) }; };
  let best = tryAt(0, 0);
  for (const step of steps) for (const [a, b] of [[0, step], [step, 0]]) for (const way of [1, -1]) { const next = tryAt(best.dx + a * way, best.dy + b * way); if (next.total < best.total) { best = next; break; } }
  return best;
}
const SLIDE = [0.4, 0.2], COLOUR = { ...MARKS.level, white: false };
const WAYS = {
  'average marks, slid, light matched (kept)': (a, set, k) => read(...a, MARKS[set], k[set], difference, SLIDE),
  '... without sliding them': (a, set, k) => read(...a, MARKS[set], k[set], difference, []),
  '... without matching the light': (a, set, k) => read(...a, MARKS[set], k[set], plain, SLIDE),
  'black and white dots': (a, set, k) => read(...a, MARKS[set], k[set], blackAndWhite, SLIDE),
  'colours instead of whiteness': (a, set, k) => (set === 'level' && k.colour ? read(...a, COLOUR, k.colour, difference, SLIDE) : null),
  "SyncPairsTracker's pictures": (a, set, k) => (set === 'level' ? read(...a, MARKS.level, k.public, difference, SLIDE) : null),
};

/** The digits of a tile, white parts in black on a white page, four times larger, as OCR likes them. */
function page(picture, x, y, scale, { u, v, w, h }) {
  const zoom = 4, edge = 10, W = Math.round(w * zoom), H = Math.round(h * zoom), white = sampleMark(picture, x + u * scale, y + v * scale, scale, { w, h, every: 1 / zoom, white: true });
  const width = W + 2 * edge, height = H + 2 * edge, data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) data.fill(255 - white[j * W + i], ((j + edge) * width + i + edge) * 4, ((j + edge) * width + i + edge) * 4 + 3);
  return { width, height, data };
}

let reference, known;
serveJobs(import.meta.url, ({ screenshot, step }, { file, marks, extra, final, folder }) => {
  reference ??= loadReference(file);
  known ??= { ...loadMarks(marks), ...extra };
  const shot = loadScreenshot(screenshot), grid = alignGrid(shot, findTiles(shot, reference.layout), reference), scale = grid.pitch / CELL, out = [], ms = {};
  for (const t of grid.tiles) {
    const { tile, whole } = truthOf(screenshot, t.x, t.y, grid.pitch);
    if (!tile || !whole || (step === 'learn' ? !isSetupPair(tile.pair) : isSetupPair(tile.pair) === final)) continue;
    const jobs = [{ set: 'level', want: [((tile.syncLevel - 1) % 5) + 1], us: [MARKS.level.u], v: MARKS.level.v }];
    if (tile.band?.includes('/')) { const text = tile.band.replace('/', ''), layout = ENERGY[4 - text.length]; jobs.push({ set: 'digit', want: [...text].map(Number), us: [...layout.used, ...layout.cap], v: MARKS.digit.v }); }
    if (step === 'learn') {
      const places = jobs[0].us.map((u) => ({ x: t.x + u * scale, y: t.y + jobs[0].v * scale })), { dx, dy } = read(shot, places, scale, MARKS.level, known.level, difference, SLIDE);
      out.push({ value: jobs[0].want[0], rgb: sampleMark(shot, places[0].x + dx * scale, places[0].y + dy * scale, scale, COLOUR) });
      continue;
    }
    for (const { set, want, us, v } of jobs) for (const [name, way] of Object.entries(WAYS)) {
      const places = us.map((u) => ({ x: t.x + u * scale, y: t.y + v * scale })), start = performance.now(), best = way([shot, places, scale], set, known);
      if (!best) continue;
      ((ms[name] ??= {})[set] ??= []).push(performance.now() - start);
      const values = (name.startsWith('Sync') ? known.public : known[set]).map((m) => m.value);
      best.gaps.forEach((gaps, i) => { const right = Math.min(...gaps.filter((_, k) => values[k] === want[i])), wrong = Math.min(...gaps.filter((_, k) => values[k] !== want[i])); out.push({ name, set, right, wrong }); });
    }
    for (const [set, places] of [['star', STAR_AT.map((u, i) => [u, tile.stars === 'EX' || tile.stars >= 4 + i])]]) for (const [u, lit] of places) {
      const rgb = new Float32Array(3), start = performance.now();
      sampleGrid(shot, t.x + (u + 5) * scale, t.y + (MARKS.star.v + 5) * scale, 4 * scale, 4 * scale, 1, 1, rgb);
      const gaps = [[252, 237, 97], [107, 102, 72]].map((c) => Math.hypot(...c.map((x, k) => x - rgb[k])));
      ((ms['one colour, at the centre of the star'] ??= {})[set] ??= []).push(performance.now() - start);
      out.push({ name: 'one colour, at the centre of the star', set, right: gaps[lit ? 0 : 1], wrong: gaps[lit ? 1 : 0] });
      const area = MARKS.star, t1 = performance.now(), sample = sampleMark(shot, t.x + u * scale, t.y + area.v * scale, scale, area), all = known.star.map((m) => difference(sample, m)), on = known.star.findIndex((m) => m.value === 'lit');
      ((ms['average picture of the star (kept)'] ??= {})[set] ??= []).push(performance.now() - t1);
      out.push({ name: 'average picture of the star (kept)', set, right: all[lit ? on : 1 - on], wrong: all[lit ? 1 - on : on] });
    }
    // OCR: the level's digit and the band's text, one picture each.
    for (const { set, want } of jobs) {
      const area = set === 'level' ? MARKS.level : { u: 48, v: 122, w: 62, h: 15 }, path = join(folder, `${set}_${set === 'level' ? want[0] : tile.band.replace('/', '-')}_${screenshot}_${t.row}_${t.col}.png`);
      writeFileSync(path, encodePng(page(shot, t.x, t.y, scale, area)));
      out.push({ ocr: set, path, want: set === 'level' ? String(want[0]) : tile.band });
    }
  }
  return { out, ms };
});

if (isMainThread) {
  const final = process.argv.includes('--final'), folder = join(OUT, 'ocr'), jobs = (step) => screenshots.filter((s) => step === 'learn' || tabOf.get(s) !== 'ex-role').map((screenshot) => ({ screenshot, step }));
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const { level, w, h } = { ...MARKS, ...MARKS.level };
  const marks = await Promise.all(PUBLIC.flatMap((p) => [1, 2, 3, 4, 5].map(async (value) => {
    const picture = decodePng(Buffer.from(await (await fetch(`${TRACKER}${value}${p.end}.png`)).arrayBuffer())), k = picture.width / p.side;
    return { value, values: sampleMark(picture, (level.u - p.dx) * k, (level.v - p.dy) * k, k, level), used: Uint16Array.from({ length: w * h }, (_, i) => i) };
  })));
  const data = { file: referenceFile(), marks: marksText(), final, folder, extra: { public: marks } }, url = new URL(import.meta.url);
  // The average colours of the digits, from the setup pairs, with the samples that change little.
  const learned = (await runPool(url, jobs('learn'), { data })).flatMap((r) => r.out);
  data.extra.colour = [...Map.groupBy(learned, (m) => m.value)].sort((a, b) => a[0] - b[0]).map(([value, list]) => {
    const n = list[0].rgb.length, values = new Float32Array(n), square = new Float32Array(n);
    for (const { rgb } of list) for (let i = 0; i < n; i++) { values[i] += rgb[i] / list.length; square[i] += rgb[i] ** 2 / list.length; }
    return { value, values, used: Uint16Array.from([...values.keys()].filter((i) => Math.sqrt(Math.max(0, square[i] - values[i] ** 2)) < 30)) };
  });
  const results = await runPool(url, jobs('read'), { data }), rows = results.flatMap((r) => r.out);
  console.log(final ? 'FINAL: the pairs that were not used to set anything' : 'SETUP pairs');
  for (const [set, title] of [['level', "the level's digit"], ['digit', "the band's digits"], ['star', 'the fourth and the fifth star']]) {
    const list = rows.filter((r) => r.set === set);
    console.log(`\n${title}: ${list.filter((r) => r.name === list[0].name).length}`);
    for (const [name, l] of Map.groupBy(list, (r) => r.name)) {
      const worst = Math.max(...l.map((r) => r.right)), low = Math.min(...l.map((r) => r.wrong)), time = quantile(results.flatMap((r) => r.ms[name]?.[set] ?? []), 0.5);
      console.log(`  ${name.padEnd(43)} wrong ${String(l.filter((r) => r.right >= r.wrong).length).padStart(3)}   room ×${(low / worst).toFixed(2).padEnd(6)} to check ${`${((100 * l.filter((r) => r.right >= low).length) / l.length).toFixed(1)}%`.padEnd(6)} ${time.toFixed(3)} ms`);
    }
  }
  // Tesseract, when it is installed: all the pictures of a set in one run, so that it only starts once.
  const exe = process.env.TESSERACT ?? 'C:/Program Files/Tesseract-OCR/tesseract.exe';
  for (const [set, options] of [['level', ['--psm', '10', '-c', 'tessedit_char_whitelist=12345']], ['digit', ['--psm', '7', '-c', 'tessedit_char_whitelist=0123456789/']]]) {
    const list = rows.filter((r) => r.ocr === set), half = list.filter((_, i) => i % 2 === 0), names = join(folder, `${set}.txt`);
    const go = (some) => { writeFileSync(names, some.map((r) => r.path).join('\n')); const start = performance.now(), r = spawnSync(exe, [names, 'stdout', ...options], { maxBuffer: 1 << 26, encoding: 'utf8' }); return { ms: performance.now() - start, pages: r.stdout?.split('\f').map((p) => p.trim()) }; };
    const all = go(list), some = go(half);
    if (!all.pages) { console.log('Tesseract is not installed'); break; }
    const said = list.map((r, i) => ({ ...r, said: all.pages[i] ?? '' })), good = said.filter((r) => r.said === r.want).length, empty = said.filter((r) => !r.said).length;
    console.log(`\nOCR with Tesseract, ${set === 'level' ? "the level's digit" : "the band's text"}: ${list.length} pictures, right ${good} (${((100 * good) / list.length).toFixed(1)}%), nothing read ${empty}, wrong ${list.length - good - empty}, ${((all.ms - some.ms) / (list.length - half.length)).toFixed(0)} ms each`);
  }
  rmSync(folder, { recursive: true, force: true });
}
