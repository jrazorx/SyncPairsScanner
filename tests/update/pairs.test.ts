// What the data says about a pair, and which source says it.
import { expect, test } from 'vitest';
import { copies, dataFrom, mistake, pair } from './made-up.ts';

/** What is known of each pair, its pictures aside. */
const facts = (...sources: Parameters<typeof copies>) =>
  dataFrom(copies(...sources)).pairs.map(({ looks, stages, ...known }) => known);

test('SyncPairsTracker says that a pair exists, its names and its EX; the game says what its tile can show', () => {
  expect(facts([
    pair({
      id: '10100000000', trainer: 'Ada', outfit: 'Summer 2031', pokemon: 'Mossling', role: 'Tech', exRole: 'Strike (Special)',
      type: 'Grass', stars: 4, ex: true, exFrom: 1_940_000_000, superawakening: true,
    }),
    pair({ id: '10200000000', trainer: 'Otto', pokemon: 'Cinderpup', role: 'Multi', type: 'Fire', stars: 3, ex: false }),
  ])).toEqual([
    {
      id: '10100000000', trainer: 'Ada', outfit: 'Summer 2031', pokemon: 'Mossling', role: 'Tech', exRole: 'Strike (Special)',
      type: 'Grass', stars: 4, ex: true, exFrom: 1_940_000_000, superawakening: true,
    },
    { id: '10200000000', trainer: 'Otto', pokemon: 'Cinderpup', role: 'Multi', type: 'Fire', stars: 3 },
  ]);
});

// The game's tables have a day for four pairs that could not reach EX in January 2027.
test('a pair that cannot reach EX has no day for it, even when the game has one', () => {
  const sources = copies([pair({ id: '10100000000', exFrom: 1_940_000_000 })]);
  mistake(sources, 0, { syncPairEXPose: false });
  const [{ ex, exFrom }] = dataFrom(sources).pairs;

  expect({ ex, exFrom }).toEqual({ ex: undefined, exFrom: undefined });
});

test('the data says which version of the game it goes up to', () => {
  expect(dataFrom(copies([pair({ id: '10100000000' })], { version: 'v3.14.1' })).gameVersion).toBe('3.14.1');
});

test('what only serves SyncPairsTracker is kept apart, in the order of its list', () => {
  const data = dataFrom(copies([
    pair({ id: '10200000000', number: '002|0902|2', trainer: 'Otto', stars: 4, ex: true, superawakening: true }),
    pair({ id: '10100000000', number: '001|0901', trainer: 'Ada', stars: 5, ex: false }),
  ]));

  expect(data.tracker.pairs).toEqual([
    { id: '10200000000', number: '002|0902|2', images: ['Otto_0902-2_4', 'Otto_0902-2_5', 'Otto_0902-2_EX'], superawakening: true },
    { id: '10100000000', number: '001|0901', images: ['Ada_0901_5'] },
  ]);
});

test('a pair of the game that SyncPairsTracker does not list is left out, and nothing is wrong', () => {
  const unlisted = [pair({ id: '10300000000', trainer: 'Pia' })];
  expect(facts([pair({ id: '10100000000', trainer: 'Ada' })], { unlisted }).map((p) => p.trainer)).toEqual(['Ada']);
});

// Until November 2026, SyncPairsTracker gave eight characters the name of their class, and one Player's pair that of its avatar.
test('SyncPairsTracker may call a trainer as the game does, or by the name that its pictures have', () => {
  const sources = copies([
    pair({ id: '10300000000', actor: 'ch0103_00_pia', drawnAs: 'ch0604_00_gardener' }),
    pair({ id: '18000000000', actor: 'hero' }),
  ]);
  mistake(sources, 0, { trainerActorId: 'ch0604_00_gardener' });
  mistake(sources, 1, { trainerActorId: 'hero' });

  expect(dataFrom(sources).pairs.map((p) => p.unread)).toEqual([undefined, undefined]);
});

test('two pairs with the same names say when they came out, so that a player can tell them apart', () => {
  const ada = { trainer: 'Ada', outfit: 'Academy', pokemon: 'Mossling' };
  expect(facts([
    pair({ id: '10100000000', ...ada, released: 1_743_000_000 }),
    pair({ id: '10200000000', ...ada, outfit: 'Summer 2031', released: 1_750_000_000 }),
    pair({ id: '10300000000', ...ada, released: 1_758_000_000 }),
  ]).map((p) => p.released)).toEqual([1_743_000_000, undefined, 1_758_000_000]);
});
