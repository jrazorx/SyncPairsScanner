// PROTOTYPE, throwaway. What happens when something is not perfect.
//
//   node robustness.mjs images | recordings | marks | screens | levels  [--final]
//
// images   the screenshots compressed as JPEG, or resized, as a messaging app or another phone would
// recordings  frames of the three screen recordings, where the marks shine and the list moves
// marks    one known mark is removed at a time: every tile that shows it must become doubtful
// levels   SyncPairsTracker's pictures of the ten level marks, pasted on real tiles: every level is covered
// screens  the top or the bottom of the screen cut, or a wider screen: the header, the tabs and the filter
//
// Like evaluate.mjs, it works on the setup pairs, and on the other ones with --final.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CAPTURES } from '../identify-pairs/paths.mjs';
import { decodePng } from '../identify-pairs/png.mjs';
import { CELL, alignGrid, findTiles, loadReference, sampleGrid } from '../identify-pairs/recognise.js';
import { TOTAL, expected, isMainThread, isSetupPair, loadScreenshot, marksText, quantile, referenceFile, runPool, screenshots, serveJobs, tabOf, truth, truthOf } from './lib-node.mjs';
import { contradictions, loadMarks, readLevel, readProgress } from './progress.js';
import { readScreenshot } from './scan.js';
import { readScreen } from './screen.js';

/** The picture resized and compressed by ffmpeg. */
function resave(shot, { width = shot.width, quality }) {
  const height = Math.round((shot.height * width) / shot.width), raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba'];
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

/** Another screen: rows removed at the top and at the bottom, black bars on the sides. */
function reframe(shot, { top = 0, bottom = 0, sides = 0 }) {
  const width = shot.width + 2 * sides, height = shot.height - top - bottom, data = new Uint8ClampedArray(width * height * 4);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  for (let y = 0; y < height; y++) data.set(shot.data.subarray((y + top) * shot.width * 4, (y + top + 1) * shot.width * 4), (y * width + sides) * 4);
  return { width, height, data };
}

/** One frame of a recording, 1080 pixels wide. */
function frameAt(file, second) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-ss', String(second), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(String(r.stderr));
  return r.stdout.length ? { width: 1080, height: r.stdout.length / 4 / 1080, data: new Uint8ClampedArray(r.stdout.buffer, r.stdout.byteOffset, r.stdout.length) } : null;
}

const TRACKER = 'https://raw.githubusercontent.com/pomasters/SyncPairsTracker/5a58e93ddaca6dddf4fb71127691c8ea409b2085/images/';
/** Where SyncPairsTracker's own pictures of the level marks fall on a tile: found on the setup pairs. */
export const PUBLIC = [{ end: '', side: 41.1, dx: 0.7, dy: 93.7, plus: 0 }, { end: '_2', side: 39.75, dx: 1.4, dy: 94.1, plus: 5 }];
export const publicMarks = () => Promise.all(PUBLIC.flatMap((place) => [1, 2, 3, 4, 5].map(async (n) => ({ ...place, value: n + place.plus, picture: decodePng(Buffer.from(await (await fetch(`${TRACKER}${n}${place.end}.png`)).arrayBuffer())) }))));

/** A copy of the screenshot with the mark drawn over the one of the tile at (x, y). */
function paste(shot, x, y, scale, { picture, side, dx, dy }) {
  const data = new Uint8ClampedArray(shot.data), left = Math.floor(x + dx * scale), top = Math.floor(y + dy * scale), size = Math.ceil(side * scale) + 1, k = picture.width / (side * scale);
  const rgb = new Float32Array(size * size * 3), alpha = new Float32Array(size * size);
  sampleGrid(picture, (left - x - dx * scale) * k, (top - y - dy * scale) * k, size * k, size * k, size, size, rgb, alpha);
  for (let i = 0; i < size * size; i++) for (let c = 0; c < 3; c++) { const at = ((top + Math.floor(i / size)) * shot.width + left + (i % size)) * 4 + c; data[at] = rgb[i * 3 + c] * alpha[i] + data[at] * (1 - alpha[i]); }
  return { width: shot.width, height: shot.height, data };
}

let reference, known;
serveJobs(import.meta.url, (job, { file, marks }) => {
  reference ??= loadReference(file);
  known ??= loadMarks(marks);
  if (job.what === 'recordings') {
    const frame = frameAt(job.file, job.second), out = frame && readScreenshot(frame, reference, known);
    return { ...job, screen: out?.screen, tiles: (out?.tiles ?? []).map((t) => ({ row: t.row, col: t.col, y: t.y, pair: t.read.pair.key, sure: t.read.sure, progress: t.progress })) };
  }
  const shot = loadScreenshot(job.screenshot);
  if (job.what === 'images') {
    const picture = job.width || job.quality ? resave(shot, job) : shot, ratio = picture.width / shot.width, out = readScreenshot(picture, reference, known);
    return { ...job, bytes: picture.bytes, screen: out.screen, tiles: out.tiles.map((t) => ({ x: t.x / ratio, y: t.y / ratio, progress: t.progress })), pitch: (out.pitch ?? 0) / ratio };
  }
  if (job.what === 'screens') {
    const picture = reframe(shot, job), found = findTiles(picture, reference.layout);
    return { ...job, screen: readScreen(picture, alignGrid(picture, found, reference), known) };
  }
  const grid = alignGrid(shot, findTiles(shot, reference.layout), reference), scale = grid.pitch / CELL, tab = tabOf.get(job.screenshot), tiles = [];
  if (job.what === 'levels') {
    for (const mark of job.marks) for (const { x, y } of grid.tiles.slice(8, 11)) tiles.push({ x, y, shows: mark.value, level: readLevel(paste(shot, x, y, scale, mark), x, y, scale, known) });
    return { ...job, marks: null, pitch: grid.pitch, tiles };
  }
  for (const [set, value] of job.removed) {
    const without = { ...known, [set]: known[set].filter((m) => m.value !== value) };
    for (const { x, y } of grid.tiles) tiles.push({ x, y, removed: [set, value], progress: readProgress(shot, x, y, scale, without, tab) });
  }
  return { ...job, pitch: grid.pitch, tiles };
});

const run = (jobs) => runPool(new URL(import.meta.url), jobs, { data: { file: referenceFile(), marks: marksText() } });
const pct = (n, of) => `${((100 * n) / Math.max(1, of)).toFixed(1)}%`;

if (isMainThread && process.argv[1].endsWith('robustness.mjs')) {
  const [what] = process.argv.slice(2), final = process.argv.includes('--final');
  const mine = (shot) => shot.tiles.map((t) => ({ ...t, ...truthOf(shot.screenshot, t.x, t.y, shot.pitch), shot: shot.screenshot })).filter((t) => t.tile && isSetupPair(t.tile.pair) !== final);
  // One screenshot in three is enough here, on every tab.
  const some = screenshots.filter((_, i) => i % 3 === 1);

  if (what === 'images') {
    const cases = [['as it is', {}], ['JPEG, light', { quality: 3 }], ['JPEG, strong', { quality: 8 }], ['JPEG, very strong', { quality: 16 }], ['1080 pixels wide', { width: 1080 }], ['1080 wide, JPEG', { width: 1080, quality: 6 }], ['600 pixels wide', { width: 600 }], ['540 pixels wide', { width: 540 }], ['480 pixels wide', { width: 480 }]];
    const results = await run(cases.flatMap(([name, options]) => some.map((screenshot) => ({ what, name, screenshot, ...options }))));
    for (const [name, shots] of Map.groupBy(results, (r) => r.name)) {
      const tiles = shots.flatMap(mine), size = quantile(shots.map((s) => s.bytes ?? 0), 0.5) / 1024;
      const parts = ['stars', 'level', 'exRole', 'cap'].map((key) => {
        const list = tiles.filter((t) => t.progress[key]).map(({ tile, progress: { [key]: r } }) => ({ wrong: r.value !== expected(tile)[key], doubt: r.reasons.length > 0 }));
        return `${key} ${list.length}: wrong ${list.filter((x) => x.wrong).length}, not flagged ${list.filter((x) => x.wrong && !x.doubt).length}, doubtful ${pct(list.filter((x) => x.doubt).length, list.length)}`;
      });
      const ok = (get) => shots.filter((s) => { try { return get(s.screen); } catch { return false; } }).length;
      console.log(`${name.padEnd(18)} ${size ? `${size.toFixed(0)} KB`.padStart(7) : '       '}  ${parts.join('  |  ')}\n${' '.repeat(28)}of ${shots.length} screens: tab ${ok((s) => !s.tab.reasons.length)}, no filter ${ok((s) => s.filter.value === false && !s.filter.reasons.length)}, number ${ok((s) => s.count.value === TOTAL && !s.count.reasons.length)} (wrong and not flagged ${ok((s) => s.count.value !== TOTAL && !s.count.reasons.length)})`);
    }
  }

  if (what === 'recordings') {
    // The recordings show the same list as the screenshots, a few minutes later. Here the pair itself tells what is right.
    const right = new Map(truth.map((t) => [`${tabOf.get(t.screenshot)} ${t.pair}`, t])), { facts } = JSON.parse(marksText());
    const files = readdirSync(CAPTURES).filter((name) => name.endsWith('.mp4')).sort(), step = Number(process.env.STEP ?? 0.25);
    const frames = (await run(files.flatMap((name) => Array.from({ length: Math.ceil(14 / step) }, (_, i) => ({ what, name, file: join(CAPTURES, name), second: i * step }))))).filter((f) => f.screen);
    for (const [name, list] of Map.groupBy(frames, (f) => f.name)) {
      const tabs = [...Map.groupBy(list, (f) => `${f.screen.tab?.value}${f.screen.tab?.reasons.length ? ' (not clear)' : ''}`)].map(([k, l]) => `${k} ${l.length}`), tab = list.find((f) => f.screen.tab?.value && !f.screen.tab.reasons.length)?.screen.tab.value;
      const tiles = list.flatMap((f) => f.tiles.filter((t) => t.sure).map((t) => ({ ...t, second: f.second, tile: right.get(`${tab} ${t.pair}`) }))).filter((t) => t.tile && isSetupPair(t.pair) !== final);
      console.log(`${name.slice(17, 32)}  ${list.length} frames, tab: ${tabs.join(', ')}; ${tiles.length} tiles of ${new Set(tiles.map((t) => t.pair)).size} pairs`);
      for (const key of ['stars', 'level', 'exRole', 'cap']) {
        const read = tiles.filter((t) => t.progress[key]).map((t) => { const r = t.progress[key]; return { t, r, right: expected(t.tile)[key], wrong: r.value !== expected(t.tile)[key], doubt: r.reasons.length > 0 || contradictions(t.progress, facts[t.pair]).some(([n]) => n === key) }; });
        if (!read.length) continue;
        const silent = read.filter((x) => x.wrong && !x.doubt);
        console.log(`   ${key.padEnd(7)} ${read.length}: wrong ${read.filter((x) => x.wrong).length}, not flagged ${silent.length}, doubtful ${pct(read.filter((x) => x.doubt).length, read.length)}${silent.slice(0, 6).map((x) => `\n        at ${x.t.second} s row ${x.t.row} column ${x.t.col}: read ${x.r.value}, shows ${x.right}`).join('')}`);
      }
    }
  }

  if (what === 'marks') {
    const { facts } = JSON.parse(marksText()), known = loadMarks(marksText()), removed = ['level', 'digit', 'star', 'ex'].flatMap((set) => known[set].map((m) => [set, m.value]));
    const tiles = (await run(some.map((screenshot) => ({ what, screenshot, removed })))).flatMap(mine);
    for (const [name, list] of Map.groupBy(tiles, (t) => t.removed.join(' '))) {
      const key = { level: 'level', digit: 'cap', star: 'stars', ex: 'stars' }[name.split(' ')[0]];
      const wrong = list.filter((t) => t.progress[key] && t.progress[key].value !== expected(t.tile)[key]), silent = wrong.filter((t) => !t.progress[key].reasons.length && !contradictions(t.progress, facts[t.tile.pair]).some(([n]) => n === key));
      console.log(`without ${name.padEnd(12)} ${String(wrong.length).padStart(3)} wrong readings, ${silent.length} of them not flagged${silent.length ? `: ${silent.slice(0, 3).map((t) => `read ${t.progress[key].value}, shows ${expected(t.tile)[key]}`).join('; ')}` : ''}`);
    }
  }

  if (what === 'levels') {
    const marks = await publicMarks(), tiles = (await run(some.map((screenshot) => ({ what, screenshot, marks })))).flatMap(mine);
    for (const [shows, list] of Map.groupBy(tiles, (t) => t.shows)) console.log(`level ${String(shows).padStart(2)} on ${list.length} tiles: wrong ${list.filter((t) => t.level.value !== shows).length}, doubtful ${list.filter((t) => t.level.reasons.length).length}; the digit is at ${Math.max(...list.map((t) => t.level.details.digit.gap)).toFixed(1)} at most`);
  }

  if (what === 'screens') {
    const cases = [['as it is', {}], ['60 rows less at the top', { top: 60 }], ['120 rows less at the bottom', { bottom: 120 }], ['both', { top: 60, bottom: 120 }], ['black bars of 60 on the sides', { sides: 60 }], ['the header is cut off', { top: 170 }], ['the tabs are cut off', { bottom: 330 }]];
    const shots = await run(cases.flatMap(([name, options]) => some.map((screenshot) => ({ what, name, screenshot, ...options }))));
    for (const [name, list] of Map.groupBy(shots, (r) => r.name)) {
      const n = (get) => list.filter(get).length;
      console.log(`${name.padEnd(30)} of ${list.length}: tab right ${n((s) => s.screen.tab.value === tabOf.get(s.screenshot) && !s.screen.tab.reasons.length)}, no filter ${n((s) => s.screen.filter.value === false && !s.screen.filter.reasons.length)}, number right ${n((s) => s.screen.count.value === TOTAL && !s.screen.count.reasons.length)}, missing: ${JSON.stringify(Object.fromEntries([...Map.groupBy(list.flatMap((s) => s.screen.missing), (m) => m)].map(([k, l]) => [k, l.length])))}`);
    }
  }
}
