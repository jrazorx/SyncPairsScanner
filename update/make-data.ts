// The update job without its surroundings: copies of the two sources go in, the files of `data/` come out.
import { readPng } from '../drawing/read-png.ts';
import { AREAS, packPoints, type Area, type Pair, type PairsFile, type Points, type TrackerFile } from '../src/engine/reference.ts';
import { readGame } from './game.ts';
import { takePoints, type Taken } from './points.ts';
import type { Copy } from './source.ts';
import { readList, type ListedPair } from './tracker.ts';

export interface Sources {
  tracker: Copy;
  game: Copy;
}

/** The files that the job writes. */
export interface MadeFiles {
  pairs: PairsFile;
  points: Uint8Array;
  tracker: TrackerFile;
}

export function makeData(sources: Sources): { files: MadeFiles } {
  const { gameVersion, pairs: list } = readList(sources.tracker), game = readGame(sources.game);
  const trainers = new Album(game.trainerPicture, AREAS.trainer);
  const pokemon = new Album(game.pokemonPicture, AREAS.round, AREAS.fiveSided);
  const ids = idsOf(list);
  const pairs = list.map((listed): Pair => {
    const { player, role, exRole, type, stars, exFrom, superawakening, fiveSided, looks, stages, forms } = game.pair(listed.id);
    return {
      id: ids.get(listed)!,
      trainer: listed.trainer,
      ...(listed.outfit && { outfit: listed.outfit }),
      pokemon: listed.pokemon,
      ...(player && { player }),
      role,
      ...(exRole && { exRole }),
      type,
      stars,
      ...(listed.ex && { ex: true }),
      ...(listed.ex && exFrom && { exFrom }),
      ...(superawakening && { superawakening }),
      ...(fiveSided && { fiveSided }),
      looks: (listed.ex ? looks : looks.slice(0, 1)).map((name) => trainers.add(name)),
      stages: stages.map((name) => pokemon.add(name)),
      ...(forms && { forms }),
    };
  });
  const tracked = list.map((listed) => ({
    id: ids.get(listed)!, number: listed.number, images: listed.images, ...(listed.superawakening && { superawakening: true }),
  }));
  const fiveSided = [...new Set(pairs.flatMap((pair) => (pair.fiveSided ? pair.stages : [])))];
  const pictures = { trainers: trainers.count, pokemon: pokemon.count, fiveSided };
  const points = packPoints([trainers.points(), pokemon.points(), pokemon.points(AREAS.fiveSided, fiveSided)]);
  return { files: { pairs: { gameVersion, pictures, pairs }, points, tracker: { pairs: tracked } } };
}

/** The game's number of each pair. When the list has it several times, the first to come out keeps it as it is. */
function idsOf(list: readonly ListedPair[]): Map<ListedPair, string> {
  const ids = new Map<ListedPair, string>(), times = new Map<string, number>();
  for (const listed of [...list].sort((a, b) => a.released - b.released)) {
    const nth = (times.get(listed.id) ?? 0) + 1;
    times.set(listed.id, nth);
    ids.set(listed, nth > 1 ? `${listed.id}|${nth}` : listed.id);
  }
  return ids;
}

/** The pictures that the pairs need, each one once, with the points taken from it in each of its areas. */
class Album {
  readonly #places = new Map<string, number>();
  readonly #taken: Map<Area, Taken>[] = [];
  readonly #areas: Area[];
  readonly #open: (name: string) => Uint8Array | undefined;

  constructor(open: (name: string) => Uint8Array | undefined, ...areas: Area[]) {
    this.#open = open;
    this.#areas = areas;
  }

  get count(): number {
    return this.#taken.length;
  }

  /** Gives the place of a picture, after taking its points the first time. */
  add(name: string): number {
    const known = this.#places.get(name);
    if (known !== undefined) return known;
    const picture = readPng(this.#open(name)!);
    this.#places.set(name, this.count);
    return this.#taken.push(new Map(this.#areas.map((area) => [area, takePoints(picture, area)]))) - 1;
  }

  /** The points of these pictures in an area, one picture after the other. */
  points(area = this.#areas[0], pictures = [...this.#taken.keys()]): Points {
    const count = pictures.length, size = area.points.length;
    const points = { count, size, colours: new Uint8Array(count * size * 3), opaque: new Uint8Array(count * size) };
    pictures.forEach((picture, i) => {
      const { colours, opaque } = this.#taken[picture].get(area)!;
      points.colours.set(colours, i * size * 3);
      points.opaque.set(opaque, i * size);
    });
    return points;
  }
}
