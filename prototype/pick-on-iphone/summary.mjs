// PROTOTYPE, throwaway. Sums up what the phones reported: node summary.mjs [text to look for in the browser's name]
// It also reads the same screenshots here, without a browser, to say whether the phone read them in the same way.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { number, signature } from './shared.js';

const PRIVATE = join(dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: import.meta.dirname, encoding: 'utf8' }).trim()), 'private');
const READER = join(PRIVATE, 'issue-14', 'work'), load = (...path) => import(new URL(`file:///${join(READER, ...path).replaceAll('\\', '/')}`));
const all = readFileSync(join(PRIVATE, 'issue-16', 'events.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)), wanted = process.argv[2] ?? 'iPhone';
const s = (ms) => (ms === null || ms === undefined ? '-' : `${(ms / 1000).toFixed(2)} s`), ms = (v) => (v === null || v === undefined ? '-' : `${Math.round(v)} ms`), mb = (n) => `${(n / 1e6).toFixed(1)} MB`;

// ---- The same screenshots, read here
const { loadReference } = await load('recognition', 'recognise.js'), { loadMarks } = await load('recognition', 'progress.js'), { readScreenshot } = await load('recognition', 'scan.js'), { decodePng } = await load('png.mjs');
const reference = loadReference(new Uint8Array(readFileSync(join(READER, 'data', 'reference.bin'))).slice().buffer), known = loadMarks(readFileSync(join(READER, 'data', 'marks.json'), 'utf8'));
const read = (path) => signature(readScreenshot(decodePng(readFileSync(path)), reference, known));
const RECENT = join(PRIVATE, 'captures', 'issue-8', 'iphone-2025-1320x2868-png-fr'), HEIC = join(PRIVATE, 'captures', 'issue-8', 'iphone-2025-1320x2868-heic-fr');
const originals = new Map([[RECENT, /\.png$/], [HEIC, /\.heic$/]].flatMap(([folder, kind]) => (existsSync(folder) ? readdirSync(folder).filter((n) => kind.test(n)) : []).map((n) => [number(readFileSync(join(folder, n))), n])));
const here = {};
const mine = (set) => (here[set] ??= readdirSync(set === 'recent' ? RECENT : join(PRIVATE, 'issue-16', 'old-750x1334')).filter((n) => n.endsWith('.png')).sort().map((n) => read(join(set === 'recent' ? RECENT : join(PRIVATE, 'issue-16', 'old-750x1334'), n))));
const same = (a, b) => (JSON.stringify(a) === JSON.stringify(b) ? 'the same' : `different: ${a.tiles.filter((t) => !b.tiles.includes(t)).length} tiles of ${b.tiles.length}, header ${[a.tab, a.count]} for ${[b.tab, b.count]}`);

// ---- One block per phone, in the order of the visits. In a private tab, Safari says a wrong screen size: the same phone
// then comes out as another one.
const visits = new Map(all.filter((e) => e.event === 'opened').map((e) => [e.visit, e])), phones = Map.groupBy([...visits.values()].filter((e) => e.agent.includes(wanted)), (e) => `${e.screen} ${e.agent.match(/Version\/[\d.]+/)?.[0] ?? e.agent.match(/Chrome\/\d+/)?.[0]}`);
for (const [phone, list] of phones) {
  console.log(`\n######## ${phone}, says ${list[0].cores} cores\n${list[0].agent}`);
  for (const v of list) for (const e of all.filter((x) => x.visit === v.visit)) {
    const at = `${e.time} ${e.visit}`;
    if (e.event === 'opened') console.log(`\n-- ${at} opened (${e.came})${e.closed ? `, the page had been closed during: ${e.closed.name}` : ''}`);
    if (e.event === 'speed') console.log(`${at} ${e.set.padEnd(6)} ${e.way.padEnd(6)} x${e.workers}${e.lanes ? `, ${e.lanes} open at once` : ''} ${String(e.pictures).padStart(2)} pictures: ${s(e.wall)} | open ${ms(e.open)}, pixels ${ms(e.pixels)}, read ${ms(e.read)} | longest freeze ${ms(e.freeze)}${e.failed ? ` | ${e.failed} FAILED ${e.errors[0]}` : ''}${e.same ? '' : ' | NOT ALWAYS THE SAME READING'}`);
    if (e.event === 'speed-readings') for (const [set, r] of Object.entries(e.results)) console.log(`${at} ${set}: read as on this PC? ${r.map((x, i) => same(x, mine(set)[i])).join(' | ')}`);
    if (e.event === 'private-read') console.log(`${at} private tab, ${s(e.wall)}: read as on this PC? ${e.results.map((x, i) => same(x, mine('recent')[i])).join(' | ')}`);
    if (e.event === 'colours') console.log(`${at} colours, ${e.picture}, ${e.way}: ${e.error ?? `${e.changed} of ${e.pixels} pixels changed, by ${e.most} at most, ${JSON.stringify(e.steps)}`}`);
    if (e.event === 'picked') {
      const days = e.files.map((f) => f[3]).sort((a, b) => a - b), kinds = Object.entries(Object.groupBy(e.files, (f) => f[1])).map(([k, l]) => `${l.length} ${k}`).join(', ');
      console.log(`${at} ${e.step}: ${e.count} files, ${kinds}, ${mb(e.bytes)} | after Done ${s(e.sinceDone)}, after the button ${s(e.open)} | dates of the files spread over ${s(days.at(-1) - days[0])}, the last one ${s(e.pc - days.at(-1))} before they arrived`);
    }
    if (e.event === 'cancelled') console.log(`${at} ${e.step}: CANCELLED after ${s(e.open)}, after Done ${s(e.sinceDone)}`);
    if (e.event === 'pick-read' || e.event === 'pick-read-page') console.log(`${at} ${e.step}, ${e.way} x${e.workers}: ${e.pictures} pictures in ${s(e.wall)} | open ${ms(e.open)}, pixels ${ms(e.pixels)}, read ${ms(e.read)} | ${e.tiles} tiles${e.failed ? ` | ${e.failed} FAILED ${e.errors[0]}` : ''}`);
    if (e.event === 'pick-files') for (const f of e.files) console.log(`     ${f.name} | ${f.type} | ${f.kind} ${f.width}x${f.height} ${f.depth ?? ''} ${mb(f.size)}${f.quality ? ` quality ${f.quality}, sampling ${f.sampling}` : ''}${f.profile ? ` "${f.profile}"` : ''} ${(f.parts ?? f.brands ?? [f.start]).join(' ').slice(0, 150)}${originals.has(f.number) ? ` = ${originals.get(f.number)}, byte for byte` : ''}`);
    if (['kept', 'kept-file', 'file-kept', 'sent', 'failed', 'page-error', 'worker', 'private-tab', 'size'].includes(e.event)) { const { at: a, time, visit, event, t, pc, ...rest } = e; console.log(`${at} ${event} ${JSON.stringify(rest)}`); }
    if (['hidden', 'visible', 'pagehide'].includes(e.event)) console.log(`${at} ${e.event}`);
  }
}
