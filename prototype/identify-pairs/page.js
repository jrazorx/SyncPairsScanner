// PROTOTYPE, throwaway. The main thread: gives the screenshots to the Workers, gathers the readings, shows everything.
import { CELL, checkAvatar, gather, loadReference, rowInList, twinsOf } from './recognise.js';

const $ = (id) => document.getElementById(id);
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
const ms = (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${v.toFixed(v < 10 ? 1 : 0)} ms`);
const cores = navigator.hardwareConcurrency ?? 2;

const at = performance.now();
const response = await fetch('reference.bin');
const file = await response.arrayBuffer();
const downloaded = performance.now() - at;
const reference = loadReference(file);
const twins = new Set(twinsOf(reference.pairs).flat().map((p) => p.key));
const local = await fetch('captures.json').then((r) => (r.ok ? r.json() : null)).catch(() => null); // only on the owner's PC

// ?auto reads the screenshots of private/ at once, ?tab=sync-grid only those of one tab, ?workers=2 sets the number of Workers.
const asked = new URLSearchParams(location.search);
$('workers').value = asked.get('workers') ?? Math.max(1, Math.min(4, cores - 1));
$('facts').textContent = `${reference.pairs.length} pairs in the list, reference file ${(file.byteLength / 1e6).toFixed(2)} MB (${(Number(response.headers.get('x-compressed')) / 1e6).toFixed(2)} MB to download), ${cores} cores.`;
if (local) {
  if (asked.has('tab')) local.screenshots = local.screenshots.filter((s) => s.tab === asked.get('tab'));
  $('local').hidden = false;
  $('local').textContent = `Read the ${local.screenshots.length} screenshots of private/`;
  $('local').onclick = () => run(local.screenshots.map((s) => ({ ...s, load: () => fetch(`captures/${s.name}`).then((r) => r.blob()) })), local);
}
$('pick').onchange = (event) => run([...event.target.files].map((f) => ({ name: f.name, load: async () => f })), null);
$('only').onchange = () => document.body.classList.toggle('all', !$('only').checked);
document.body.classList.toggle('all', !$('only').checked);
if (local && asked.has('auto')) $('local').click();

async function run(shots, verified) {
  const count = Math.min(Number($('workers').value) || 1, shots.length);
  $('state').textContent = 'Starting…';
  const awake = await navigator.wakeLock?.request('screen').catch(() => null); // a phone that turns its screen off slows the page down
  const start = performance.now(), results = new Array(shots.length), team = [];
  let next = 0, done = 0, prepare = 0, loading = 0;
  await Promise.all(Array.from({ length: count }, () => new Promise((resolve, reject) => {
    const worker = new Worker('worker.js', { type: 'module' });
    team.push(worker);
    const give = async () => {
      if (next >= shots.length) return resolve();
      const id = next++, from = performance.now(), picture = await shots[id].load();
      loading += performance.now() - from; // from the PC here, from the phone's own storage in the real tool
      worker.postMessage({ id, file: picture });
    };
    worker.onerror = (e) => reject(new Error(e.message));
    worker.onmessage = ({ data }) => {
      if (data.ready) prepare = Math.max(prepare, data.ready);
      else { results[data.id] = data; $('state').textContent = `${++done} of ${shots.length} screenshots read`; }
      give();
    };
    worker.postMessage({ reference: file });
  })));
  const wall = performance.now() - start - loading / count;

  const summary = verified ? againstTruth(shots, results, verified) : onTheirOwn(results);
  const times = Object.fromEntries(['decode', 'find', 'align', 'compare', 'thumbs'].map((k) => [k, median(results.map((r) => r.ms[k] ?? 0))]));
  const report = {
    browser: navigator.userAgent, cores, deviceMemory: navigator.deviceMemory ?? null, workers: count, screenshots: shots.length, loading: loading / shots.length,
    size: results[0] && `${results[0].width}x${results[0].height}`, wall, downloaded, prepare, times, ...summary,
    keptPictures: results.reduce((s, r) => s + (r.picture?.size ?? 0), 0), errors: results.filter((r) => r.error).map((r) => r.error),
  };
  show(shots, results, report);
  report.memory = await memory(); // with the Workers still there
  for (const worker of team) worker.terminate();
  awake?.release();
  show(shots, results, report);
  window.result = report;
  fetch('report', { method: 'POST', body: JSON.stringify(report) }).catch(() => {});
  // For compare-browser.mjs: the same tiles must be read in the same way in the browser and in Node.
  if (verified) fetch('readings', { method: 'POST', body: JSON.stringify(results.map((r, i) => ({ name: shots[i].name, tiles: r.tiles.map((t) => ({ row: t.row, col: t.col, x: t.x, y: t.y, key: t.best.pair.key, fits: t.fits, t: t.best.t, p: t.best.p })) }))) });
}

/** Each tab is gathered on its own, as the scanner would do, then compared with the verified file. */
function againstTruth(shots, results, { places, screen, total }) {
  const out = { pairs: 0, tiles: 0, wrong: 0, silent: 0, doubtful: 0, tabs: {} };
  for (const tab of new Set(shots.map((s) => s.tab))) {
    const tiles = [];
    results.forEach((r, i) => { if (shots[i].tab === tab) for (const t of r.tiles) { t.place = Math.round(rowInList(t.y, r.bar, r.pitch, total, screen)) * 4 + t.col; tiles.push(t); } });
    const entries = gather(tiles, reference), byPlace = new Map(entries.map((e) => [e.place, e]));
    for (const t of tiles) {
      const e = byPlace.get(t.place);
      Object.assign(t, { sure: e.sure, reasons: e.reasons, pair: e.pair, truth: places[tab][t.place] });
    }
    const wrong = entries.filter((e) => e.pair.key !== places[tab][e.place]);
    out.tabs[tab] = { places: entries.length, expected: Object.keys(places[tab]).length, wrong: wrong.length, silent: wrong.filter((e) => e.sure).length, doubtful: entries.filter((e) => !e.sure).length };
    out.tiles += tiles.length;
    for (const k of ['wrong', 'silent', 'doubtful']) out[k] += out.tabs[tab][k];
    out.pairs = Math.max(out.pairs, new Set(entries.map((e) => e.pair.key)).size);
  }
  return out;
}

/** Screenshots picked by hand: the tab is not known, so tiles are only checked against each other for the avatar. */
function onTheirOwn(results) {
  const tiles = results.flatMap((r) => r.tiles);
  checkAvatar(tiles, reference);
  for (const t of tiles) if (twins.has(t.pair.key)) { t.sure = false; t.reasons = ['nothing tells it from its twin']; }
  return { pairs: new Set(tiles.map((t) => t.pair.key)).size, tiles: tiles.length, doubtful: tiles.filter((t) => !t.sure).length };
}

/** Everything the page and its Workers hold. Chrome only, and only when the server sends the headers for it. */
async function memory() {
  if (!performance.measureUserAgentSpecificMemory) return null;
  const wait = new Promise((resolve) => setTimeout(resolve, 25000, null));
  return Promise.race([performance.measureUserAgentSpecificMemory().then((m) => m.bytes, () => null), wait]);
}

function show(shots, results, r) {
  const row = (name, value) => `<tr><th>${name}</th><td>${value}</td></tr>`;
  $('state').textContent = `Done: ${r.screenshots} screenshots, ${r.tiles} tiles, ${r.pairs} different pairs.`;
  $('summary').innerHTML = [
    r.wrong === undefined ? '' : row('Wrong pair', `${r.wrong}, of which not flagged ${r.silent}`),
    row('Doubtful', r.doubtful),
    ...Object.entries(r.tabs ?? {}).map(([tab, t]) => row(tab, `${t.places} places of ${t.expected}, wrong ${t.wrong}, doubtful ${t.doubtful}`)),
    row('Whole scan', `${ms(r.wall)} with ${r.workers} Workers`),
    row('One screenshot', `${ms(Object.values(r.times).reduce((a, b) => a + b, 0))}: open ${ms(r.times.decode)}, find the tiles ${ms(r.times.find)}, align ${ms(r.times.align)}, compare ${ms(r.times.compare)}, small pictures ${ms(r.times.thumbs)}`),
    row('Reference file', `download ${ms(r.downloaded)}, prepare ${ms(r.prepare)}`),
    row('Memory, page and Workers', r.memory ? `${(r.memory / 1e6).toFixed(0)} MB` : 'not given by this browser'),
    row('Small pictures kept', `${(r.keptPictures / 1e6).toFixed(1)} MB`),
    r.errors.length ? row('Errors', r.errors.join('<br>')) : '',
  ].join('');
  $('tiles').replaceChildren(...results.map((result, i) => {
    const section = document.createElement('section');
    const doubts = result.tiles.filter((t) => !t.sure || (t.truth && t.truth !== t.pair.key)).length;
    section.className = doubts ? 'has-doubt' : '';
    section.innerHTML = `<h2>${shots[i].tab ?? shots[i].name} <small>${result.tiles.length} tiles${doubts ? `, ${doubts} doubtful` : ''}</small></h2>`;
    const url = result.picture && URL.createObjectURL(result.picture), grid = document.createElement('div');
    grid.className = 'grid';
    for (const t of result.tiles) {
      const card = document.createElement('figure');
      const wrong = t.truth && t.truth !== t.pair.key;
      card.className = wrong ? 'wrong' : t.sure ? 'sure' : 'doubt';
      card.innerHTML = `<i style="background:url(${url}) ${-t.col * 76}px ${-result.rows.indexOf(t.row) * 76}px"></i><figcaption>${t.pair.name}<br><small>trainer ${t.best.t === null ? 'avatar' : t.best.t.toFixed(1)}, Pokémon ${t.best.p.toFixed(1)}${t.sure ? '' : `<br><b>${t.reasons.join(', ')}</b>`}</small></figcaption>`;
      grid.append(card);
    }
    section.append(grid);
    return section;
  }));
}
