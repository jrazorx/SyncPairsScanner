// Pairs whose pictures look alike: each one is compared with all the others.
import { expect, test } from 'vitest';
import { alcremies, copies, dataFrom, pair, paint, plain, run } from './made-up.ts';

/** A grey picture with brighter places: the first pixel of each one, the last one, and by how much. */
const grey = (...brighter: [left: number, top: number, right: number, bottom: number, by: number][]) => paint((x, y) => {
  const by = brighter.find(([left, top, right, bottom]) => x >= left && x <= right && y >= top && y <= bottom)?.[4] ?? 0;
  return [100 + by, 100 + by, 100 + by];
});

/** Two pairs with the same Pokémon, so that only their trainers can tell them apart. */
const ada = pair({
  id: '10100000000', trainer: 'Ada', pokemon: 'Mossling', ex: false, actor: 'ch0101_00_ada', stages: ['pm0901_00_moss'],
});
const bea = pair({
  ...ada, id: '10200000000', number: '002|0901', trainer: 'Bea', actor: 'ch0102_00_bea', released: 1_950_000_000,
});

test('two trainers that only differ between the points get more points, where they differ most, until it is enough', () => {
  // Each place covers one cell that no point sees: row 12 and column 9, row 16 and column 12, row 8 and column 15.
  const pictures = {
    ch0101_00_ada: grey(), ch0102_00_bea: grey([43, 67, 46, 71, 40], [54, 82, 57, 85, 30], [64, 53, 68, 57, 20]),
  };
  const { added, alike, pairs } = dataFrom(copies([ada, bea], { pictures }));

  expect(added).toEqual([{
    pictures: [pairs[0].looks[0], pairs[1].looks[0]],
    cells: [12 * 28 + 9, 16 * 28 + 12],
    colours: [[100, 100, 100, 100, 100, 100], [140, 140, 140, 130, 130, 130]],
  }]);
  expect(alike).toEqual([]);
});

test('what the 36 usual points see counts too, so that up to twelve more can be enough', () => {
  // At each point, 6² + 6² + 8² = 136. Under 80² = 6400 with 47 points, and over it with 48.
  const pictures = { ch0101_00_ada: plain([100, 100, 100]), ch0102_00_bea: plain([106, 106, 108]) };
  const { added, alike } = dataFrom(copies([ada, bea], { pictures }));

  expect(added.map(({ cells }) => cells.length)).toEqual([12]);
  expect(alike).toEqual([]);
});

test.for([
  ['they have the same pictures', { ch0101_00_ada: grey(), ch0102_00_bea: grey() }],
  // At each point, 2² + 8² + 8² = 132. It would take 49 of them, and there are 36.
  ['twelve more points would not be enough', { ch0101_00_ada: plain([100, 100, 100]), ch0102_00_bea: plain([102, 108, 108]) }],
  ['only their Pokémon differ, and too little', {
    ch0101_00_ada: grey(), ch0102_00_bea: grey(), pm0901_00_moss: grey(), pm0901_01_moss: grey([0, 0, 127, 127, 8]),
  }],
] as const)('nothing tells two pairs apart, so they are named and the last one is a problem: %s', ([, pictures]) => {
  const stages = 'pm0901_01_moss' in pictures ? ['pm0901_01_moss'] : bea.stages;
  const { data, problems } = run(copies([ada, { ...bea, stages }], { pictures }));

  expect(data.alike).toEqual([['10200000000', '10100000000']]); // as the game lists them, the last one that came out first
  expect(data.added).toEqual([]);
  expect(problems).toEqual([{ key: 'alike:10200000000', text: 'Bea & Mossling: nothing tells it apart from Ada & Mossling.' }]);
});

test.for([
  ['its role', { role: 'Field' }],
  ['its type', { type: 'Grass' }],
] as const)('two pairs with the same pictures are told apart when the tile shows a difference: %s', ([, other]) => {
  const { alike } = dataFrom(copies([ada, { ...bea, ...other }], { pictures: { ch0101_00_ada: grey(), ch0102_00_bea: grey() } }));
  expect(alike).toEqual([]);
});

test('the two Player & Alcremie are named, and nothing is wrong: the game itself gave the same pair twice', () => {
  expect(dataFrom(copies(alcremies)).alike).toEqual([['18000020981|2', '18000020981']]);
});

test('another pair that nothing tells apart from them is a problem', () => {
  const older = pair({
    ...alcremies[0], id: '18000010000', number: '001|0869|3', stars: 3, forms: undefined, stages: ['pm0869_12_cake'],
    released: 1_600_000_000,
  });
  expect(run(copies([...alcremies, older])).problems).toEqual(['18000020981|2', '18000020981'].map((id) => (
    { key: `alike:${id}`, text: 'Player & Alcremie: nothing tells it apart from Player & Alcremie.' }
  )));
});
