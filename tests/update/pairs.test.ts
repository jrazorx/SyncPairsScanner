// What the data says about a pair, and which source says it.
import { expect, test } from 'vitest';
import { copies, dataFrom, pair } from './made-up.ts';

/** What is known of each pair, its pictures aside. */
const facts = (...sources: Parameters<typeof copies>) => dataFrom(copies(...sources)).pairs.map(({ looks, stages, ...known }) => known);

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
