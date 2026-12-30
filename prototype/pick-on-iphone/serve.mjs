// PROTOTYPE, throwaway. Serves the test page to an iPhone on the same Wi-Fi, and keeps what it reports.
//
//   node serve.mjs
//
// It answers any device of the home network while it runs, and shows it real screenshots for the speed test: stop it
// afterwards. Nothing private is in the repository. Everything it needs or writes is in the `private/` folder of the
// main checkout, and without that folder the page still opens pictures, it only does not read them.
import { createServer } from 'node:http';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { networkInterfaces } from 'node:os';
import { deflateSync, gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { made } from './shared.js';

const HERE = import.meta.dirname, PORT = Number(process.env.PORT ?? 5173);
const PRIVATE = join(dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: HERE, encoding: 'utf8' }).trim()), 'private');
const OUT = join(PRIVATE, 'issue-16'), READER = join(PRIVATE, 'issue-14', 'work'), GIVEN = join(PRIVATE, 'captures', 'issue-16');
mkdirSync(OUT, { recursive: true });
const EVENTS = process.env.EVENTS ?? join(OUT, 'events.jsonl');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', png: 'image/png' };

// ---- The pictures of the speed test. `old` holds real 16:9 screenshots made as small as those of an iPhone 6s.
const files = (folder) => (existsSync(folder) ? readdirSync(folder).filter((n) => n.endsWith('.png')).sort().map((n) => join(folder, n)) : []);
const SETS = { recent: files(join(PRIVATE, 'captures', 'issue-8', 'iphone-2025-1320x2868-png-fr')), old: files(join(OUT, 'old-750x1334')) };

// ---- One script for the Workers: each module of the reader becomes one object, so that nothing has to be built.
const reader = ['recognise', 'progress', 'screen', 'scan'].map((n) => join(READER, 'recognition', `${n}.js`)), hasReader = reader.every((f) => existsSync(f));
function asObject(path) {
  const names = [];
  const code = readFileSync(path, 'utf8').replace(/\r/g, '')
    .replace(/^import \{([^}]*)\} from '\.\/(\w+)\.js';$/gm, (_, list, from) => `const {${list}} = ${from};`)
    .replace(/^export (const|let|function|async function) (\w+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
  return `const ${basename(path, '.js')} = (() => {\n${code}\nreturn { ${names.join(', ')} };\n})();\n`;
}
const workerCode = () => [join(HERE, 'shared.js'), ...(hasReader ? reader : [])].map(asObject).join('') + readFileSync(join(HERE, 'worker.js'), 'utf8');

// ---- A made-up picture as large as the screenshot of a big recent iPhone: the page knows every one of its pixels.
const CRC = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function madePng(width, height) {
  const raw = Buffer.alloc((width * 3 + 1) * height), head = Buffer.alloc(13);
  for (let y = 0, at = 0; y < height; y++) { at++; for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) raw[at++] = made(x, y, c); }
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head.set([8, 2, 0, 0, 0], 8);
  const chunk = (type, body) => { const out = Buffer.alloc(12 + body.length); out.writeUInt32BE(body.length, 0); out.write(type, 4, 'latin1'); body.copy(out, 8); out.writeUInt32BE(crc(out.subarray(4, 8 + body.length)), 8 + body.length); return out; };
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('sRGB', Buffer.from([0])), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
let drawn;

/** The right pixels of a real screenshot, as RGB bytes, decoded without a browser. */
async function rightPixels(path) {
  const { decodePng } = await import(new URL(`file:///${join(READER, 'png.mjs').replaceAll('\\', '/')}`)), { width, height, data } = decodePng(readFileSync(path)), rgb = Buffer.alloc(width * height * 3);
  for (let i = 0, j = 0; i < data.length; i += 4) { rgb[j++] = data[i]; rgb[j++] = data[i + 1]; rgb[j++] = data[i + 2]; }
  return gzipSync(rgb, { level: 1 });
}

// ---- What the phone and the PC say, in the order it arrives. Both clocks are this one.
const events = [];
let done = null; // when the owner pressed the space bar, at the same time as Done on the iPhone
function keep(event) {
  // `pc` is the moment as the phone saw it, on the clock of the PC: an event can arrive late when the phone was asleep.
  const at = Date.now(), line = { at, time: new Date(event.pc ?? at).toLocaleTimeString('fr-FR'), ...event };
  if (event.event === 'done') done = at;
  if (event.event === 'picker-opened') done = null;
  if ((event.event === 'picked' || event.event === 'cancelled') && done) { line.sinceDone = (event.pc ?? at) - done; done = null; }
  events.push(line);
  appendFileSync(EVENTS, `${JSON.stringify(line)}\n`);
  const { files: many, results, runs, ...short } = line;
  console.log(JSON.stringify(short).slice(0, 400));
}

const address = Object.values(networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal && /^(192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(a.address)).map((a) => `http://${a.address}:${PORT}/`);

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://x'), path = decodeURIComponent(url.pathname).slice(1);
  const send = (body, type, more = {}) => response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', ...more }).end(body);
  try {
    if (request.method === 'POST') {
      const parts = [];
      for await (const part of request) parts.push(part);
      const body = Buffer.concat(parts);
      if (path === 'event') { for (const line of [JSON.parse(body)].flat()) keep(line); return send('ok', 'text/plain'); }
      // Only when the owner taps "send these pictures to my PC".
      const given = path.match(/^picture\/([\w-]+)\/([\w .()-]+)$/);
      if (given) { mkdirSync(join(GIVEN, given[1]), { recursive: true }); writeFileSync(join(GIVEN, given[1], given[2]), body); return send('ok', 'text/plain'); }
    }
    if (!path) return send(readFileSync(join(HERE, 'index.html')), TYPES.html);
    if (path === 'pc') return send(readFileSync(join(HERE, 'pc.html')), TYPES.html);
    if (path === 'bench') return send(readFileSync(join(HERE, 'bench.html')), TYPES.html);
    if (['page.js', 'shared.js'].includes(path)) return send(readFileSync(join(HERE, path)), TYPES.js);
    if (path === 'worker-code') return send(gzipSync(workerCode()), 'text/plain; charset=utf-8', { 'content-encoding': 'gzip' });
    if (path === 'clock') return send(String(Date.now()), 'text/plain');
    if (path === 'about') return send(JSON.stringify({ reader: hasReader, sets: Object.fromEntries(Object.entries(SETS).map(([k, v]) => [k, v.length])), address }), 'application/json');
    if (path === 'reference.bin' && hasReader) return send(gzipSync(readFileSync(join(READER, 'data', 'reference.bin'))), 'application/octet-stream', { 'content-encoding': 'gzip' });
    if (path === 'marks.json' && hasReader) return send(gzipSync(readFileSync(join(READER, 'data', 'marks.json'))), 'application/json', { 'content-encoding': 'gzip' });
    if (path === 'made.png') return send((drawn ??= madePng(1320, 2868)), TYPES.png);
    if (path === 'qr.png' && existsSync(join(OUT, 'qr.png'))) return send(readFileSync(join(OUT, 'qr.png')), TYPES.png);
    if (path === 'events') return send(JSON.stringify(events.slice(Number(url.searchParams.get('after') ?? 0)).map(({ files: many, results, runs, ...short }) => short)), 'application/json');
    const shot = path.match(/^(shot|right)\/(\w+)\/(\d+)$/);
    if (shot && SETS[shot[2]]?.[shot[3]]) {
      const file = SETS[shot[2]][shot[3]];
      return shot[1] === 'shot' ? send(readFileSync(file), TYPES.png) : send(await rightPixels(file), 'application/octet-stream', { 'content-encoding': 'gzip' });
    }
    response.writeHead(404).end('not found');
  } catch (error) {
    console.log('error', path, error.message);
    response.writeHead(500).end(error.message);
  }
}).listen(PORT, process.env.HOST ?? '0.0.0.0', () => console.log(`On the iPhone: ${address.join(' or ')}\nOn this computer: http://localhost:${PORT}/pc\nReader: ${hasReader ? 'yes' : 'no'}, pictures: ${Object.entries(SETS).map(([k, v]) => `${k} ${v.length}`).join(', ')}`));
