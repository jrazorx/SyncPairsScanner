// The pictures of the game that the pairs need, and the reference points taken from them.
import { readPng } from '../drawing/read-png.ts';
import type { Picture } from '../src/engine/index.ts';
import type { PictureArea, Points } from '../src/engine/reference.ts';
import { takePoints, type Taken } from './points.ts';

/** Trainers, or Pokémon. Each picture is there once, with its points in each of the areas where the game can draw it. */
export class Album {
  /** The place of each picture, by name. */
  readonly #places = new Map<string, number>();
  readonly #taken: Map<PictureArea, Taken>[] = [];
  readonly #areas: PictureArea[];
  readonly #open: (name: string) => Uint8Array | undefined;

  constructor(open: (name: string) => Uint8Array | undefined, ...areas: PictureArea[]) {
    this.#open = open;
    this.#areas = areas;
  }

  get count(): number {
    return this.#taken.length;
  }

  /** Gives the place of a picture, after taking its points the first time. Nothing when there is no such picture. */
  add(name: string): number | undefined {
    const known = this.#places.get(name);
    if (known !== undefined) return known;
    const picture = this.#picture(name);
    if (!picture) return undefined;
    this.#places.set(name, this.count);
    return this.#taken.push(new Map(this.#areas.map((area) => [area, takePoints(picture, area)]))) - 1;
  }

  /** The colours of a picture at each cell that nothing ever covers, in the first area. */
  everywhere(place: number): Taken {
    const [area] = this.#areas;
    return takePoints(this.#picture([...this.#places.keys()][place])!, area, area.free);
  }

  #picture(name: string): Picture | undefined {
    const file = this.#open(name);
    try {
      return file && readPng(file);
    } catch {
      return undefined;
    }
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
