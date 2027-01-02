// The reference data: what the files of `data/` hold, and how they are opened. Nobody else knows how they are written.

/** The roles and the types, in the game's words in English. */
export const ROLES = [
  'Strike (Physical)', 'Strike (Special)', 'Support', 'Tech', 'Sprint', 'Field', 'Multi',
] as const;
export const TYPES = [
  'Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock',
  'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy',
] as const;
export type Role = (typeof ROLES)[number];
export type Type = (typeof TYPES)[number];

/**
 * A rectangle of the tile where a picture of the game is compared, cut into cells. Lengths are in units, from the corner of
 * the tile, and a cell is known by its number, row after row.
 */
export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
  cols: number;
  rows: number;
  /** Where the game draws the whole picture, which is a square. */
  picture: { x: number; y: number; side: number };
  /** The cells that nothing ever covers: no star, icon, frame nor band. */
  free: readonly number[];
  /** The reference points: one in five of them. */
  points: readonly number[];
}

/** `isFree` says whether nothing ever covers a place of the tile. */
function area(bounds: Omit<Area, 'free' | 'points'>, isFree: (x: number, y: number) => boolean): Area {
  const { x, y, width, height, cols, rows } = bounds;
  const free = Array.from({ length: rows * cols }, (_, cell) => cell).filter((cell) =>
    isFree(x + (((cell % cols) + 0.5) * width) / cols, y + ((Math.floor(cell / cols) + 0.5) * height) / rows));
  return { ...bounds, free, points: free.filter((cell) => ((cell % cols) + 2 * Math.floor(cell / cols)) % 5 === 0) };
}

export const AREAS = {
  trainer: area(
    { x: 13, y: 26, width: 112, height: 88, cols: 28, rows: 22, picture: { x: 0.2, y: -2.3, side: 144 } },
    (x, y) =>
      (y > 45 || x > 80) && // the stars
      !(x < 39 && y < 64) && // the role
      !(x < 30 && y < 95) && // the medal
      !(x < 13 + (y - 78) && y > 92) && // the move level
      !(x > 80 && y < 76) && // the types of its moves: up to three icons, on two columns
      Math.hypot(x - 106, y - 104.5) > 36, // the frame of its Pokémon
  ),
  /** A Pokémon in its round frame. */
  round: area(
    { x: 82, y: 80, width: 48, height: 36, cols: 16, rows: 12, picture: { x: 81.2, y: 78.5, side: 50.4 } },
    (x, y) => Math.hypot(x - 106.3, y - 103.7) < 23,
  ),
  /** A Pokémon in its five-sided frame, where it is drawn larger. */
  fiveSided: area(
    { x: 77, y: 82, width: 56, height: 34, cols: 19, rows: 11, picture: { x: 70.7, y: 71.8, side: 63.6 } },
    (x, y) => y > 84 + Math.abs(x - 105) * 0.55 && x > 79 && x < 126,
  ),
};

/** What is false or empty is left out. */
export interface Pair {
  /** The game's own number. A pair that SyncPairsTracker lists once more has the same one, then `|2`. */
  id: string;
  /** Names in English. Never a key: two pairs can share them all. */
  trainer: string;
  outfit?: string;
  pokemon: string;
  /** When it came out, in seconds: only for a pair that has the same names as another one. */
  released?: number;
  /** Its trainer is the player's own avatar, so no picture can show it. */
  player?: boolean;
  role: Role;
  exRole?: Role;
  type: Type;
  /** The stars that the pair starts with. */
  stars: number;
  /** Whether it can reach EX today. */
  ex?: boolean;
  /** When the game opens its EX, in seconds. Before that day, a tile without an EX star is right. */
  exFrom?: number;
  superawakening?: boolean;
  /** Whether its Pokémon can sit in a five-sided frame. Some of these show the round one all the same. */
  fiveSided?: boolean;
  /** Its pictures, by their place among the points: its trainer in each look, its Pokémon at each stage of its evolution. */
  looks: number[];
  stages: number[];
  /** Its stages are no evolution but the colours that the player picks from, in the order of SyncPairsTracker's images. */
  forms?: boolean;
  /** Something is wrong with it, so the scanner knows its name only. It is never the answer of a reading. */
  unread?: boolean;
}

/** Points added for two trainers that look alike at the usual ones. They only serve to choose between these two. */
export interface AddedPoints {
  /** The two pictures, the first one being the first among the points. */
  pictures: [number, number];
  /** The cells of the trainer's area. */
  cells: number[];
  /** Red, green and blue of each cell, in each of the two pictures. */
  colours: [number[], number[]];
}

/** The ids of two pairs that nothing tells apart on a tile, in one look at least. In the order of the game: the last one that came out first. */
export type Couple = [string, string];

/** `pairs.json` */
export interface PairsFile {
  gameVersion: string;
  /** How many pictures `points.bin` holds the points of, and the Pokémon that also have those of a five-sided frame. */
  pictures: { trainers: number; pokemon: number; fiveSided: number[] };
  added: AddedPoints[];
  alike: Couple[];
  pairs: Pair[];
}

/** What only serves SyncPairsTracker. Nothing that reads a screenshot looks at it. */
export interface TrackedPair {
  id: string;
  /** SyncPairsTracker's own number of the pair, which it can correct. */
  number: string;
  /** Its reference icons, by name: each one is `icons/<name>.png` on the site. */
  images: string[];
  /** Whether the site lists a superawakening, without which it refuses a level above 5/5. */
  superawakening?: boolean;
}

/** `tracker.json` */
export interface TrackerFile {
  /** In the order of SyncPairsTracker's list, which is that of its exports. */
  pairs: TrackedPair[];
}

/** The reference points of several pictures, one picture after the other. */
export interface Points {
  /** How many pictures there are, and how many points each one has: those of its area, in the same order. */
  count: number;
  size: number;
  /** Red, green and blue of each point. */
  colours: Uint8Array;
  /** 1 where the picture is opaque. The other points say nothing. */
  opaque: Uint8Array;
}

/** The files of `data/` that the update job writes, the JSON ones being parsed. */
export interface MadeFiles {
  pairs: PairsFile;
  points: Uint8Array;
  tracker: TrackerFile;
}

export interface ReferenceData {
  /** The version of the game that the data goes up to, such as `2.76.0`. */
  gameVersion: string;
  /** In the order of SyncPairsTracker's list. */
  pairs: readonly Pair[];
  trainers: Points;
  /** The Pokémon in a round frame. */
  pokemon: Points;
  /** Those that can sit in a five-sided frame, in that frame. `pictures` gives the place of each one in `pokemon`. */
  fiveSided: Points & { pictures: readonly number[] };
  added: readonly AddedPoints[];
  alike: readonly Couple[];
  tracker: TrackerFile;
}

export function openReferenceData({ pairs, points, tracker }: MadeFiles): ReferenceData {
  const { gameVersion, pictures, added, alike } = pairs;
  let at = 0;
  const next = (count: number, { points: { length: size } }: Area): Points => {
    const colours = points.subarray(at, at += count * size * 3);
    const bits = points.subarray(at, at += Math.ceil((count * size) / 8));
    return { count, size, colours, opaque: Uint8Array.from({ length: count * size }, (_, i) => (bits[i >> 3] >> (i & 7)) & 1) };
  };
  return {
    gameVersion,
    pairs: pairs.pairs,
    trainers: next(pictures.trainers, AREAS.trainer),
    pokemon: next(pictures.pokemon, AREAS.round),
    fiveSided: { pictures: pictures.fiveSided, ...next(pictures.fiveSided.length, AREAS.fiveSided) },
    added,
    alike,
    tracker,
  };
}

/** Writes `points.bin`: for each set, the colours of its points, then one bit per point for the opaque ones. */
export function packPoints(sets: readonly Points[]): Uint8Array {
  const parts = sets.flatMap(({ colours, opaque }) => {
    const bits = new Uint8Array(Math.ceil(opaque.length / 8));
    opaque.forEach((isOpaque, i) => { bits[i >> 3] |= isOpaque << (i & 7); });
    return [colours, bits];
  });
  const file = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    file.set(part, at);
    at += part.length;
  }
  return file;
}
