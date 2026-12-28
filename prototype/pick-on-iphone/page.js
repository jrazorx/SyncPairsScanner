// PROTOTYPE, throwaway. What an iPhone gives a page when a player picks screenshots, and what it bears.
// The page speaks French because its only user is the owner. It talks to the PC that serves it, and to nobody else.
import { describe, number } from './shared.js';

const $ = (id) => document.getElementById(id), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (list) => { const s = list.filter((v) => v !== undefined).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null; };
const plural = (n, one, more) => `${n} ${n > 1 ? more : one}`;
const seconds = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`, mega = (bytes) => `${(bytes / 1e6).toFixed(1).replace('.', ',')} Mo`;
const say = (id, html, bad = false) => { const box = $(id).querySelector?.('.said') ?? $(id); box.innerHTML = html; box.classList.toggle('bad', bad); };

// ---- The report. Each line leaves at once, so that nothing is lost if the phone closes the page.
const visit = Math.random().toString(36).slice(2, 7), lines = [], unsent = [];
let offset = 0, sending = false; // offset: the clock of the PC minus the clock of the phone
function log(event, more = {}) {
  const line = { visit, event, t: Math.round(performance.now()), pc: Date.now() + offset, ...more };
  lines.push(line);
  unsent.push(line);
  flush();
}
async function flush() {
  if (sending) return;
  sending = true;
  while (unsent.length) {
    const body = JSON.stringify(unsent[0]);
    try { await fetch('event', { method: 'POST', body, keepalive: body.length < 60000 }); unsent.shift(); } catch { setTimeout(flush, 1000); break; }
  }
  sending = false;
}
async function setClock() {
  let best = Infinity;
  for (let i = 0; i < 6; i++) {
    const from = Date.now(), theirs = Number(await fetch('clock').then((r) => r.text())), to = Date.now();
    if (to - from < best) { best = to - from; offset = Math.round(theirs - (from + to) / 2); }
  }
  return best;
}

// ---- The Workers, started from a `blob:` address like those of the one-file scanner.
const cores = navigator.hardwareConcurrency ?? 2, usual = Math.max(1, Math.min(4, cores - 1));
let code, reference, marks;
class Reader {
  constructor() {
    this.worker = new Worker(code);
    this.worker.onmessage = ({ data }) => this.answer?.(data);
    this.worker.onerror = (e) => this.answer?.({ error: `Worker: ${e.message}`, ms: {} });
  }
  ask(message, give = []) { return new Promise((answer) => { this.answer = answer; this.worker.postMessage(message, give); }); }
}
async function team(count) {
  const readers = Array.from({ length: count }, () => new Reader());
  const said = await Promise.all(readers.map((r) => r.ask({ start: { reference, marks } })));
  return { readers, said, stop: () => readers.forEach((r) => r.worker.terminate()) };
}

// ---- The way of iOS 15: the page opens the picture itself, and hands its pixels over. `lanes` says how many at once.
const spare = [], waiting = [];
let opening = 0;
async function openHere(file, lanes) {
  while (opening >= lanes) await new Promise((go) => waiting.push(go));
  opening++;
  const from = performance.now(), image = new Image(), url = URL.createObjectURL(file), canvas = spare.pop() ?? document.createElement('canvas');
  try {
    image.src = url;
    await image.decode();
    const opened = performance.now();
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    pen.drawImage(image, 0, 0);
    const { data, width, height } = pen.getImageData(0, 0, canvas.width, canvas.height);
    return { width, height, buffer: data.buffer, ms: { open: opened - from, pixels: performance.now() - opened } };
  } finally {
    canvas.width = canvas.height = 0; // iOS 15 frees a canvas too late
    spare.push(canvas);
    URL.revokeObjectURL(url);
    opening--;
    waiting.shift()?.();
  }
}

function watchFrames() { // the longest time without a new frame: how long the page freezes
  let last = performance.now(), longest = 0, live = true;
  const step = () => { const now = performance.now(); longest = Math.max(longest, now - last); last = now; if (live) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  return () => { live = false; return Math.round(longest); };
}

/** Opens and reads pictures with a number of Workers. `way` says who opens them: the Workers, or the page. */
async function run(files, { way = 'worker', workers = usual, lanes = 1, read = true, hash = false, check = null, tell } = {}) {
  const { readers, stop } = await team(Math.min(workers, files.length)), frozen = watchFrames(), results = new Array(files.length), start = performance.now();
  let next = 0, done = 0;
  await Promise.all(readers.map(async (reader) => {
    while (next < files.length) {
      const id = next++, more = { read, hash, ...check?.(id) };
      try {
        if (way === 'page') { const picture = await openHere(files[id], lanes); results[id] = await reader.ask({ ...picture, ...more }, [picture.buffer]); } else results[id] = await reader.ask({ file: files[id], ...more });
      } catch (error) { results[id] = { error: `${error?.name} ${error?.message}`, ms: {} }; }
      tell?.(++done);
    }
  }));
  const wall = Math.round(performance.now() - start), freeze = frozen();
  stop();
  const time = (name) => median(results.map((r) => r.ms[name]));
  return { results, sum: { way, workers: readers.length, ...(way === 'page' && { lanes }), pictures: files.length, wall, freeze, open: time('open'), pixels: time('pixels'), read: time('read'), errors: results.filter((r) => r.error).map((r) => r.error).slice(0, 3), failed: results.filter((r) => r.error).length, tiles: results.reduce((n, r) => n + (r.tiles ?? 0), 0) } };
}

/** The page notes that it starts something heavy. If the note is still there at the next visit, the phone closed the page. */
async function heavy(name, work) {
  try { localStorage.setItem('during', JSON.stringify({ name, at: Date.now() })); } catch { /* no storage */ }
  try { return await work(); } finally { try { localStorage.removeItem('during'); } catch { /* no storage */ } }
}

// ---- Speed, and the colours that a canvas gives back
const sets = {};
async function picturesOf(name) {
  if (!sets[name]) { sets[name] = []; for (let i = 0; i < (about.sets[name] ?? 0); i++) sets[name].push(await fetch(`shot/${name}/${i}`).then((r) => r.blob())); }
  return sets[name];
}
const many = (list, n) => Array.from({ length: n }, (_, i) => new Blob([list[i % list.length]], { type: 'image/png' })); // never twice the same object
const RUNS = [
  ...[1, 2, 3, 4, 6].map((workers) => ({ set: 'recent', way: 'worker', workers, n: 23 })),
  ...[1, 2, 4].map((workers) => ({ set: 'recent', way: 'page', workers, n: 23 })),
  { set: 'recent', way: 'worker', workers: 4, n: 46 }, { set: 'recent', way: 'page', workers: 4, n: 46 },
  ...[1, 3].map((workers) => ({ set: 'old', way: 'worker', workers, n: 37 })), ...[1, 3].map((workers) => ({ set: 'old', way: 'page', workers, n: 37 })),
  // The page opening one, two or three pictures at once, against the usual number of Workers
  { set: 'recent', way: 'worker', workers: 3, n: 46 }, ...[1, 2, 3].map((lanes) => ({ set: 'recent', way: 'page', workers: 3, lanes, n: 46 })),
  ...[2, 3].map((lanes) => ({ set: 'recent', way: 'page', workers: 3, lanes, n: 23 })), { set: 'old', way: 'page', workers: 3, lanes: 2, n: 37 },
  { set: 'recent', way: 'worker', workers: 1, n: 23 }, // again, to see whether the phone slowed down
];
const QUICK = [0, 1, 2, 3, 14, 15, 16, 20, 21]; // enough for an older phone
async function speed(only = location.search ? location.search.slice(1).split(',').map(Number) : RUNS.keys()) { // ?15,16 only does two of them
  await picturesOf('recent');
  await picturesOf('old');
  if (sets.recent.length) await run(many(sets.recent, 8), { workers: 2 }); // to warm up
  const table = [], seen = {}, runs = [...only].map((i) => RUNS[i]).filter((r) => sets[r?.set]?.length);
  for (const [i, { set, n, ...how }] of runs.entries()) {
    say('speed', `Essai ${i + 1} sur ${runs.length}…`);
    const { results, sum } = await run(many(sets[set], n), how);
    seen[set] ??= results.slice(0, sets[set].length).map((r) => r.reading);
    const same = results.every((r, j) => JSON.stringify(r.reading) === JSON.stringify(seen[set][j % sets[set].length]));
    log('speed', { set, ...sum, same });
    table.push(`${how.way === 'page' ? `page (${sum.lanes} à la fois)` : 'Workers'} × ${sum.workers}, ${n} ${set === 'old' ? 'petites' : 'images'} : ${seconds(sum.wall)}${sum.failed ? `, ${sum.failed} ratées` : ''}`);
    await sleep(300);
  }
  log('speed-readings', { results: seen });
  const colours = await colourCheck();
  say('speed', `${table.join('<br>')}<br><br>${colours}`);
  $('speed').classList.add('done');
}
async function colourCheck() {
  const out = [], real = await picturesOf('recent'), drawing = await fetch('made.png').then((r) => r.blob()), right = real.length ? await fetch('right/recent/0').then((r) => r.arrayBuffer()) : null;
  for (const way of ['worker', 'page']) {
    const files = right ? [drawing, real[0]] : [drawing];
    const { results } = await run(files, { way, workers: 1, read: false, hash: true, check: (id) => ({ check: true, right: id ? right : null }) });
    for (const [i, name] of ['dessin', 'capture'].entries()) if (results[i]) { log('colours', { way, picture: ['made', 'real'][i], ...results[i].check, number: results[i].number, error: results[i].error }); out.push(`${name}, ${way === 'page' ? 'page' : 'Worker'} : ${results[i].error ?? (results[i].check.changed ? `${results[i].check.changed} pixels changés, de ${results[i].check.most} au plus` : 'aucun pixel changé')}`); }
  }
  return `Couleurs. ${out.join('<br>')}`;
}
async function privateTab() {
  log('private-tab');
  const colours = await colourCheck(), { results, sum } = await run(await picturesOf('recent'), {});
  log('private-read', { ...sum, results: results.map((r) => r.reading) });
  say('private', `${colours}<br>${sum.tiles} tuiles lues en ${seconds(sum.wall)}.`);
  $('private').classList.add('done');
}

// ---- The picks
const boxOf = (step) => (step.startsWith('hdr') ? 'formats' : step);
for (const input of document.querySelectorAll('input[type=file]')) {
  const { step } = input.dataset, box = boxOf(step);
  let opened = 0;
  input.addEventListener('click', () => { opened = performance.now(); log('picker-opened', { step }); say(box, 'La page attend les captures…'); });
  input.addEventListener('cancel', () => { log('cancelled', { step, open: Math.round(performance.now() - opened) }); say(box, "L'iPhone n'a rien donné : la page a reçu « annulé ».", true); });
  input.addEventListener('change', async () => {
    const files = [...input.files];
    log('picked', { step, count: files.length, open: Math.round(performance.now() - opened), bytes: files.reduce((n, f) => n + f.size, 0), files: files.map((f) => [f.name, f.type, f.size, f.lastModified]) });
    input.value = '';
    say(box, `${files.length} images reçues. Lecture…`);
    await heavy(step, () => afterPick(step, box, files)).catch((error) => { log('failed', { step, error: String(error) }); say(box, String(error), true); });
  });
}
async function afterPick(step, box, files) {
  const { results, sum } = await run(files, { hash: true, tell: (n) => say(box, `${files.length} images reçues. ${n} lues…`) });
  log('pick-read', { step, ...sum, results: results.map((r) => ({ width: r.width, height: r.height, number: r.number, tiles: r.tiles, error: r.error, reading: r.reading })) });
  // The other way too, on a small pick: does it open the same files, with the same colours?
  const other = files.length <= 8 ? await run(files, { way: 'page', hash: true }) : null;
  if (other) log('pick-read-page', { step, ...other.sum, results: other.results.map((r) => ({ width: r.width, height: r.height, number: r.number, tiles: r.tiles, error: r.error, reading: r.reading })) });
  const heads = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    heads.push({ name: file.name, type: file.type, size: file.size, number: number(bytes), ...describe(bytes.subarray(0, 400000)) });
  }
  log('pick-files', { step, files: heads });
  if (!(await get('file'))) await put('file', { at: Date.now(), visit, file: files[0], number: heads[0].number }).then(() => log('file-kept'), (e) => log('file-kept', { error: String(e) }));
  const kinds = Object.entries(Object.groupBy ? Object.groupBy(heads, (h) => `${h.kind.toUpperCase()} ${h.width} × ${h.height}`) : { [`${heads[0].kind} ${heads[0].width} × ${heads[0].height}`]: heads }).map(([k, l]) => `${l.length} ${k}`).join(', ');
  say(box, `${plural(files.length, 'image reçue', 'images reçues')} : ${kinds}, ${mega(files.reduce((n, f) => n + f.size, 0))} en tout.<br>Ouvertes et lues en ${seconds(sum.wall)}${sum.failed ? `, <span class="bad">${plural(sum.failed, 'ratée', 'ratées')} : ${sum.errors[0]}</span>` : ''}.${sum.tiles ? ` ${sum.tiles} tuiles lues.` : ''}`);
  $(box).classList.add('done');
  const button = document.createElement('button');
  button.className = 'quiet';
  button.textContent = `Envoyer ${plural(files.length, 'image', 'images')} à mon PC`;
  button.onclick = async () => {
    button.disabled = true;
    for (const [i, file] of files.entries()) { await fetch(`picture/${step}/${String(i + 1).padStart(2, '0')}-${file.name.replace(/[^\w.()-]/g, '_')}`, { method: 'POST', body: file }); button.textContent = `${i + 1} envoyées sur ${files.length}`; }
    log('sent', { step, count: files.length });
  };
  $(box).querySelector('.said').append(button);
}

for (const input of document.querySelectorAll('[data-size]')) input.onchange = () => { log('size', { when: input.dataset.size, value: input.value }); input.closest('.field').classList.add('done'); };

// ---- What stays on the device: 4.4 MB, as the scanner would keep for 550 pairs, once as Blobs and once as bytes
const base = new Promise((ok, no) => { const r = indexedDB.open('pick-on-iphone', 1); r.onupgradeneeded = () => r.result.createObjectStore('kept'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
base.catch(() => {});
const inBase = async (mode, work) => {
  const db = await base;
  return new Promise((ok, no) => {
    const t = db.transaction('kept', mode), r = work(t.objectStore('kept'));
    let why = null; // the transaction does not always say why it failed: the request does
    r.onerror = () => { why = r.error; };
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => no(why ?? t.error ?? new Error('stopped without a reason'));
  });
};
const get = (key) => inBase('readonly', (s) => s.get(key)), put = (key, value) => inBase('readwrite', (s) => s.put(value, key));
async function lookAtKept() {
  const old = await get('scan'), hour = (at) => new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (old) {
    const right = async (list) => { let n = 0; for (const [i, p] of list.entries()) try { if (number(new Uint8Array(p instanceof Blob ? await p.arrayBuffer() : p)) === old.numbers[i]) n++; } catch { /* unreadable */ } return n; };
    const blobs = await right(old.blobs ?? await get('blobs') ?? []), bytes = await right(old.bytes ?? await get('bytes') ?? []);
    log('kept', { found: true, from: old.visit, minutes: Math.round((Date.now() - old.at) / 6e4), of: old.numbers.length, blobs, bytes });
    say('kept', `Retrouvé, enregistré à ${hour(old.at)} : ${bytes} images sur ${old.numbers.length} en octets, ${blobs} en fichiers.`, bytes < old.numbers.length);
    $('kept').classList.add('done');
    const file = await get('file');
    if (file) await file.file.arrayBuffer().then((b) => log('kept-file', { from: file.visit, readable: number(new Uint8Array(b)) === file.number }), (e) => log('kept-file', { from: file.visit, readable: false, error: `${e.name} ${e.message}` }));
  } else {
    const bytes = Array.from({ length: 23 }, () => { const b = new Uint8Array(191000); for (let i = 0; i < b.length; i += 65536) crypto.getRandomValues(b.subarray(i, i + 65536)); return b; });
    // Bytes and Blobs apart, because a private tab may take one and refuse the other
    const saved = {}, kinds = { bytes: bytes.map((b) => b.buffer), blobs: bytes.map((b) => new Blob([b], { type: 'image/jpeg' })) };
    for (const [kind, list] of Object.entries(kinds)) saved[kind] = await put(kind, list).then(() => 'saved', (e) => `${e?.name} ${e?.message}`);
    saved.numbers = await put('scan', { at: Date.now(), visit, numbers: bytes.map((b) => number(b)) }).then(() => 'saved', (e) => `${e?.name} ${e?.message}`);
    log('kept', { found: false, saved });
    say('kept', `Rien d'une visite précédente. Enregistrement de ${mega(23 * 191000)}, à ${hour(Date.now())}. En octets : ${saved.bytes === 'saved' ? 'accepté' : `refusé (${saved.bytes})`}. En fichiers : ${saved.blobs === 'saved' ? 'accepté' : `refusé (${saved.blobs})`}.`);
  }
}

// ---- What the phone does with the page
for (const name of ['pagehide', 'pageshow', 'focus', 'blur']) addEventListener(name, (e) => log(name, { persisted: e.persisted }));
document.addEventListener('visibilitychange', () => { log(document.visibilityState); if (!document.hidden) flush(); });
addEventListener('error', (e) => log('page-error', { message: e.message, line: e.lineno }));
addEventListener('unhandledrejection', (e) => log('page-error', { message: String(e.reason) }));

$('copy').onclick = () => {
  const area = document.createElement('textarea');
  area.value = lines.map((l) => JSON.stringify(l)).join('\n');
  document.body.append(area);
  area.select();
  document.execCommand('copy');
  area.remove();
  $('copy').textContent = 'Rapport copié';
};
for (const button of document.querySelectorAll('[data-run]')) button.onclick = async () => {
  const { run: name } = button.dataset;
  button.disabled = true;
  await heavy(name, { speed: () => speed(), quick: () => speed(QUICK), private: privateTab }[name]).catch((error) => { log('failed', { step: name, error: String(error) }); say(name === 'quick' ? 'speed' : name, String(error), true); });
  button.disabled = false;
};

// ---- Start
let about = { sets: {} };
try {
  const trip = await setClock();
  let closed = null;
  try { closed = JSON.parse(localStorage.getItem('during')); localStorage.removeItem('during'); } catch { /* no storage */ }
  log('opened', { trip, offset, agent: navigator.userAgent, cores, screen: `${screen.width}x${screen.height}@${devicePixelRatio}`, secure: isSecureContext, touch: navigator.maxTouchPoints, came: performance.getEntriesByType?.('navigation')[0]?.type, closed });
  about = await fetch('about').then((r) => r.json());
  code = URL.createObjectURL(new Blob([await fetch('worker-code').then((r) => r.text())], { type: 'text/javascript' }));
  if (about.reader) [reference, marks] = await Promise.all([fetch('reference.bin').then((r) => r.arrayBuffer()), fetch('marks.json').then((r) => r.text())]);
  const { said, stop } = await team(1);
  stop();
  log('worker', said[0]);
  if (said[0].error) throw new Error(said[0].error);
  for (const button of document.querySelectorAll('[data-run]')) button.disabled = false;
  say('state', `Prêt. ${closed ? `La page avait été fermée pendant : ${closed.name}.` : ''}`);
  await lookAtKept().catch((error) => { log('kept', { error: `${error?.name} ${error?.message}` }); say('kept', `Rien n'a pu être enregistré : ${error}`, true); });
} catch (error) {
  log('failed', { step: 'start', error: String(error) });
  say('state', `Problème au démarrage : ${error}`, true);
}
