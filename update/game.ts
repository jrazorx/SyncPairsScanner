// The game's tables, as Pokebip publishes them, turned into the scanner's words. Nothing else knows how they are written.
import type { Role, Type } from '../src/engine/reference.ts';
import { readJson, type Copy } from './source.ts';

/** What the game says about a pair. */
export interface GamePair {
  /** What the game calls its trainer: its own name, and the one that it is drawn under. */
  actors: string[];
  /** The number in the Pokédex of its Pokémon, at each stage of its evolution. */
  pokedex: number[];
  /** Whether its trainer is the player's own avatar. */
  player: boolean;
  role: Role;
  exRole?: Role;
  type: Type;
  stars: number;
  /** The day its EX opens, in seconds. Some have one and cannot reach EX. */
  exFrom?: number;
  superawakening: boolean;
  fiveSided: boolean;
  /** The names of its pictures: its trainer as it is, its EX pose, its EX outfit if it has one. None for the player's avatar. */
  looks: string[];
  /** Its Pokémon, at each stage of its evolution. */
  stages: string[];
  /** Whether these are rather the colours that the player picks from: each one is a pair of its own in the game. */
  forms: boolean;
}

export interface Game {
  pair(id: string): GamePair | undefined;
  trainerPicture(name: string): Uint8Array | undefined;
  pokemonPicture(name: string): Uint8Array | undefined;
}

/** The game writes them as numbers, from 0 for the roles and from 1 for the types. */
const ROLES: readonly Role[] = [
  'Strike (Physical)', 'Strike (Special)', 'Support', 'Tech', 'Sprint', 'Field', 'Multi',
];
const TYPES: readonly Type[] = [
  'Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock',
  'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy',
];

/** What the game calls a Pokémon in a five-sided frame, among its variations. */
const FIVE_SIDED = 7;

/** What the game calls the player's avatar. */
const PLAYER = 'hero';

interface Tables {
  Trainer: { trainerId: string; trainerBaseId: number; monsterId: string; role: number; type: number; rarity: number; exScheduleId: string };
  TrainerExRole: { trainerId: string; role: number };
  TrainerSpecialAwaking: { trainerId: string };
  Schedule: { scheduleId: string; startDate: string };
  TrainerBase: { id: string; actorId: string };
  TrainerDress: { trainerId: string; actorDressId: number };
  ActorDress: { id: string; actorDress: string };
  ReplaceActorKeyword: { replacedActorId: string; replacingActorId: string };
  Monster: { monsterId: string; monsterBaseId: number };
  MonsterBase: { monsterBaseId: number; actorId: string; dexNumber: number };
  MonsterVariation: { monsterId: string; form: number };
  MonsterEvolution: { trainerId: string; monsterIdCurrent: string; monsterIdNext: string };
}

export function readGame(copy: Copy): Game {
  const table = <Name extends keyof Tables>(name: Name) =>
    (readJson(copy, `masters/data/proto/${name}.json`) as { entries: Tables[Name][] }).entries;
  const trainers = new Map(table('Trainer').map((row) => [row.trainerId, row]));
  const exRoles = new Map(table('TrainerExRole').map((row) => [row.trainerId, row]));
  const superawakenings = new Set(table('TrainerSpecialAwaking').map((row) => row.trainerId));
  const schedules = new Map(table('Schedule').map((row) => [row.scheduleId, row]));
  const actors = new Map(table('TrainerBase').map((row) => [row.id, row.actorId]));
  const outfits = new Map(table('ActorDress').map((row) => [row.id, row.actorDress]));
  const exOutfits = new Map(table('TrainerDress').map((row) => [row.trainerId, outfits.get(String(row.actorDressId))]));
  const pokemonBases = new Map(table('MonsterBase').map((row) => [row.monsterBaseId, row]));
  const pokemon = new Map(table('Monster').map((row) => [row.monsterId, pokemonBases.get(row.monsterBaseId)!]));
  const evolutions = table('MonsterEvolution');
  const fiveSided = new Set(table('MonsterVariation').filter((row) => row.form === FIVE_SIDED).map((row) => row.monsterId));
  const picture = (kind: string) => (name: string) => copy.get(`masters/data/actor/${kind}/${name}/${name}_128.png`);
  const trainerPicture = picture('Trainer'), pokemonPicture = picture('Monster');
  /** Some characters are drawn under another name, often that of their class. */
  const replacing = new Map(table('ReplaceActorKeyword').map((row) => [row.replacedActorId, row.replacingActorId]));
  const drawnAs = (actor: string) => (trainerPicture(actor) ? actor : replacing.get(actor) ?? actor);

  /** The same Pokémon with the same facts, which the player's avatar has in several colours. */
  const isPlayer = (trainer: Tables['Trainer']) => actors.get(String(trainer.trainerBaseId)) === PLAYER;
  const colours = (one: Tables['Trainer']) => [...trainers.values()].filter((other) =>
    isPlayer(other) && other.role === one.role && other.type === one.type && other.rarity === one.rarity &&
    pokemon.get(other.monsterId)!.dexNumber === pokemon.get(one.monsterId)!.dexNumber);

  return {
    pair(id) {
      const trainer = trainers.get(id), exRole = exRoles.get(id);
      if (!trainer) return undefined;
      const actor = actors.get(String(trainer.trainerBaseId))!, player = isPlayer(trainer);
      const drawn = drawnAs(actor), exOutfit = exOutfits.get(id);
      const forms = player ? colours(trainer).map((row) => row.monsterId) : [];
      const evolving = evolutions.filter((row) => row.trainerId === id).map((row) => row.monsterIdNext);
      const stages = (forms.length > 1 ? forms : [trainer.monsterId, ...evolving]).map((number) => pokemon.get(number)!);
      return {
        actors: [actor, drawn],
        pokedex: stages.map((stage) => stage.dexNumber),
        player,
        role: ROLES[trainer.role],
        exRole: exRole && ROLES[exRole.role],
        type: TYPES[trainer.type - 1],
        stars: trainer.rarity,
        exFrom: Number(schedules.get(trainer.exScheduleId)?.startDate) || undefined,
        superawakening: superawakenings.has(id),
        fiveSided: fiveSided.has(trainer.monsterId),
        looks: player ? [] : [drawn, `${drawn}_expose`, ...(exOutfit ? [`${exOutfit}_expose`] : [])],
        stages: stages.map((stage) => stage.actorId),
        forms: forms.length > 1,
      };
    },
    trainerPicture,
    pokemonPicture,
  };
}
