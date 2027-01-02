// A source that the job does not understand any more: nothing comes out, and the owner gets one problem.
import { expect, test } from 'vitest';
import { makeData } from '../../update/make-data.ts';
import { copies, LIST, mistake, pair, rewrite, table, type Copies } from './made-up.ts';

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
