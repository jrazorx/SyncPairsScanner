// The game's tables, as Pokebip publishes them, turned into the scanner's words. Nothing else knows how they are written.
import type { Role, Type } from '../src/engine/reference.ts';
import { Field, SourceFiles, type Copy, type Shape } from './source.ts';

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
  exOutfit: boolean;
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
  /** Nothing when the tables do not have the whole pair. */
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

/** The rows of a table, by one of their fields. */
const by = <Row, Name extends keyof Row>(name: Name, rows: Row[]) => new Map(rows.map((row) => [row[name], row]));

export function readGame(copy: Copy): Game {
  const files = new SourceFiles('Pokebip', copy);
  const rows = <Of extends Shape>(table: string, shape: Of) => files.rows(`masters/data/proto/${table}.json`, 'entries', shape);
  const trainers = by('trainerId', rows('Trainer', {
    trainerId: Field.id, trainerBaseId: Field.id, monsterId: Field.id, role: Field.number, type: Field.number, rarity: Field.number,
    exScheduleId: Field.id,
  }));
  const actors = by('id', rows('TrainerBase', { id: Field.id, actorId: Field.file }));
  const exRoles = by('trainerId', rows('TrainerExRole', { trainerId: Field.id, role: Field.number }));
  const superawakenings = by('trainerId', rows('TrainerSpecialAwaking', { trainerId: Field.id }));
  const schedules = by('scheduleId', rows('Schedule', { scheduleId: Field.id, startDate: Field.number }));
  const exOutfits = by('trainerId', rows('TrainerDress', { trainerId: Field.id, actorDressId: Field.id }));
  const outfits = by('id', rows('ActorDress', { id: Field.id, actorDress: Field.file }));
  /** Some characters are drawn under another name, often that of their class. */
  const replacing = by('replacedActorId', rows('ReplaceActorKeyword', { replacedActorId: Field.file, replacingActorId: Field.file }));
  const monsters = by('monsterId', rows('Monster', { monsterId: Field.id, monsterBaseId: Field.id }));
  const pokemon = by('monsterBaseId', rows('MonsterBase', { monsterBaseId: Field.id, actorId: Field.file, dexNumber: Field.number }));
  const evolutions = rows('MonsterEvolution', { trainerId: Field.id, monsterIdNext: Field.id });
  const variations = rows('MonsterVariation', { monsterId: Field.id, form: Field.number });

  const fiveSided = new Set(variations.filter((row) => row.form === FIVE_SIDED).map((row) => row.monsterId));
  const picture = (kind: string) => (name: string) => copy.get(`masters/data/actor/${kind}/${name}/${name}_128.png`);
  const trainerPicture = picture('Trainer'), pokemonPicture = picture('Monster');
  const drawnAs = (actor: string) => (trainerPicture(actor) ? actor : replacing.get(actor)?.replacingActorId ?? actor);
  const actorOf = (trainerBaseId: string) => actors.get(trainerBaseId)?.actorId;
  const pokemonOf = (monsterId: string) => pokemon.get(monsters.get(monsterId)?.monsterBaseId ?? '');
  const role = (code: number) => ROLES[code] ?? files.unknown(`the role ${code}`);
  const type = (code: number) => TYPES[code - 1] ?? files.unknown(`the type ${code}`);

  return {
    pair(id) {
      const trainer = trainers.get(id), exRole = exRoles.get(id), exOutfit = exOutfits.get(id);
      if (!trainer) return undefined;
      const actor = actorOf(trainer.trainerBaseId), schedule = schedules.get(trainer.exScheduleId);
      const outfit = exOutfit && outfits.get(exOutfit.actorDressId);
      const player = actor === PLAYER, drawn = actor && drawnAs(actor);
      // The same Pokémon with the same facts, which the player's avatar has in several colours.
      const forms = [...trainers.values()].filter((other) =>
        player && actorOf(other.trainerBaseId) === PLAYER &&
        other.role === trainer.role && other.type === trainer.type && other.rarity === trainer.rarity &&
        pokemonOf(other.monsterId)?.dexNumber === pokemonOf(trainer.monsterId)?.dexNumber);
      const evolving = evolutions.filter((row) => row.trainerId === id).map((row) => row.monsterIdNext);
      const stages = (forms.length > 1 ? forms.map((row) => row.monsterId) : [trainer.monsterId, ...evolving]).map(pokemonOf);
      if (!actor || !drawn || !schedule || (exOutfit && !outfit) || !stages.every((stage) => stage !== undefined)) return undefined;
      return {
        actors: [actor, drawn],
        pokedex: stages.map((stage) => stage.dexNumber),
        player,
        role: role(trainer.role),
        exRole: exRole && role(exRole.role),
        type: type(trainer.type),
        stars: files.stars(trainer.rarity),
        exFrom: schedule.startDate || undefined,
        exOutfit: !!outfit,
        superawakening: superawakenings.has(id),
        fiveSided: fiveSided.has(trainer.monsterId),
        looks: player ? [] : [drawn, `${drawn}_expose`, ...(outfit ? [`${outfit.actorDress}_expose`] : [])],
        stages: stages.map((stage) => stage.actorId),
        forms: forms.length > 1,
      };
    },
    trainerPicture,
    pokemonPicture,
  };
}
