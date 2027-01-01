// PROTOTYPE, throwaway. Serves the timing page on this PC only: http://localhost:5177/?which=points|small|mnv3-128 . ORT=<folder of onnxruntime-web/dist>
import { createServer } from 'node:http'; import { appendFileSync, readFileSync } from 'node:fs'; import { join } from 'node:path'; import { DATA, PRIVATE } from '../identify-pairs/paths.mjs';
const PHONE = join(PRIVATE, 'issue-17', 'phone'), HERE = new URL('../', import.meta.url), TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const MAP = { '': new URL('neural-network/bench.html', HERE), 'reference.bin': join(DATA, 'prototype-identify-pairs/reference.bin'), 'marks.json': join(DATA, 'prototype-read-progress/marks-fonts.json') };
createServer((q, s) => { const path = new URL(q.url, 'http://x').pathname.slice(1);
  if (q.method === 'POST') { let b = ''; q.on('data', (d) => (b += d)); return q.on('end', () => { appendFileSync(join(PHONE, 'reports.jsonl'), b + '\n'); console.log(b); s.end('ok'); }); }
  const file = MAP[path] ?? (/^(identify-pairs|read-progress|neural-network)\/[\w-]+\.js$/.test(path) ? new URL(path, HERE) : /^ort\/[\w.-]+$/.test(path) ? join(process.env.ORT, path.slice(4)) : /^[\w.-]+$/.test(path) ? join(PHONE, path) : null);
  try { s.writeHead(200, { 'content-type': TYPES[path ? path.split('.').pop() : 'html'] ?? 'application/octet-stream', 'cache-control': 'no-store', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' }).end(readFileSync(file)); } catch { s.end(); }
}).listen(5177, '127.0.0.1', () => console.log('http://localhost:5177'));
