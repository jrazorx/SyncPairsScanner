// PROTOTYPE, throwaway. A small local server for the page: http://localhost:5171, on this computer only.
//
//   node serve.mjs
//
// The two reference files are made of the game's pictures, and the screenshots are private: none of them is in the
// repository. A phone plugged in by USB gets the same address with `adb reverse tcp:5171 tcp:5171`.
import { createServer } from 'node:http';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { OUT, expected, marksText, referenceFile, screenshotFiles, screenshots, tabOf, truth } from './lib-node.mjs';

const PORT = 5171, TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8' };
const FILES = ['read-progress/index.html', 'read-progress/page.js', 'read-progress/worker.js', 'read-progress/progress.js', 'read-progress/screen.js', 'read-progress/scan.js', 'identify-pairs/recognise.js'];
const PACKED = { 'reference.bin': gzipSync(referenceFile(), { level: 9 }), 'marks.json': gzipSync(marksText(), { level: 9 }) };
const right = {};
for (const t of truth) for (const [name, value] of Object.entries(expected(t))) ((right[t.pair] ??= {})[tabOf.get(t.screenshot)] ??= {})[name] = value;
const captures = JSON.stringify({ screenshots: screenshots.map((time) => ({ name: `${time}.png`, tab: tabOf.get(time) })), right });

createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname).slice(1);
  // The two cross-origin headers are only there so that Chrome accepts to measure the memory. Reading does without them.
  const send = (body, type, more = {}) => response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', ...more }).end(body);
  if (!path) return response.writeHead(302, { location: `/read-progress/index.html${new URL(request.url, 'http://x').search}` }).end();
  const name = path.replace('read-progress/', '');
  if (request.method === 'POST' && ['report', 'readings'].includes(name)) {
    let body = '';
    request.on('data', (part) => { if (body.length < 5e6) body += part; });
    return request.on('end', () => {
      if (name === 'readings') writeFileSync(join(OUT, 'browser-readings.json'), body);
      else { appendFileSync(join(OUT, 'browser-reports.jsonl'), `${body.replace(/\s*\n\s*/g, ' ')}\n`); console.log(`report: ${body}`); }
      send('ok', 'text/plain');
    });
  }
  if (FILES.includes(path)) return send(readFileSync(new URL(`../${path}`, import.meta.url)), TYPES[path.split('.').pop()]);
  if (PACKED[name]) return send(PACKED[name], 'application/octet-stream', { 'content-encoding': 'gzip', 'x-compressed': PACKED[name].length });
  if (name === 'captures.json') return send(captures, 'application/json');
  const shot = name.match(/^captures\/(\d{6})\.png$/);
  if (shot && screenshotFiles.has(shot[1])) return send(readFileSync(screenshotFiles.get(shot[1])), 'image/png');
  response.writeHead(404).end('not found');
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));
