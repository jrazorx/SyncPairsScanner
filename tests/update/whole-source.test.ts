// A source that the job does not understand any more: nothing comes out, and the owner gets one problem.
import { expect, test } from 'vitest';
import { makeData } from '../../update/make-data.ts';
import { copies, LIST, mistake, pair, rewrite, run, table, type Copies, type MadeUpPair } from './made-up.ts';

const sources = () => copies([pair({ id: '10100000000', exRole: 'Tech' }), pair({ id: '10200000000' })]);
const notJson = new TextEncoder().encode('<!DOCTYPE html>');

type Case = [what: string, change: (sources: Copies) => void, text: string];
const expectProblem = (source: string) => ([, change, text]: Case) => {
  const changed = sources();
  change(changed);
  expect(makeData(changed)).toEqual({ problem: { key: `source:${source}`, text: `${source}: ${text}` } });
};

test.for<Case>([
  ['it moved', ({ tracker }) => tracker.delete(LIST), 'js/syncpairs.json is missing.'],
  ['it is no longer JSON', ({ tracker }) => tracker.set(LIST, notJson), 'js/syncpairs.json is not JSON.'],
  ['its list has another name', ({ tracker }) => rewrite(tracker, LIST, (list) => { list.PAIRS = list.SYNCPAIRS; delete list.SYNCPAIRS; }),
    'js/syncpairs.json has no list SYNCPAIRS.'],
  ['its list is empty', ({ tracker }) => rewrite(tracker, LIST, (list) => { list.SYNCPAIRS = []; }), 'js/syncpairs.json has no list SYNCPAIRS.'],
  ['a field is gone', (copy) => mistake(copy, 1, { syncPairEXPose: undefined }), 'in js/syncpairs.json, row 2 has no right syncPairEXPose.'],
  ['a field holds something else', (copy) => mistake(copy, 0, { syncPairEXPose: 'yes' }), 'in js/syncpairs.json, row 1 has no right syncPairEXPose.'],
  ['a pair has no name', (copy) => mistake(copy, 0, { pokemonName: '' }), 'in js/syncpairs.json, row 1 has no right pokemonName.'],
  // What the job prints on GitHub could give it orders there, one on each line.
  ['a name has several lines', (copy) => mistake(copy, 0, { trainerName: 'Ada\n::error::' }), 'in js/syncpairs.json, row 1 has no right trainerName.'],
  ['its images moved', (copy) => mistake(copy, 1, { images: ['icons/Ada_5.png', 'img/Ada_EX.webp'] }), 'in js/syncpairs.json, row 2 has no right images.'],
  ['its version is not one', ({ tracker }) => rewrite(tracker, LIST, (list) => { list.VERSION = 'soon'; }), 'js/syncpairs.json has no right VERSION.'],
  ['a role is new', (copy) => mistake(copy, 1, { syncPairRole: 'Guard' }), 'the scanner does not know the role Guard.'],
  ['an EX Role is new', (copy) => mistake(copy, 1, { syncPairRoleEX: 'Guard' }), 'the scanner does not know the role Guard.'],
  ['a type is new', (copy) => mistake(copy, 1, { pokemonType: 'Sound' }), 'the scanner does not know the type Sound.'],
  ['a number of stars is new', (copy) => mistake(copy, 1, { syncPairRarity: '6' }), 'the scanner does not know a pair that starts with 6 stars.'],
])('SyncPairsTracker: %s', expectProblem('SyncPairsTracker'));

/** Changes the row of the second pair in a table. */
const row = (name: string, change: Record<string, unknown>) => ({ game }: Copies) =>
  rewrite(game, table(name), ({ entries }) => Object.assign(entries[1], change));

test.for<Case>([
  ['a table moved', ({ game }) => game.delete(table('Trainer')), 'masters/data/proto/Trainer.json is missing.'],
  ['a table is no longer JSON', ({ game }) => game.set(table('Schedule'), notJson), 'masters/data/proto/Schedule.json is not JSON.'],
  ['a table has no rows any more', ({ game }) => rewrite(game, table('TrainerExRole'), (json) => { json.entries = []; }),
    'masters/data/proto/TrainerExRole.json has no list entries.'],
  ['a field is gone', row('Trainer', { role: undefined }), 'in masters/data/proto/Trainer.json, row 2 has no right role.'],
  ['a field holds something else', row('Monster', { monsterBaseId: [3] }), 'in masters/data/proto/Monster.json, row 2 has no right monsterBaseId.'],
  ['a picture would be outside of its folder', row('MonsterBase', { actorId: '../../README' }),
    'in masters/data/proto/MonsterBase.json, row 2 has no right actorId.'],
  ['a role is new', row('Trainer', { role: 7 }), 'the scanner does not know the role 7.'],
  ['a type is new', row('Trainer', { type: 19 }), 'the scanner does not know the type 19.'],
  ['a number of stars is new', row('Trainer', { rarity: 6 }), 'the scanner does not know a pair that starts with 6 stars.'],
  ['an EX Role is new', ({ game }) => rewrite(game, table('TrainerExRole'), ({ entries }) => { entries[0].role = 7; }),
    'the scanner does not know the role 7.'],
])("the game's tables: %s", expectProblem('Pokebip'));

/** Seven pairs that the run before knew. */
const seven = Array.from({ length: 7 }, (_, i) => pair({
  id: `10${i + 1}00000000`, exRole: 'Tech', superawakening: true, fiveSided: true, exOutfit: `ch0${i + 1}00_05_trainer`,
  stages: [`pm0${i + 1}00_00_small`, `pm0${i + 1}01_00_large`],
}));
const known = run(copies(seven)).files;

test('many pairs are gone: a source is wrong. A few of them are as many problems', () => {
  expect(makeData(copies(seven.slice(6)), known)).toEqual({
    problem: {
      key: 'source:SyncPairsTracker',
      text: 'SyncPairsTracker: 6 pairs are gone from its list. The first one is Trainer 100 & Pokémon 100.',
    },
  });
  expect(run(copies(seven.slice(5)), known).problems).toHaveLength(5);
});

test.for<[source: string, loss: string, change: Partial<MadeUpPair>]>([
  ['SyncPairsTracker', 'can no longer reach EX', { ex: false }],
  ['Pokebip', 'have lost their EX Role', { exRole: undefined }],
  ['Pokebip', 'have lost their superawakening', { superawakening: false }],
  ['Pokebip', 'have lost their five-sided frame', { fiveSided: false }],
  ['Pokebip', 'have lost a picture', { exOutfit: undefined }],
  ['Pokebip', 'have lost a picture', { stages: ['pm0900_00_small'] }],
])('many pairs lose together what a pair never loses, so %s is wrong: they %s, %o', ([source, loss, change]) => {
  const changed = seven.map((p, i) => (i ? { ...p, ...change } : p));
  const text = `${source}: 6 pairs ${loss}. The first one is Trainer 200 & Pokémon 200.`;
  expect(makeData(copies(changed), known)).toEqual({ problem: { key: `source:${source}`, text } });
  // Five pairs can have been corrected.
  expect(makeData(copies([seven[1], ...changed.slice(2), seven[0]]), known)).toHaveProperty('files');
});

/** Every picture of an EX pose is gone. */
const withoutPoses = (sources: Copies) => {
  for (const path of sources.game.keys()) if (path.endsWith('_expose_128.png')) sources.game.delete(path);
};
const eachEntry = (change: Record<string, unknown>) => ({ tracker }: Copies) =>
  rewrite(tracker, LIST, (list) => list.SYNCPAIRS.forEach((entry: object) => Object.assign(entry, change)));

test.for<[what: string, change: (sources: Copies) => void, why: string]>([
  ['their pictures moved', withoutPoses, 'Pokebip has no right picture of ch0100_00_trainer_expose, ch0100_05_trainer_expose.'],
  ["the game's tables lost their rows", ({ game }) => rewrite(game, table('Trainer'), ({ entries }) => entries.splice(0, 7)),
    "the game's tables have no pair 10100000000, or only a part of it."],
  ["the list lost the game's numbers", eachEntry({ trainerId: '' }), 'SyncPairsTracker does not say its number in the game.'],
  ["the list's own numbers are written in another way", eachEntry({ dexNumber: '1' }), 'SyncPairsTracker gives it an odd number, 1|0100.'],
])('many pairs can no longer be read: %s', ([, change, why]) => {
  const sources = copies(seven);
  change(sources);
  const text = `SyncPairsTracker or Pokebip: 7 pairs can no longer be read. The first one is Trainer 100 & Pokémon 100: ${why}`;
  expect(makeData(sources, known)).toEqual({ problem: { key: 'source:SyncPairsTracker or Pokebip', text } });
});

test('many new pairs may come before their pictures: each one is a problem, and the others come out', () => {
  const sources = copies([...Array.from({ length: 7 }, (_, i) => pair({ id: `11${i + 1}00000000` }, `11${i + 1}`)), ...seven]);
  for (const path of sources.game.keys()) if (/ch011\d/.test(path)) sources.game.delete(path);
  const { data, problems } = run(sources, known);
  expect(problems).toHaveLength(7);
  expect(data.pairs.filter((p) => !p.unread)).toHaveLength(7);
});

test('the list no longer says which pairs have a superawakening, and a tracker save needs it', () => {
  const sources = copies(seven);
  eachEntry({ syncPairSuperawakening: false })(sources);
  expect(makeData(sources, known)).toEqual({
    problem: {
      key: 'source:SyncPairsTracker',
      text: 'SyncPairsTracker: 7 pairs have lost their superawakening in its list. The first one is Trainer 100 & Pokémon 100: '
        + 'the sources disagree. The game says a superawakening, and SyncPairsTracker says no superawakening.',
    },
  });
});

test.for<[what: string, change: Record<string, unknown>]>([
  ['role', { syncPairRole: 'Field' }], ['type', { pokemonType: 'Fairy' }], ['stars', { syncPairRarity: '3' }],
])('the sources disagree on the %s of many pairs: one of them does not mean what it did', ([, change]) => {
  const disagreeing = (count: number) => {
    const sources = copies(seven);
    for (let entry = 0; entry < count; entry++) mistake(sources, entry, change);
    return makeData(sources);
  };
  expect(disagreeing(6)).toMatchObject({ problem: { key: 'source:SyncPairsTracker or Pokebip' } });
  expect(disagreeing(5)).toMatchObject({ problems: { length: 5 } });
});

test('the game gives many pairs an EX Role or a superawakening before SyncPairsTracker knows it: as many problems', () => {
  const sources = copies(seven);
  eachEntry({ syncPairRoleEX: '', syncPairSuperawakening: false })(sources);
  const { data, problems } = run(sources);
  expect(problems).toHaveLength(7);
  expect(data.pairs.filter((p) => p.exRole && p.superawakening)).toHaveLength(7);
});
