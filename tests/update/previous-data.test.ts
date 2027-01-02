// What comes out also depends on the data of the run before: the pairs to check again, and those that are gone.
import { expect, test } from 'vitest';
import { copies, mistake, pair, plain, run } from './made-up.ts';

const ada = pair({ id: '10100000000', number: '001|0901', trainer: 'Ada', pokemon: 'Mossling', actor: 'ch0101_00_ada' });
const otto = pair({ id: '10200000000', number: '002|0902', trainer: 'Otto', pokemon: 'Cinderpup', exRole: 'Tech' });
const iris = pair({ id: '10300000000', number: '003|0903', trainer: 'Iris', pokemon: 'Puddlefin' });
const before = run(copies([ada, otto, iris]));

test('without any previous data, every pair is new', () => {
  expect(before.changed).toEqual(['10100000000', '10200000000', '10300000000']);
});

test('the same sources give the same files, byte for byte, and no pair has changed', () => {
  const { files, changed } = run(copies([ada, otto, iris]), before.files);
  expect(files).toEqual(before.files);
  expect(changed).toEqual([]);
});

test('the pairs that are new or that changed are named, so that they can be checked again', () => {
  const mona = pair({ id: '10400000000' }), nils = pair({ id: '10500000000' });
  const pictures = { ch0101_00_ada_expose: plain([9, 200, 90]) };
  const { changed } = run(copies([mona, ada, { ...otto, superawakening: true }, iris, nils], { pictures }), before.files);
  expect(changed).toEqual(['10400000000', '10100000000', '10200000000', '10500000000']);
});

test('when SyncPairsTracker corrects one of its numbers, the pair stays the same', () => {
  const { data, changed, problems } = run(copies([{ ...ada, number: '004|0901' }, otto, iris]), before.files);
  expect(data.pairs[0].id).toBe('10100000000');
  expect(data.tracker.pairs[0]).toMatchObject({ id: '10100000000', number: '004|0901' });
  expect(changed).toEqual([]);
  expect(problems).toEqual([]);
});

test('a pair that SyncPairsTracker no longer lists is a problem, and the others come out', () => {
  const { data, problems } = run(copies([ada, iris]), before.files);
  expect(problems).toEqual([{ key: 'gone:10200000000', text: 'Otto & Cinderpup: SyncPairsTracker no longer lists it.' }]);
  expect(data.pairs.map((p) => p.trainer)).toEqual(['Ada', 'Iris']);
});

test("a pair of which SyncPairsTracker corrects the game's number is not gone", () => {
  const sources = copies([ada, otto, iris]);
  mistake(sources, 1, { trainerId: '' });
  const { problems, changed } = run(copies([ada, otto, iris]), run(sources).files);
  expect(problems).toEqual([]);
  expect(changed).toEqual(['10200000000']);
});
