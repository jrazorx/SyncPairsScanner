// SyncPairsTracker's list, turned into the scanner's words. Nothing else knows how the list is written.
import { ROLES, TYPES, type Role, type Type } from '../src/engine/reference.ts';
import { Field, SourceFiles, type Copy, type Source } from './source.ts';

/** What SyncPairsTracker says about a pair. */
export interface ListedPair {
  /** The game's own number, which both sources know. */
  id: string;
  /** Its own number, made of two, and what is wrong with it, if anything. */
  number: string;
  oddNumber?: string;
  trainer: string;
  outfit: string;
  pokemon: string;
  /** What the game calls its trainer, and the number of its Pokémon in the Pokédex. */
  actor: string;
  pokedex: number;
  role: Role;
  exRole?: Role;
  type: Type;
  stars: number;
  ex: boolean;
  /** Whether its trainer has an outfit of its own at EX. */
  exOutfit: boolean;
  superawakening: boolean;
  /** The names of its reference icons. */
  images: string[];
  /** When it came out, in seconds. */
  released: number;
}

export interface List {
  /** The version of the game that the list goes up to. */
  gameVersion: string;
  pairs: ListedPair[];
}

const FILE = 'js/syncpairs.json';
export const SYNC_PAIRS_TRACKER: Source = {
  name: 'SyncPairsTracker',
  repository: 'https://github.com/pomasters/SyncPairsTracker.git',
  files: [`/${FILE}`],
};

const ICON = /^icons\/([^/]+)\.png$/;
const ENTRY = {
  trainerId: Field.id,
  dexNumber: Field.text,
  trainerName: Field.name,
  trainerAlt: Field.text,
  trainerActorId: Field.text,
  pokemonNumber: Field.text,
  pokemonName: Field.name,
  pokemonType: Field.name,
  syncPairRole: Field.name,
  syncPairRoleEX: Field.text,
  syncPairEXPose: Field.yesNo,
  syncPairEXColor: Field.yesNo,
  syncPairSuperawakening: Field.yesNo,
  syncPairRarity: Field.number,
  releaseDate: Field.number,
  images(paths: unknown) {
    const names = Array.isArray(paths) ? paths.map((path) => Field.text(path)?.match(ICON)?.[1]) : [undefined];
    return names.every((name) => name !== undefined) ? names : undefined;
  },
};

/** The trainer's number on the site, then that of the Pokémon, then which one it is when several pairs have both. */
const NUMBER = /^(\d{3}|[1-9]\d{3})\|\d{4}(\|\d)?$/;

export function readList(copy: Copy): List {
  const files = new SourceFiles(SYNC_PAIRS_TRACKER, copy), entries = files.rows(FILE, 'SYNCPAIRS', ENTRY);
  const gameVersion = Field.text(files.open(FILE).VERSION)?.match(/^v?(\d+(\.\d+)+)$/)?.[1];
  if (!gameVersion) throw files.error(`${FILE} has no right VERSION.`);

  const numbers = entries.map((entry) => `${entry.dexNumber}|${entry.pokemonNumber}`);
  const oddNumber = (number: string) => {
    if (!NUMBER.test(number)) return `SyncPairsTracker gives it an odd number, ${number}.`;
    const isTwice = numbers.indexOf(number) !== numbers.lastIndexOf(number);
    return isTwice ? `SyncPairsTracker gives the number ${number} to another pair too.` : undefined;
  };
  const role = (word: string) => ROLES.find((known) => known === word) ?? files.unknown(`the role ${word}`);
  const type = (word: string) => TYPES.find((known) => known === word) ?? files.unknown(`the type ${word}`);

  const pairs = entries.map((entry, i): ListedPair => ({
    id: entry.trainerId,
    number: numbers[i],
    oddNumber: oddNumber(numbers[i]),
    trainer: entry.trainerName,
    outfit: entry.trainerAlt,
    pokemon: entry.pokemonName,
    // The list leaves it empty for the player's own avatar.
    actor: entry.trainerActorId || 'hero',
    pokedex: Number(entry.pokemonNumber.split('|')[0]),
    role: role(entry.syncPairRole),
    exRole: entry.syncPairRoleEX ? role(entry.syncPairRoleEX) : undefined,
    type: type(entry.pokemonType),
    stars: files.stars(entry.syncPairRarity),
    ex: entry.syncPairEXPose,
    exOutfit: entry.syncPairEXColor,
    superawakening: entry.syncPairSuperawakening,
    images: entry.images,
    released: entry.releaseDate,
  }));
  return { gameVersion, pairs };
}
