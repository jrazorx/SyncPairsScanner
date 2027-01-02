// A problem with one pair: the others come out, and this one stays in the list.
import { expect, test } from 'vitest';
import type { ReferenceData } from '../../src/engine/reference.ts';
import { copies, mistake, pair, picturePath, plain, png, pointsOf, rewrite, run, table } from './made-up.ts';

const ada = pair({
  id: '10100000000', number: '001|0901', trainer: 'Ada', outfit: 'Summer 2031', pokemon: 'Mossling', actor: 'ch0101_00_ada',
});
const otto = pair({ id: '10200000000', number: '002|0902', trainer: 'Otto', pokemon: 'Cinderpup' });

/** The pairs that the scanner only knows by their name. */
const unread = ({ pairs }: ReferenceData) => pairs.filter((p) => p.unread).map((p) => p.id);

test.for([
  ['is missing', undefined],
  ['is not a picture', new TextEncoder().encode('404: Not Found')],
  ['was cut on its way', png(plain([200, 30, 60])).subarray(0, 90)],
] as const)('a picture %s', ([, file]) => {
  const sources = copies([ada, otto]), path = picturePath('Trainer', 'ch0101_00_ada_expose');
  if (file) sources.game.set(path, file);
  else sources.game.delete(path);
  const { data, problems } = run(sources);

  expect(problems).toEqual([
    { key: 'picture:10100000000', text: 'Ada (Summer 2031) & Mossling: Pokebip has no right picture of ch0101_00_ada_expose.' },
  ]);
  expect(data.pairs.map((p) => p.trainer)).toEqual(['Ada', 'Otto']);
  expect(unread(data)).toEqual(['10100000000']);
  // What is there is kept, so that a pair that looks like this one is not taken for sure.
  expect(data.pairs[0].looks.map((look) => pointsOf(data.trainers, look).length)).toEqual([36]);
});

test.for([
  ['the list does not say it', '', '?001|0901', 'SyncPairsTracker does not say its number in the game.'],
  ['it is that of another pair', '10200000000', '?001|0901', 'in the game, 10200000000 is another pair.'],
  ['the game does not have it yet', '10900000000', '10900000000', "the game's tables have no pair 10900000000, or only a part of it."],
])('its number in the game is odd: %s', ([, trainerId, id, text]) => {
  const sources = copies([{ ...ada, type: 'Grass', stars: 4 }, otto]);
  mistake(sources, 0, { trainerId });
  const { data, problems } = run(sources);

  expect(problems).toEqual([{ key: `number:${id}`, text: `Ada (Summer 2031) & Mossling: ${text}` }]);
  // Nothing of another pair is taken for its own: only what SyncPairsTracker says is known.
  expect(data.pairs).toMatchObject([
    { id, trainer: 'Ada', role: 'Support', type: 'Grass', stars: 4, ex: true, looks: [], stages: [], unread: true },
    { id: '10200000000', trainer: 'Otto', type: 'Normal', stars: 5 },
  ]);
  expect(unread(data)).toEqual([id]);
  expect(data.tracker.pairs[0]).toMatchObject({ id, number: '001|0901' });
});

test.for([
  ['trainer', { actor: ada.actor }], ['Pokémon', { number: '002|0901', stages: ada.stages }],
] as const)('its number in the game is that of another pair with the same %s', ([, same]) => {
  const other = { ...otto, ...same }, sources = copies([ada, other]);
  mistake(sources, 0, { trainerId: other.id });

  expect(run(sources).problems).toEqual([
    { key: 'number:?001|0901', text: 'Ada (Summer 2031) & Mossling: in the game, 10200000000 is another pair.' },
  ]);
});

test("a Player's pair that the game does not have yet says all the same that it is one", () => {
  const sources = copies([pair({ id: '18000000000', number: '001|0901', trainer: 'Player', actor: 'hero' }), otto]);
  mistake(sources, 0, { trainerId: '18900000000' });

  expect(run(sources).data.pairs[0]).toMatchObject({ id: '18900000000', player: true, looks: [], unread: true });
});

test.for([
  ['what its trainer is called', 'TrainerBase', 0],
  ['its outfit', 'ActorDress', 0],
  ['the day its EX opens', 'Schedule', 2],
  ['its Pokémon', 'Monster', 0],
  ['what its Pokémon is called', 'MonsterBase', 0],
] as const)("the game's tables lack a part of it: %s", ([, name, row]) => {
  const sources = copies([{ ...ada, exFrom: 1_940_000_000, exOutfit: 'ch0101_05_ada' }, otto]);
  rewrite(sources.game, table(name), ({ entries }) => entries.splice(row, 1));
  const { data, problems } = run(sources);

  expect(problems).toEqual([{
    key: 'number:10100000000',
    text: "Ada (Summer 2031) & Mossling: the game's tables have no pair 10100000000, or only a part of it.",
  }]);
  expect(unread(data)).toEqual(['10100000000']);
});

test.for([
  // It happened in October 2025, for a month: a number of four digits that starts with 0.
  ['is not written as the others', '0001|0901', ['10100000000'], 'SyncPairsTracker gives it an odd number, 0001|0901.'],
  ['is also that of another pair', '002|0902', ['10100000000', '10200000000'],
    'SyncPairsTracker gives the number 002|0902 to another pair too.'],
] as const)("its number on SyncPairsTracker %s", ([, number, ids, text]) => {
  const { data, problems } = run(copies([{ ...ada, number }, otto]));

  expect(problems.map((p) => p.key)).toEqual(ids.map((id) => `tracker-number:${id}`));
  expect(problems[0].text).toBe(`Ada (Summer 2031) & Mossling: ${text}`);
  expect(unread(data)).toEqual(ids);
  expect(data.tracker.pairs.map((p) => p.number)).toEqual([number, '002|0902']);
});

test('when the sources disagree, the game wins, save for EX that only SyncPairsTracker can tell', () => {
  const sources = copies([
    { ...ada, role: 'Tech', exRole: 'Multi', type: 'Grass', stars: 4, superawakening: true },
    { ...otto, role: 'Support', ex: false },
  ]);
  mistake(sources, 0, {
    syncPairRole: 'Sprint', syncPairRoleEX: '', pokemonType: 'Bug', syncPairRarity: '5', syncPairSuperawakening: false,
    syncPairEXPose: false,
  });
  mistake(sources, 1, { syncPairRoleEX: 'Field' });
  const { data, problems } = run(sources);

  expect(problems).toEqual([
    {
      key: 'disagreement:10100000000',
      text: 'Ada (Summer 2031) & Mossling: the sources disagree. The game says role Tech, EX Role Multi, type Grass, 4 stars, '
        + 'a superawakening, and SyncPairsTracker says role Sprint, no EX Role, type Bug, 5 stars, no superawakening.',
    },
    {
      key: 'disagreement:10200000000',
      text: 'Otto & Cinderpup: the sources disagree. The game says no EX Role, and SyncPairsTracker says EX Role Field.',
    },
  ]);
  const [{ ex, role, exRole, type, stars, superawakening }, second] = data.pairs;
  expect({ ex, role, exRole, type, stars, superawakening }).toEqual({
    ex: undefined, role: 'Tech', exRole: 'Multi', type: 'Grass', stars: 4, superawakening: true,
  });
  expect(second.exRole).toBeUndefined();
  // Both are read as the others: the game's word is enough.
  expect(unread(data)).toEqual([]);
  // The site refuses a superawakening level that it does not list, so what it says is kept for the tracker save.
  expect(data.tracker.pairs[0].superawakening).toBeUndefined();
});

test('an outfit that only one source knows is a disagreement, when SyncPairsTracker says that the pair can reach EX', () => {
  const without = pair({ id: '10300000000', ex: false, exOutfit: 'ch0103_05_trainer' });
  const sources = copies([{ ...ada, exOutfit: 'ch0101_05_ada' }, otto, without]);
  mistake(sources, 0, { syncPairEXColor: false });
  mistake(sources, 1, { syncPairEXColor: true });
  const { data, problems } = run(sources);

  expect(problems).toEqual([
    {
      key: 'disagreement:10100000000',
      text: 'Ada (Summer 2031) & Mossling: the sources disagree. '
        + 'The game says an outfit for EX, and SyncPairsTracker says no outfit for EX.',
    },
    {
      key: 'disagreement:10200000000',
      text: 'Otto & Cinderpup: the sources disagree. '
        + 'The game says no outfit for EX, and SyncPairsTracker says an outfit for EX.',
    },
  ]);
  expect(data.pairs.map((p) => p.looks.length)).toEqual([3, 2, 1]);
});
