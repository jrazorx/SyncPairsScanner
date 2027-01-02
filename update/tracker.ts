// SyncPairsTracker's list, turned into the scanner's words. Nothing else knows how the list is written.
import type { Role, Type } from '../src/engine/reference.ts';
import { readJson, type Copy } from './source.ts';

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
  superawakening: boolean;
  /** The names of its reference icons. */
  images: string[];
  /** When it came out, in seconds. */
  released: number;
}

interface Entry {
  trainerId: string;
  dexNumber: string;
  pokemonNumber: string;
  trainerName: string;
  trainerAlt: string;
  pokemonName: string;
  pokemonType: Type;
  syncPairRole: Role;
  syncPairRoleEX: Role | '';
  syncPairEXPose: boolean;
  syncPairSuperawakening: boolean;
  syncPairRarity: string;
  images: string[];
  releaseDate: number;
  trainerActorId: string;
}

export interface List {
  /** The version of the game that the list goes up to. */
  gameVersion: string;
  pairs: ListedPair[];
}

/** The trainer's number on the site, then that of the Pokémon, then which one it is when several pairs have both. */
const NUMBER = /^(\d{3}|[1-9]\d{3})\|\d{4}(\|\d)?$/;

export function readList(copy: Copy): List {
  const { VERSION, SYNCPAIRS } = readJson(copy, 'js/syncpairs.json') as { VERSION: string; SYNCPAIRS: Entry[] };
  const numbers = SYNCPAIRS.map((entry) => `${entry.dexNumber}|${entry.pokemonNumber}`);
  const oddNumber = (number: string) => {
    if (!NUMBER.test(number)) return `SyncPairsTracker gives it an odd number, ${number}.`;
    if (numbers.indexOf(number) !== numbers.lastIndexOf(number)) return `SyncPairsTracker gives the number ${number} to another pair too.`;
    return undefined;
  };
  const pairs = SYNCPAIRS.map((entry, i): ListedPair => ({
    id: entry.trainerId,
    number: numbers[i],
    oddNumber: oddNumber(numbers[i]),
    trainer: entry.trainerName,
    outfit: entry.trainerAlt,
    pokemon: entry.pokemonName,
    // The list leaves it empty for the player's own avatar.
    actor: entry.trainerActorId || 'hero',
    pokedex: Number(entry.pokemonNumber.split('|')[0]),
    role: entry.syncPairRole,
    exRole: entry.syncPairRoleEX || undefined,
    type: entry.pokemonType,
    stars: Number(entry.syncPairRarity),
    ex: entry.syncPairEXPose,
    superawakening: entry.syncPairSuperawakening,
    images: entry.images.map((path) => path.replace(/^icons\/|\.png$/g, '')),
    released: entry.releaseDate,
  }));
  return { gameVersion: VERSION.replace('v', ''), pairs };
}
