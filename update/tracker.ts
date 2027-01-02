// SyncPairsTracker's list, turned into the scanner's words. Nothing else knows how the list is written.
import type { Role, Type } from '../src/engine/reference.ts';
import { readJson, type Copy } from './source.ts';

/** What SyncPairsTracker says about a pair. */
export interface ListedPair {
  /** The game's own number, which both sources know. */
  id: string;
  /** Its own number, made of two. */
  number: string;
  trainer: string;
  outfit: string;
  pokemon: string;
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
  syncPairEXPose: boolean;
  syncPairSuperawakening: boolean;
  images: string[];
  releaseDate: number;
}

export interface List {
  /** The version of the game that the list goes up to. */
  gameVersion: string;
  pairs: ListedPair[];
}

export function readList(copy: Copy): List {
  const { VERSION, SYNCPAIRS } = readJson(copy, 'js/syncpairs.json') as { VERSION: string; SYNCPAIRS: Entry[] };
  const pairs = SYNCPAIRS.map((entry) => ({
    id: entry.trainerId,
    number: `${entry.dexNumber}|${entry.pokemonNumber}`,
    trainer: entry.trainerName,
    outfit: entry.trainerAlt,
    pokemon: entry.pokemonName,
    ex: entry.syncPairEXPose,
    superawakening: entry.syncPairSuperawakening,
    images: entry.images.map((path) => path.replace(/^icons\/|\.png$/g, '')),
    released: entry.releaseDate,
  }));
  return { gameVersion: VERSION.replace('v', ''), pairs };
}
