// PROTOTYPE, throwaway. A small local server for the page.
//
//   node serve.mjs            this computer only: http://localhost:5170
//   node serve.mjs --phone    also the phones on the same network, without the private screenshots
//
// The reference file is made of the game's pictures, and the screenshots are private: none of them is in the repository.
import { createServer } from 'node:http';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { OUT } from './paths.mjs';
import { referenceFile, screenshotFiles, truth } from './lib-node.mjs';
import { SCREEN, TOTAL, byShot } from './read-all.mjs';

const phone = process.argv.includes('--phone'), PORT = 5170;
const here = (name) => readFileSync(new URL(name, import.meta.url));
const packed = gzipSync(referenceFile(), { level: 9 });
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', png: 'image/png' };

const places = {};
for (const t of truth) (places[t.tab] ??= {})[t.row * 4 + t.col] = t.pair;
const captures = JSON.stringify({ screenshots: [...byShot].map(([time, tiles]) => ({ name: `${time}.png`, tab: tiles[0].tab })), places, screen: SCREEN, total: TOTAL });

createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname).slice(1) || 'index.html';
  // These two headers are only there so that Chrome accepts to measure the memory. Recognition does without them.
  const send = (body, type, more = {}) => response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', ...more }).end(body);
  if (request.method === 'POST' && ['report', 'readings'].includes(path)) {
    let body = '';
    request.on('data', (part) => { if (body.length < 1e6) body += part; });
    return request.on('end', () => {
      if (path === 'readings') { writeFileSync(join(OUT, 'browser-readings.json'), body); return send('ok', 'text/plain'); }
      appendFileSync(join(OUT, 'browser-reports.jsonl'), `${body.replace(/\s*\n\s*/g, ' ')}\n`);
      console.log(`report from ${request.socket.remoteAddress}: ${body}`);
      send('ok', 'text/plain');
    });
  }
  if (['index.html', 'page.js', 'worker.js', 'recognise.js'].includes(path)) return send(here(path), TYPES[path.split('.').pop()]);
  if (path === 'reference.bin') return send(packed, 'application/octet-stream', { 'content-encoding': 'gzip', 'x-compressed': packed.length });
  const shot = !phone && path.match(/^captures\/(\d{6})\.png$/);
  if (!phone && path === 'captures.json') return send(captures, TYPES.json);
  if (shot && screenshotFiles.has(shot[1])) return send(readFileSync(screenshotFiles.get(shot[1])), TYPES.png);
  response.writeHead(404).end('not found');
}).listen(PORT, phone ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`http://localhost:${PORT}`);
  if (phone) for (const list of Object.values(networkInterfaces())) for (const a of list) if (a.family === 'IPv4' && !a.internal) console.log(`on a phone: http://${a.address}:${PORT}`);
});
