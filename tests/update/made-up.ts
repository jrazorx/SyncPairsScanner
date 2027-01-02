// Small copies of the two sources, written the way the real ones are. Every pair and every picture in them is made up.
import { crc32, deflateSync } from 'node:zlib';
import { expect } from 'vitest';
import {
  openReferenceData, type MadeFiles, type MadeOnce, type Mark, type Points, type ReferenceData, type Role, type Type,
} from '../../src/engine/reference.ts';
import { makeData, type Sources } from '../../update/make-data.ts';

/** What the two sources know about a pair. They agree, until a test changes one of them. */
export interface MadeUpPair {
  /** The game's own number. */
  id: string;
  /** SyncPairsTracker's own number. */
  number: string;
  trainer: string;
  outfit: string;
  pokemon: string;
  role: Role;
  exRole?: Role;
  type: Type;
  stars: number;
  ex: boolean;
  /** When the game opens its EX, in seconds. Without a date, it is open from the start. */
  exFrom?: number;
  superawakening: boolean;
  /** Whether its Pokémon can sit in a five-sided frame. */
  fiveSided?: boolean;
  /** What the game calls its trainer, `hero` being the player's avatar, and the outfit that it only wears at EX, if any. */
  actor: string;
  exOutfit?: string;
  /** The name that its pictures have in the game, when it is another one. */
  drawnAs?: string;
  /** What the game calls its Pokémon, at each stage of its evolution. */
  stages: string[];
  /** The Pokémon of a Player's pair in each of its colours, which are as many pairs in the game. Only the last one is listed. */
  forms?: string[];
  /** When it came out, in seconds. */
  released: number;
}

export type Files = Map<string, Uint8Array>;
export interface Copies extends Sources {
  tracker: Files;
  game: Files;
}

/** A pair of which a test only says what matters to it. */
export const pair = (about: Partial<MadeUpPair> & { id: string }, own = about.id.slice(2, 5)): MadeUpPair => ({
  number: `${own}|0${own}`,
  trainer: `Trainer ${own}`,
  outfit: '',
  pokemon: `Pokémon ${own}`,
  role: 'Support',
  type: 'Normal',
  stars: 5,
  ex: true,
  superawakening: false,
  actor: `ch0${own}_00_trainer`,
  stages: [`pm0${own}_00_pokemon`],
  released: 1_900_000_000,
  ...about,
});

/** The two Player & Alcremie, which have one number in the game, in the order of the list. */
export const alcremies = [['001|0869|2', 1_739_000_000], ['001|0869', 1_707_000_000]].map(([number, released]) => pair({
  id: '18000020981', number: String(number), trainer: 'Player', pokemon: 'Alcremie', stars: 4, ex: false, actor: 'hero',
  forms: ['pm0869_18_cake', 'pm0869_12_cake', 'pm0869_17_cake'], released: Number(released),
}));

const text = (json: unknown) => new TextEncoder().encode(JSON.stringify(json));

export const picturePath = (kind: 'Trainer' | 'Monster', name: string) => `masters/data/actor/${kind}/${name}/${name}_128.png`;

interface About {
  version?: string;
  /** What a picture shows, by its name in the game. The others are plain. */
  pictures?: Record<string, Picture>;
  /** Pairs of the game that SyncPairsTracker does not list. */
  unlisted?: MadeUpPair[];
}

/** Both sources, as they are in their repositories. */
export function copies(pairs: MadeUpPair[], { version = 'v3.1.0', pictures = {}, unlisted = [] }: About = {}): Copies {
  const tracker: Files = new Map([[LIST, text({ VERSION: version, SYNCPAIRS: pairs.map(listed) })]]);
  const game: Files = new Map(), all = inGame([...pairs, ...unlisted]);
  for (const [name, entries] of Object.entries(tables([...all, stranger]))) game.set(table(name), text({ entries }));
  const add = (kind: 'Trainer' | 'Monster', name: string) =>
    game.set(picturePath(kind, name), png(pictures[name] ?? plain(colourOf(name))));
  for (const { ex, actor, drawnAs = actor, exOutfit, stages } of all) {
    if (actor !== 'hero') add('Trainer', drawnAs);
    if (actor !== 'hero' && ex) add('Trainer', `${drawnAs}_expose`);
    if (ex && exOutfit) add('Trainer', `${exOutfit}_expose`);
    for (const stage of stages) add('Monster', stage);
  }
  return { tracker, game };
}

/** The pairs as the game has them: one for each colour, and none twice. */
function inGame(pairs: MadeUpPair[]): MadeUpPair[] {
  const coloured = pairs.flatMap((p) => (p.forms ?? []).map((stage, i, { length }) => ({
    ...p, id: String(Number(p.id) - 10 * (length - 1 - i)), stages: [stage],
  })));
  return [...new Map([...pairs.filter((p) => !p.forms), ...coloured].map((p) => [p.id, p])).values()];
}

/** The game's tables are never empty: they also hold hundreds of pairs that nobody can have, without any picture. */
const stranger = pair({
  id: '19900000000', trainer: 'Guard', exRole: 'Multi', exFrom: 1_940_000_000, superawakening: true, fiveSided: true,
  exOutfit: 'ch0990_05_guard', drawnAs: 'ch0991_00_guards', stages: ['pm0989_00_egg', 'pm0990_00_bird'],
});

export const LIST = 'js/syncpairs.json';
export const table = (name: string) => `masters/data/proto/${name}.json`;

/** Changes a file of a copy. */
export function rewrite(files: Files, path: string, change: (json: any) => void): void {
  const json = JSON.parse(new TextDecoder().decode(files.get(path)));
  change(json);
  files.set(path, text(json));
}

/** Changes an entry of SyncPairsTracker's list, as a mistake there would. */
export const mistake = (sources: Copies, entry: number, change: Record<string, unknown>) =>
  rewrite(sources.tracker, LIST, (list) => Object.assign(list.SYNCPAIRS[entry], change));

/** One entry of SyncPairsTracker's list. */
function listed(p: MadeUpPair) {
  const [dexNumber, ...pokemonNumber] = p.number.split('|');
  return {
    trainerId: p.id, dexNumber, trainerName: p.trainer, trainerAlt: p.outfit, trainerActorId: p.actor === 'hero' ? '' : p.actor,
    pokemonNumber: pokemonNumber.join('|'), pokemonName: p.pokemon, pokemonType: p.type,
    syncPairRole: p.role, syncPairRoleEX: p.exRole ?? '', syncPairEXPose: p.ex, syncPairEXColor: p.ex && !!p.exOutfit,
    syncPairSuperawakening: p.superawakening, syncPairRarity: String(p.stars), releaseDate: p.released,
    images: [3, 4, 5, ...(p.ex ? ['EX'] : [])].filter((stars) => stars === 'EX' || Number(stars) >= p.stars)
      .map((stars) => `icons/${p.trainer}_${pokemonNumber.join('-')}_${stars}.png`),
  };
}

/** The game writes its roles and its types as numbers. */
const ROLES: Record<Role, number> = {
  'Strike (Physical)': 0, 'Strike (Special)': 1, Support: 2, Tech: 3, Sprint: 4, Field: 5, Multi: 6,
};
const TYPES: Record<Type, number> = {
  Normal: 1, Fire: 2, Water: 3, Electric: 4, Grass: 5, Ice: 6, Fighting: 7, Poison: 8, Ground: 9, Flying: 10, Psychic: 11,
  Bug: 12, Rock: 13, Ghost: 14, Dragon: 15, Dark: 16, Steel: 17, Fairy: 18,
};

function tables(pairs: MadeUpPair[]): Record<string, object[]> {
  /** The game's number of a pair's Pokémon at a stage, and of what it looks like. */
  const monster = (p: MadeUpPair, stage: number) => `2${p.id.slice(1, -1)}${stage}`;
  const look = (p: MadeUpPair, stage: number) => Number(monster(p, stage)) - 1e10;
  const stages = pairs.flatMap((p) => p.stages.map((actorId, stage) => ({ p, actorId, stage })));
  const dressed = pairs.filter((p) => p.exOutfit);
  const exSchedule = (p: MadeUpPair) => (!p.ex ? 'NEVER' : p.exFrom ? `ex_${p.id}` : 'FOREVER');
  return {
    Trainer: pairs.map((p) => ({
      trainerId: p.id, trainerBaseId: Number(p.id) - 1e10, monsterId: monster(p, 0), exScheduleId: exSchedule(p),
      rarity: p.stars, role: ROLES[p.role], type: TYPES[p.type],
    })),
    TrainerBase: pairs.map((p) => ({ id: String(Number(p.id) - 1e10), actorId: p.actor })),
    TrainerDress: dressed.map((p) => ({ trainerId: p.id, actorDressId: p.id.slice(0, 5) })),
    ActorDress: dressed.map((p) => ({ id: p.id.slice(0, 5), actorBase: p.actor, actorDress: p.exOutfit })),
    ReplaceActorKeyword: pairs.filter((p) => p.drawnAs).map((p) => ({ replacedActorId: p.actor, replacingActorId: p.drawnAs })),
    Monster: stages.map(({ p, stage }) => ({ monsterId: monster(p, stage), monsterBaseId: look(p, stage) })),
    MonsterBase: stages.map(({ p, stage, actorId }) => ({
      // The list gives the number of the last stage.
      monsterBaseId: look(p, stage), actorId, dexNumber: Number(p.number.split('|')[1]) - (p.stages.length - 1 - stage),
    })),
    MonsterVariation: pairs.map((p) => ({ monsterId: monster(p, 0), form: p.fiveSided ? 7 : 1 })),
    MonsterEvolution: stages.filter(({ stage }) => stage > 0).map(({ p, stage }) => ({
      trainerId: p.id, monsterIdCurrent: monster(p, stage - 1), monsterIdNext: monster(p, stage),
    })),
    TrainerExRole: pairs.filter((p) => p.exRole).map((p) => ({ trainerId: p.id, role: ROLES[p.exRole!], scheduleId: 'FOREVER' })),
    TrainerSpecialAwaking: pairs.filter((p) => p.superawakening).map((p) => ({ trainerId: p.id, scheduleId: 'FOREVER' })),
    Schedule: [
      { scheduleId: 'FOREVER', startDate: '0', endDate: '32503680000' },
      { scheduleId: 'NEVER', startDate: '0', endDate: '0' },
      ...pairs.filter((p) => p.ex && p.exFrom).map((p) => ({
        scheduleId: exSchedule(p), startDate: String(p.exFrom), endDate: '32503680000',
      })),
    ],
  };
}

export interface Picture {
  width: number;
  height: number;
  /** Red, green, blue and opacity of each pixel. */
  data: Uint8ClampedArray;
}

type Colour = [red: number, green: number, blue: number];

/** A picture of 128 pixels each way, as those of the game. */
export function paint(pixel: (x: number, y: number) => [...Colour, opacity?: number]): Picture {
  const data = new Uint8ClampedArray(128 * 128 * 4);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const [red, green, blue, opacity = 255] = pixel(x, y);
      data.set([red, green, blue, opacity], (y * 128 + x) * 4);
    }
  }
  return { width: 128, height: 128, data };
}
export const plain = (colour: Colour): Picture => paint(() => colour);

/** Always the same colour for the same name, and far enough from the others. */
export function colourOf(name: string): Colour {
  const code = crc32(name);
  return [(code & 15) * 17, ((code >> 4) & 15) * 17, ((code >> 8) & 15) * 17];
}

/** Writes a PNG. Like those of the game, it goes through the five filters that the format has for its rows, from 0 to 4. */
export function png({ width, height, data: pixels }: Picture, withOpacity = true, filters = [0, 1, 2, 3, 4]): Uint8Array {
  const size = withOpacity ? 4 : 3, stride = width * size, rows = Buffer.alloc((stride + 1) * height);
  const data = withOpacity ? pixels : pixels.filter((_, i) => i % 4 < 3);
  for (let y = 0; y < height; y++) {
    const filter = filters[y % filters.length];
    rows[y * (stride + 1)] = filter;
    for (let x = 0; x < stride; x++) {
      const near = (across: number, down: number) => (x < across || y < down ? 0 : data[(y - down) * stride + x - across]);
      const left = near(size, 0), up = near(0, 1), corner = near(size, 1);
      const off = (value: number) => Math.abs(left + up - corner - value);
      const closest = [left, up, corner].reduce((a, b) => (off(b) < off(a) ? b : a));
      rows[y * (stride + 1) + 1 + x] = near(0, 0) - [0, left, up, (left + up) >> 1, closest][filter];
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, withOpacity ? 6 : 2], 8);
  const chunk = (name: string, body: Uint8Array) => {
    const out = Buffer.alloc(body.length + 12);
    out.writeUInt32BE(body.length, 0);
    out.write(name, 4, 'latin1');
    out.set(body, 8);
    out.writeUInt32BE(crc32(out.subarray(4, -4)), body.length + 8);
    return out;
  };
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), end = Buffer.alloc(0);
  return Buffer.concat([signature, chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', end)]);
}

/** The reference points of a picture, in order, `null` being a transparent one. */
export const pointsOf = ({ size, colours, opaque }: Points, picture: number) =>
  Array.from({ length: size }, (_, i) => {
    const at = picture * size + i;
    return opaque[at] ? [...colours.subarray(at * 3, at * 3 + 3)] : null;
  });

const mark = <Value>(value: Value, cells: number[], colours: number[]): Mark<Value> => ({ value, cells, colours });
const ringColours = Object.fromEntries(Object.keys(TYPES).map((type) => [type, type === 'Fairy' ? [204, 114, 146] : [1, 2, 3]]));
/** Sixteen by twelve cells for the icon of a role, and a few cells for the other marks. */
export const madeOnce: MadeOnce = {
  outline: [0, 50, 97.65],
  marks: {
    roles: (Object.keys(ROLES) as Role[]).map((role) => mark(role, [17, 191], [10, 20, 30, 40, 50, 60])),
    types: ringColours as MadeOnce['marks']['types'],
    digits: [],
    header: [],
    stars: {
      y: 24, at: [12, 27], width: 2, height: 2, cols: 1, rows: 1,
      marks: [mark('lit', [0], [250, 200, 40]), mark('unlit', [0], [90, 90, 90])],
    },
    exStar: { x: 47, y: 23, width: 2, height: 2, cols: 1, rows: 1, marks: [] },
    shapes: {
      x: -2, y: 93, width: 1, height: 1, cols: 1, rows: 1, marks: [], border: { cells: [0], hexagon: 221, swirl: 116 },
    },
  },
};

/** Runs the job, and opens its files as the page does. `previous` holds the files of the run before. */
export function run(sources: Sources, previous?: MadeFiles) {
  const made = makeData(sources, previous);
  if ('problem' in made) throw new Error(made.problem.text);
  const { points, ...json } = made.files;
  return { ...made, data: openReferenceData({ ...madeOnce, points, ...(JSON.parse(JSON.stringify(json)) as typeof json) }) };
}

/** The same, when nothing is wrong. */
export function dataFrom(sources: Sources): ReferenceData {
  const { data, problems } = run(sources);
  expect(problems).toEqual([]);
  return data;
}
