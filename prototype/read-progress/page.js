// PROTOTYPE, throwaway. The main thread: gives the screenshots to the Workers, gathers the readings, shows everything.
import { loadReference } from '../identify-pairs/recognise.js';
import { gatherScan } from './scan.js';

const $ = (id) => document.getElementById(id);
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
const ms = (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${v.toFixed(v < 10 ? 1 : 0)} ms`);
const LABELS = { stars: 'Stars', level: 'Move level', exRole: 'EX Role', cap: 'Energy cap' };
const say = (name, value) => (name === 'level' ? (value > 5 ? `${value}/5, superawakening` : `${value}/5`) : name === 'cap' && value === 'none' ? 'no Sync Grid' : name === 'exRole' && value === 'none' ? 'has none' : String(value));

const [file, marks] = await Promise.all(['reference.bin', 'marks.json'].map(async (name) => { const r = await fetch(name); return { size: Number(r.headers.get('x-compressed')), data: name.endsWith('.bin') ? await r.arrayBuffer() : await r.text() }; }));
const reference = loadReference(file.data), { facts } = JSON.parse(marks.data);
const local = await fetch('captures.json').then((r) => (r.ok ? r.json() : null)).catch(() => null); // only on the owner's PC

// ?auto reads the screenshots of private/ at once, ?tab=sync-grid only those of one tab, ?workers=2 sets the number of
// Workers, ?memory measures the memory too.
const asked = new URLSearchParams(location.search), cores = navigator.hardwareConcurrency ?? 2;
$('workers').value = asked.get('workers') ?? Math.max(1, Math.min(4, cores - 1));
$('facts').textContent = `${reference.pairs.length} pairs in the list. To download: ${(file.size / 1e6).toFixed(2)} MB for the pairs, ${(marks.size / 1e3).toFixed(0)} KB for the stars, levels and digits.`;
if (local) {
  const wanted = asked.get('tab') ? [asked.get('tab')] : ['ex-role', 'sync-grid'];
  local.screenshots = local.screenshots.filter((s) => wanted.includes(s.tab));
  $('local').hidden = false;
  $('local').textContent = `Read the ${local.screenshots.length} screenshots of private/ (${wanted.join(' and ')})`;
  $('local').onclick = () => run(local.screenshots.map((s) => ({ ...s, load: () => fetch(`captures/${s.name}`).then((r) => r.blob()) })), local.right);
}
$('pick').onchange = (event) => run([...event.target.files].map((f) => ({ name: f.name, load: async () => f })), null);
$('only').onchange = () => document.body.classList.toggle('only', $('only').checked);
if (local && asked.has('auto')) $('local').click();

async function run(shots, right) {
  const count = Math.min(Number($('workers').value) || 1, shots.length), start = performance.now(), results = new Array(shots.length), team = [];
  $('state').textContent = 'Starting…';
  const awake = await navigator.wakeLock?.request('screen').catch(() => null); // a phone that turns its screen off slows the page down
  let next = 0, done = 0, loading = 0;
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
    worker.onmessage = ({ data }) => { if (!data.ready) { results[data.id] = data; $('state').textContent = `${++done} of ${shots.length} screenshots read`; } give(); };
    worker.postMessage({ reference: file.data, marks: marks.data });
  })));
  const from = performance.now(), { lines, counts } = gatherScan(results, reference, facts), gathered = performance.now() - from;
  const wall = performance.now() - start - loading / count;
  // Everything the page and its Workers hold. Chrome only, and it can take 20 seconds.
  const memory = asked.has('memory') && performance.measureUserAgentSpecificMemory ? await performance.measureUserAgentSpecificMemory().then((m) => m.bytes, () => null) : null;
  for (const worker of team) worker.terminate();
  awake?.release();

  for (const line of lines) {
    const real = right && Object.assign({}, ...line.views.map((v) => right[line.pair.key]?.[v.tab]));
    line.wrong = real ? Object.keys(line.values).filter((k) => line.values[k].value !== real[k]) : [];
    line.doubts = [...line.reasons.map((r) => `pair: ${r}`), ...Object.entries(line.values).flatMap(([k, v]) => v.reasons.map((r) => `${LABELS[k]}: ${r}`))];
  }
  const parts = Object.keys(results.find((r) => r.tiles.length)?.ms ?? {}), times = Object.fromEntries(parts.map((k) => [k, median(results.map((r) => r.ms[k] ?? 0))]));
  const report = {
    browser: navigator.userAgent, cores, workers: count, screenshots: shots.length, tabs: [...new Set(shots.map((s) => s.tab))].join(' '), loading: loading / shots.length, memory, size: results[0] && `${results[0].width}x${results[0].height}`, wall, gathered, times, counts,
    pairs: lines.length, wrong: right ? lines.filter((l) => l.wrong.length).length : null, silent: right ? lines.filter((l) => l.wrong.length && !l.doubts.length).length : null, doubtful: lines.filter((l) => l.doubts.length).length,
    errors: results.filter((r) => r.error).map((r) => r.error),
  };
  show(shots, results, lines, report);
  window.result = report;
  fetch('report', { method: 'POST', body: JSON.stringify(report) }).catch(() => {});
  // For compare-browser.mjs: the same tiles must be read in the same way in the browser and in Node.
  if (right) await fetch('readings', { method: 'POST', body: JSON.stringify(results.map((r, i) => ({ name: shots[i].name, tab: r.screen.tab?.value, count: r.screen.count?.value, tiles: r.tiles.map((t) => ({ row: t.row, col: t.col, pair: t.read.pair.key, values: Object.fromEntries(Object.entries(t.progress).map(([k, v]) => [k, v.value])), doubts: Object.values(t.progress).flatMap((v) => v.reasons).length, gap: t.progress.level.details.digit.gap })) }))) });
  document.title = 'done';
}

function show(shots, results, lines, r) {
  const row = (name, value) => `<tr><th>${name}</th><td>${value}</td></tr>`;
  $('state').textContent = `Done: ${r.screenshots} screenshots, ${r.pairs} different pairs.`;
  $('summary').innerHTML = [
    ...Object.entries(r.counts).map(([tab, c]) => row(tab, `${c.seen} pairs seen, the header says ${c.announced ?? '?'}${c.announced > c.seen ? `: <b>${c.announced - c.seen} are missing</b>` : ''}`)),
    r.wrong === null ? '' : row('Pairs with a wrong value', `${r.wrong}, of which not flagged ${r.silent}`),
    row('Pairs with a doubt', r.doubtful),
    row('Whole scan', `${ms(r.wall)} with ${r.workers} Workers, of which ${ms(r.gathered)} to gather everything`),
    row('One screenshot', `${ms(Object.values(r.times).reduce((a, b) => a + b, 0))}: ${Object.entries(r.times).map(([k, v]) => `${k} ${ms(v)}`).join(', ')}`),
    r.errors.length ? row('Errors', r.errors.join('<br>')) : '',
  ].join('');
  const doubt = (x) => (x?.reasons.length ? ` <b>${x.reasons.join(', ')}</b>` : '');
  $('screens').querySelector('table').innerHTML = `<tr><th>Screenshot</th><th>Open tab</th><th>Pairs</th><th>Filter</th><th>Tiles</th></tr>${results.map(({ screen: s, tiles }, i) => `<tr><td>${shots[i].name}</td><td>${s.tab?.value ?? '?'}${doubt(s.tab)}</td><td>${s.count?.value ?? '?'}${doubt(s.count)}</td><td>${s.filter ? (s.filter.value === null ? '?' : s.filter.value ? 'on' : 'off') : '?'}${doubt(s.filter)}</td><td>${tiles.length}</td></tr>`).join('')}`;
  const urls = results.map((x) => (x.picture ? URL.createObjectURL(x.picture) : ''));
  // The doubtful pairs first, then in the order of the list.
  $('pairs').replaceChildren(...[...lines].sort((a, b) => b.wrong.length - a.wrong.length || (b.doubts.length > 0) - (a.doubts.length > 0)).map((line) => {
    const card = document.createElement('figure'), tabs = new Map(line.views.map((v) => [v.tab, v]));
    card.className = line.wrong.length ? 'wrong' : line.doubts.length ? 'doubt' : 'sure';
    const tiles = [...tabs.values()].map(({ at, tab }) => `<i title="${tab}" style="background:url(${urls[at.shot]}) ${-at.col * 88}px ${-results[at.shot].rows.indexOf(at.row) * 88}px"></i>`).join('');
    card.innerHTML = `<div>${tiles}</div><figcaption>${line.pair.name}<dl>${Object.entries(line.values).map(([k, v]) => `<dt>${LABELS[k]}</dt> <dd>${say(k, v.value)}</dd>`).join('')}</dl>${line.doubts.map((d) => `<b>${d}</b>`).join('<br>')}</figcaption>`;
    return card;
  }));
}
