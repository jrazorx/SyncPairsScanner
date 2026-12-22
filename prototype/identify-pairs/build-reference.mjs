// PROTOTYPE, throwaway. Turns the reference images into the one small file that the page downloads.
//
//   node build-reference.mjs
//
// What the pictures cannot give is learned from tiles of the setup pairs only: the average edge map of a tile, the
// seven role icons, and the colour of the ring for each type.
import { gzipSync } from 'node:zlib';
import { AREAS, CELL, EDGE, addTileEdges, alignGrid, edgeMap, findTiles, loadReference, packReference, ringColour, sampleReference, sampleTile, visibleCells } from './recognise.js';
import { isMainThread, isSetupPair, loadPokemon, loadScreenshot, loadTrainer, pairByKey, pairs, runPool, serveJobs, truth, writeReferenceFile } from './lib-node.mjs';

let reference;
serveJobs(import.meta.url, (job) => {
  if (job.pictures) {
    const samples = job.pictures.map((file) => (job.folder === 'trainer' ? loadTrainer : loadPokemon)(file)).map((p) => job.areas.map((area) => sampleReference(p, AREAS[area])));
    return samples.map((list) => list.map(({ rgb, opaque }) => ({ rgb: Uint8Array.from(rgb, Math.round), opaque })));
  }
  const shot = loadScreenshot(job.screenshot);
  if (job.step === 'layout') {
    const map = edgeMap(shot);
    return job.tiles.map((t) => [...addTileEdges(map, t.x / map.factor, t.y / map.factor, CELL / map.factor, new Float32Array(EDGE.cells ** 2))]);
  }
  reference ??= loadReference(job.file);
  const grid = alignGrid(shot, findTiles(shot, reference.layout), reference);
  return job.tiles.map((t) => {
    const near = grid.tiles.find((g) => Math.hypot(g.x - t.x, g.y - t.y) < 8);
    if (!near) return null;
    const scale = grid.pitch / CELL;
    return { pair: t.pair, role: [...sampleTile(shot, near.x, near.y, scale, AREAS.role)], ring: ringColour(shot, near.x, near.y, scale) };
  }).filter(Boolean);
});

if (isMainThread) {
  const url = new URL(import.meta.url);
  const trainers = [...new Set(pairs.flatMap((p) => p.looks.map((l) => l.file)))];
  const pokemon = [...new Set(pairs.flatMap((p) => p.pokemon.map((l) => l.file)))];
  const pentagons = [...new Set(pairs.filter((p) => p.tera).flatMap((p) => p.pokemon.map((l) => pokemon.indexOf(l.file))))];
  const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
  const sampled = async (folder, files, areas) => (await runPool(url, chunks(files, 60).map((pictures) => ({ folder, pictures, areas })))).flat();
  const [trainerSamples, pokemonSamples] = await Promise.all([sampled('trainer', trainers, ['trainer']), sampled('pokemon', pokemon, ['circle', 'pentagon'])]);

  const join2 = (list) => { const out = new Uint8Array(list.reduce((s, a) => s + a.length, 0)); let at = 0; for (const a of list) { out.set(a, at); at += a.length; } return out; };
  const block = (name, list) => [{ name, bytes: join2(list.map((s) => s.rgb)) }, { name: `${name}Opaque`, bytes: join2(list.map((s) => s.opaque)) }];
  const blocks = [
    ...block('trainer', trainerSamples.map((s) => s[0])),
    ...block('circle', pokemonSamples.map((s) => s[0])),
    ...block('pentagon', pentagons.map((i) => pokemonSamples[i][1])),
  ];
  const header = {
    pairs: pairs.map((p) => ({
      key: p.key, name: p.name, player: p.player, role: p.role, type: p.type, released: p.released,
      looks: p.looks.map((l) => trainers.indexOf(l.file)), pokemon: p.pokemon.map((l) => pokemon.indexOf(l.file)),
    })),
    pentagonPictures: pentagons,
  };

  const setup = truth.filter((t) => isSetupPair(t.pair) && !t.cutOff);
  const jobs = [...Map.groupBy(setup, (t) => t.screenshot)].map(([screenshot, tiles]) => ({ screenshot, tiles }));
  const maps = (await runPool(url, jobs.map((job) => ({ ...job, step: 'layout' })))).flat();
  header.layout = maps[0].map((_, i) => +(maps.reduce((s, m) => s + m[i], 0) / maps.length).toFixed(2));

  const first = packReference(header, blocks);
  const marks = (await runPool(url, jobs.map((job) => ({ ...job, step: 'marks', file: first })))).flat();
  // A role icon is made of the samples that stay the same from tile to tile. The rest is background.
  const roles = [...new Set(pairs.map((p) => p.role))].sort();
  const icons = roles.map((role) => {
    const list = marks.filter((m) => pairByKey.get(m.pair).role === role).map((m) => m.role);
    const size = list[0].length;
    const mean = Array.from({ length: size }, (_, i) => list.reduce((s, m) => s + m[i], 0) / list.length);
    const spread = Array.from({ length: size }, (_, i) => Math.sqrt(list.reduce((s, m) => s + (m[i] - mean[i]) ** 2, 0) / list.length));
    return { rgb: Uint8Array.from(mean, Math.round), opaque: Uint8Array.from({ length: size / 3 }, (_, i) => ((spread[i * 3] + spread[i * 3 + 1] + spread[i * 3 + 2]) / 3 < 14 ? 1 : 0)) };
  });
  blocks.push(...block('roles', icons));
  header.roles = roles;
  header.types = Object.fromEntries([...Map.groupBy(marks.filter((m) => !pairByKey.get(m.pair).tera), (m) => pairByKey.get(m.pair).type)].sort().map(([type, list]) =>
    [type, [0, 1, 2].map((c) => list.map((m) => m.ring[c]).sort((a, b) => a - b)[list.length >> 1])]));

  const file = packReference(header, blocks);
  writeReferenceFile(file);
  console.log(`${pairs.length} pairs, ${trainers.length} trainer pictures of ${visibleCells(AREAS.trainer).length} samples, ${pokemon.length} Pokemon pictures of ${visibleCells(AREAS.circle).length} samples, ${pentagons.length} of them also in a five-sided frame (${visibleCells(AREAS.pentagon).length} samples)`);
  console.log(`learned from ${marks.length} setup tiles: layout, ${roles.length} roles (${icons.map((i) => i.opaque.reduce((a, b) => a + b)).join(', ')} samples), ${Object.keys(header.types).length} types`);
  console.log(`reference.bin: ${(file.length / 1e6).toFixed(2)} MB, ${(gzipSync(file, { level: 9 }).length / 1e6).toFixed(2)} MB compressed with gzip`);
  console.log(JSON.stringify(header.types));
}
