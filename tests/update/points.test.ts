// The reference points that the job takes from the game's pictures.
import { expect, test } from 'vitest';
import type { Points } from '../../src/engine/reference.ts';
import { alcremies, copies, dataFrom, pair, paint, picturePath, plain, png, pointsOf, rewrite, table } from './made-up.ts';

/** The colour of each picture, all of them being plain. */
const coloursOf = (points: Points, pictures: readonly number[]) => pictures.map((picture) => {
  const [first, ...others] = pointsOf(points, picture);
  for (const other of others) expect(other).toEqual(first);
  return first;
});

test('a trainer has its points in every look, a Pokémon at every stage of its evolution', () => {
  const { pairs: [ada, otto], trainers, pokemon } = dataFrom(copies([
    pair({
      id: '10100000000', actor: 'ch0101_00_ada', exOutfit: 'ch0101_05_ada',
      stages: ['pm0901_00_bud', 'pm0902_00_leaf', 'pm0903_00_bloom'],
    }),
    pair({ id: '10200000000', ex: false, actor: 'ch0102_00_otto', stages: ['pm0904_00_pup'] }),
  ], {
    pictures: {
      ch0101_00_ada: plain([200, 30, 60]), ch0101_00_ada_expose: plain([20, 130, 220]), ch0101_05_ada_expose: plain([240, 200, 10]),
      ch0102_00_otto: plain([90, 90, 90]),
      pm0901_00_bud: plain([10, 250, 10]), pm0902_00_leaf: plain([10, 180, 10]), pm0903_00_bloom: plain([250, 120, 250]),
      pm0904_00_pup: plain([160, 80, 0]),
    },
  }));

  expect(coloursOf(trainers, ada.looks)).toEqual([[200, 30, 60], [20, 130, 220], [240, 200, 10]]);
  expect(coloursOf(pokemon, ada.stages)).toEqual([[10, 250, 10], [10, 180, 10], [250, 120, 250]]);
  expect(coloursOf(trainers, otto.looks)).toEqual([[90, 90, 90]]);
  expect(coloursOf(pokemon, otto.stages)).toEqual([[160, 80, 0]]);
});

/** Where the points of a trainer and of a Pokémon are in a picture of 256 each way: the prototype took these very ones. */
const TRAINER = [
  [96, 88], [132, 88], [82, 95], [118, 95], [68, 103], [103, 103], [139, 103], [89, 110], [125, 110], [75, 117], [111, 117],
  [61, 124], [96, 124], [132, 124], [82, 131], [118, 131], [68, 138], [103, 138], [139, 138], [54, 145], [89, 145], [125, 145],
  [75, 152], [111, 152], [61, 159], [96, 159], [82, 167], [118, 167], [68, 174], [103, 174], [89, 181], [75, 188], [111, 188],
  [96, 195], [82, 202], [118, 202],
];
const ROUND = [
  [133, 29], [102, 45], [178, 45], [72, 60], [148, 60], [41, 75], [117, 75], [194, 75], [87, 90], [163, 90], [56, 106],
  [133, 106], [209, 106], [26, 121], [102, 121], [178, 121], [72, 136], [148, 136], [224, 136], [41, 151], [117, 151],
  [194, 151], [87, 167], [163, 167], [56, 182], [133, 182], [209, 182],
];
const FIVE_SIDED = [
  [125, 59], [101, 71], [161, 71], [78, 84], [137, 84], [196, 84], [54, 96], [113, 96], [173, 96], [90, 108], [149, 108],
  [208, 108], [66, 121], [125, 121], [185, 121], [42, 133], [101, 133], [161, 133], [220, 133], [78, 146], [137, 146],
  [196, 146], [54, 158], [113, 158], [173, 158], [90, 171], [149, 171], [208, 171],
];

test('the points are taken where no star, icon, frame nor band ever covers the picture', () => {
  const places = paint((x, y) => [2 * x, 2 * y, 0]);
  const { trainers, pokemon } = dataFrom(copies(
    [pair({ id: '10100000000', ex: false, actor: 'ch0101_00_ada', stages: ['pm0901_00_bud'] })],
    { pictures: { ch0101_00_ada: places, pm0901_00_bud: places } },
  ));

  expect(pointsOf(trainers, 0)).toEqual(TRAINER.map(([x, y]) => [x, y, 0]));
  expect(pointsOf(pokemon, 0)).toEqual(ROUND.map(([x, y]) => [x, y, 0]));
});

test('a point that falls on a transparent part says nothing, and its colour is not kept', () => {
  const { trainers } = dataFrom(copies(
    [pair({ id: '10100000000', ex: false, actor: 'ch0101_00_ada' })],
    { pictures: { ch0101_00_ada: paint((x) => [200, 100, 50, x < 64 ? 240 : 255]) } },
  ));

  expect(pointsOf(trainers, 0)).toEqual(TRAINER.map(([x]) => (x < 128 ? null : [200, 100, 50])));
  expect([...trainers.colours.subarray(0, 6)]).toEqual([0, 0, 0, 200, 100, 50]);
});

test('a picture that two pairs share is kept once', () => {
  const { pairs: [ada, otto], trainers, pokemon } = dataFrom(copies([
    pair({ id: '10100000000', stages: ['pm0901_00_bud', 'pm0902_00_leaf'] }),
    pair({ id: '10200000000', stages: ['pm0902_00_leaf'] }),
  ]));

  expect(otto.stages).toEqual([ada.stages[1]]);
  expect([trainers.count, pokemon.count]).toEqual([4, 2]);
});

test('a Pokémon that can sit in a five-sided frame has the points of both frames', () => {
  const { pairs: [, otto], pokemon, fiveSided } = dataFrom(copies([
    pair({ id: '10100000000', stages: ['pm0901_00_bud'] }),
    pair({ id: '10200000000', stages: ['pm0902_00_gem'], fiveSided: true }),
  ], { pictures: { pm0902_00_gem: paint((x, y) => [2 * x, 2 * y, 0]) } }));

  expect(otto.fiveSided).toBe(true);
  expect(fiveSided.pictures).toEqual(otto.stages);
  expect(pointsOf(pokemon, otto.stages[0])).toEqual(ROUND.map(([x, y]) => [x, y, 0]));
  expect(pointsOf(fiveSided, 0)).toEqual(FIVE_SIDED.map(([x, y]) => [x, y, 0]));
});

test('a character that the game draws under another name has its points all the same', () => {
  const { pairs: [pia], trainers } = dataFrom(copies(
    [pair({ id: '10300000000', actor: 'ch0103_00_pia', drawnAs: 'ch0604_00_gardener' })],
    { pictures: { ch0604_00_gardener: plain([200, 30, 60]), ch0604_00_gardener_expose: plain([20, 130, 220]) } },
  ));

  expect(coloursOf(trainers, pia.looks)).toEqual([[200, 30, 60], [20, 130, 220]]);
});

test("a Player's pair says so, and has no look: its trainer is the player's own avatar", () => {
  const { pairs: [player], pokemon } = dataFrom(copies(
    [pair({ id: '18000000000', trainer: 'Player', actor: 'hero', stages: ['pm0901_00_bud'] })],
    { pictures: { pm0901_00_bud: plain([10, 250, 10]) } },
  ));

  expect(player).toMatchObject({ player: true, looks: [] });
  expect(coloursOf(pokemon, player.stages)).toEqual([[10, 250, 10]]);
});

test('the game has a pair for each colour of Alcremie, SyncPairsTracker lists one of them twice: both get every colour', () => {
  const pictures = {
    pm0869_18_cake: plain([250, 150, 200]), pm0869_12_cake: plain([80, 80, 250]), pm0869_17_cake: plain([250, 30, 30]),
  };
  const sources = copies(alcremies, { pictures });
  rewrite(sources.game, table('Trainer'), ({ entries }) => entries.reverse());
  const { pairs, pokemon } = dataFrom(sources);

  const colours = [[250, 150, 200], [80, 80, 250], [250, 30, 30]]; // by the game's number, as SyncPairsTracker's images
  expect(pairs.map(({ id, forms, stages }) => ({ id, forms, colours: coloursOf(pokemon, stages) }))).toEqual([
    { id: '18000020981|2', forms: true, colours }, // the last one that came out
    { id: '18000020981', forms: true, colours },
  ]);
});

test.for([
  ['role', { role: 'Tech' }], ['type', { type: 'Fairy' }], ['stars', { stars: 5 }],
] as const)("a Player's pair with the same Pokémon and another %s is a pair of its own, not one more colour", ([, other]) => {
  const later = pair({
    ...alcremies[0], id: '18000030000', number: '001|0869|3', forms: undefined, stages: ['pm0869_15_cake'], ...other,
  });
  const { pairs } = dataFrom(copies([...alcremies, later]));

  expect(pairs.map(({ forms, stages }) => [forms, stages.length])).toEqual([[true, 3], [true, 3], [undefined, 1]]);
});

test('a picture gives the same points whatever the filters that its rows were written with', () => {
  const busy = paint((x, y) => [(x * 37 + y * 91) % 256, (x * y * 7) % 256, (x * x + y * 3) % 256]);
  const pointsWith = (filters: number[]) => {
    const sources = copies([pair({ id: '10100000000', ex: false, actor: 'ch0101_00_ada' })]);
    sources.game.set(picturePath('Trainer', 'ch0101_00_ada'), png(busy, true, filters));
    return pointsOf(dataFrom(sources).trainers, 0);
  };

  for (const filter of [1, 2, 3, 4]) expect(pointsWith([0, filter])).toEqual(pointsWith([0]));
});

test('a picture without any transparent part may come without its opacity', () => {
  const sources = copies([pair({ id: '10100000000', ex: false, actor: 'ch0101_00_ada' })]);
  sources.game.set(picturePath('Trainer', 'ch0101_00_ada'), png(paint((x, y) => [2 * x, 2 * y, 77]), false));

  expect(pointsOf(dataFrom(sources).trainers, 0)).toEqual(TRAINER.map(([x, y]) => [x, y, 77]));
});
