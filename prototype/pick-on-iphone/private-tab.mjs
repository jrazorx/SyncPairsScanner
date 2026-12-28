// PROTOTYPE, throwaway. In a private tab, Safari changes a little the colours that a Worker reads back from a canvas.
// This does the same on this PC, on every real screenshot at hand, and counts the readings that change: node private-tab.mjs [salt]
// It prints numbers only. The first lines compare this copy with what a real iPhone gave, to tell whether it is a good one.
//
// Written again from what WebKit's Source/WebCore/html/CanvasNoiseInjection.cpp does. Only the hash is another one: Safari's
// starts from a number that the page cannot know, so two private tabs never give the same colours anyway.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { compare, made } from './shared.js';

const PRIVATE = workerData?.PRIVATE ?? join(dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: import.meta.dirname, encoding: 'utf8' }).trim()), 'private');
const READER = join(PRIVATE, 'issue-14', 'work'), load = (...path) => import(new URL(`file:///${join(READER, ...path).replaceAll('\\', '/')}`));

function hash(salt, colour) {
  let h = Math.imul(salt ^ colour, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca77);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae3d);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Changes `data` in place, pixel after pixel: a pixel is compared with neighbours of which half have already changed. */
export function safariNoise({ width, height, data }, salt) {
  const words = new Int32Array(data.buffer, data.byteOffset, data.length >> 2), low = [0, 0, 0, 0], high = [0, 0, 0, 0], tight = [0, 0, 0, 0];
  const gap = (a, b, c) => Math.abs(data[a + c] - data[b + c]);
  const near = (a, b) => gap(a, b, 0) <= 8 && gap(a, b, 1) <= 8 && gap(a, b, 2) <= 8 && gap(a, b, 3) <= 8;
  const shift = (at, by, from, to) => {
    const value = data[at];
    if (value > to) to = 255;
    if (value < from) from = 0;
    if (value + by > to) by = to - value;
    else if (value + by < from) by = from - value;
    data[at] = value + by;
  };
  for (let y = 0, p = 0; y < height; y++) {
    for (let x = 0; x < width; x++, p++) {
      const side = x === 0 || x === width - 1, end = y === 0 || y === height - 1, colour = words[p], i = p * 4;
      if (!data[i + 3]) continue;
      // Nothing around differs: the pixel stays as it is
      if (!side && !end && words[p - 1] === colour && words[p + 1] === colour && words[p - width] === colour && words[p + width] === colour && words[p - width - 1] === colour && words[p + width + 1] === colour && words[p - width + 1] === colour && words[p + width - 1] === colour) continue;
      let bounds = 0; // 0: none found, 1: the pixel itself, 2: two neighbours
      if (!(side && end)) {
        tight.fill(255);
        const steps = end ? [1] : side ? [width] : [1, width, width + 1, width - 1];
        for (const step of steps) {
          const a = i - step * 4, b = i + step * 4;
          if (!near(i, a) && !near(i, b)) continue;
          let flat = true, tighter = true;
          for (let c = 0; c < 4; c++) { const across = gap(a, b, c); if (across > 1 || gap(a, i, c) > 1 || gap(i, b, c) > 1) flat = false; if (across >= tight[c]) tighter = false; }
          if (flat) tight.fill(0);
          else if (tighter) for (let c = 0; c < 4; c++) tight[c] = gap(a, b, c);
          else continue;
          if (!tight[0] && !tight[1] && !tight[2] && !tight[3]) bounds = 1;
          else { bounds = 2; for (let c = 0; c < 4; c++) { low[c] = data[a + c]; high[c] = data[b + c]; } }
        }
      }
      if (bounds === 1) continue;
      let most = 3;
      if (!bounds) { low.fill(0); high.fill(255); } else if (low.some((v, c) => v !== high[c]) && low.some((v) => v !== 0) && high.some((v) => v !== 255)) {
        most = 1;
        for (let c = 0; c < 4; c++) {
          const a = low[c], b = data[i + c], d = high[c];
          let from = b, to = b;
          if (a <= d) { if (a === b || b === d) { /* the pixel itself */ } else if (a <= b && b <= d) { from = a; to = d; } else if (b <= a) { from = b; to = a; } else { from = d; to = b; } } else if (d <= b && b <= a) { from = d; to = a; } else if (b < d) { from = b; to = d; } else { from = a; to = b; }
          low[c] = from;
          high[c] = to;
        }
      }
      const by = Math.floor((hash(salt, colour) * 2 * most) / 4294967295) - most;
      if (!by) continue;
      if (data[i] || data[i + 1] || data[i + 2]) for (let c = 0; c < 3; c++) shift(i + c, by, low[c], high[c]);
      shift(i + 3, by, low[3], high[3]);
    }
  }
}

if (isMainThread && process.argv[1]?.endsWith('private-tab.mjs')) {
  const salt = Number(process.argv[2] ?? 20261228), CAPTURES = join(PRIVATE, 'captures'), RECENT = join(CAPTURES, 'issue-8', 'iphone-2025-1320x2868-png-fr');
  const pngs = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? pngs(join(folder, e.name)) : e.name.endsWith('.png') ? [join(folder, e.name)] : []));
  // ---- Is it a good copy? The same two pictures as on the iPhone
  const { decodePng } = await load('png.mjs'), W = 1320, H = 2868, drawing = new Uint8ClampedArray(W * H * 4);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { for (let c = 0; c < 3; c++) drawing[i + c] = made(x, y, c); drawing[i + 3] = 255; }
  const tell = (name, { pixels, changed, most, clear, steps }) => console.log(`${name.padEnd(26)} ${((100 * changed) / pixels).toFixed(1)}% of the pixels changed, by ${most} at most ${JSON.stringify(Object.fromEntries(Object.entries(steps).map(([k, v]) => [k, `${((100 * v) / changed).toFixed(0)}%`])))}, ${((100 * clear) / pixels).toFixed(1)}% no longer opaque`);
  const events = existsSync(join(PRIVATE, 'issue-16', 'events.jsonl')) ? readFileSync(join(PRIVATE, 'issue-16', 'events.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
  const real = existsSync(RECENT) ? decodePng(readFileSync(pngs(RECENT).sort()[0])) : null;
  for (const [name, picture] of [['made', { width: W, height: H, data: drawing }], ['real', real]]) if (picture) {
    const right = Buffer.alloc(picture.width * picture.height * 3), copy = { ...picture, data: Uint8ClampedArray.from(picture.data) };
    for (let i = 0, j = 0; i < picture.data.length; i += 4) { right[j++] = picture.data[i]; right[j++] = picture.data[i + 1]; right[j++] = picture.data[i + 2]; }
    safariNoise(copy, salt);
    tell(`${name}, this copy`, compare(copy, right));
    const there = events.findLast((e) => e.event === 'colours' && e.picture === name && e.changed);
    if (there) tell(`${name}, the iPhone`, there);
  }
  // ---- Every real screenshot, read as it is and with these colours
  const jobs = pngs(CAPTURES), all = jobs.length, sum = { failed: 0 }, start = performance.now();
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { PRIVATE, salt } }), give = () => (jobs.length ? worker.postMessage(jobs.pop()) : (worker.terminate(), done()));
    worker.on('message', (m) => { for (const k in m) sum[k] = (sum[k] ?? 0) + m[k]; give(); });
    worker.on('error', fail);
    give();
  })));
  console.log(`\n${all} screenshots, ${((performance.now() - start) / 1000).toFixed(0)} s`, sum);
} else if (workerData?.PRIVATE) {
  const { decodePng } = await load('png.mjs'), { loadReference } = await load('recognition', 'recognise.js'), { loadMarks } = await load('recognition', 'progress.js'), { readScreenshot } = await load('recognition', 'scan.js');
  const reference = loadReference(new Uint8Array(readFileSync(join(READER, 'data', 'reference.bin'))).slice().buffer), known = loadMarks(readFileSync(join(READER, 'data', 'marks.json'), 'utf8'));
  parentPort.on('message', (file) => {
    const out = { tiles: 0, lost: 0, 'pairs changed': 0, 'pairs whose doubt changed': 0, 'values changed, no doubt': 0, 'values changed, with a doubt': 0, 'values whose doubt changed': 0, 'open tab changed': 0, 'number of pairs changed': 0, 'filter changed': 0, 'screenshots with a change': 0 };
    try {
      const picture = decodePng(readFileSync(file)), usual = readScreenshot(picture, reference, known), copy = { ...picture, data: Uint8ClampedArray.from(picture.data) };
      safariNoise(copy, workerData.salt);
      const now = readScreenshot(copy, reference, known);
      for (const tile of usual.tiles) {
        out.tiles++;
        const twin = now.tiles.find((t) => Math.hypot(t.x - tile.x, t.y - tile.y) < 8);
        if (!twin) { out.lost++; continue; }
        if (twin.read.pair.key !== tile.read.pair.key) out['pairs changed']++;
        else if (twin.read.sure !== tile.read.sure) out['pairs whose doubt changed']++;
        for (const [name, was] of Object.entries(tile.progress)) {
          const is = twin.progress[name], doubt = Boolean(is?.reasons.length);
          if (is?.value !== was.value) out[doubt ? 'values changed, with a doubt' : 'values changed, no doubt']++;
          else if (doubt !== Boolean(was.reasons.length)) out['values whose doubt changed']++;
        }
      }
      for (const [k, name] of [['tab', 'open tab changed'], ['count', 'number of pairs changed'], ['filter', 'filter changed']]) if (JSON.stringify(now.screen[k]?.value) !== JSON.stringify(usual.screen[k]?.value)) out[name]++;
      if (Object.entries(out).some(([k, v]) => k !== 'tiles' && v)) out['screenshots with a change'] = 1;
    } catch { out.failed = 1; }
    parentPort.postMessage(out);
  });
}
