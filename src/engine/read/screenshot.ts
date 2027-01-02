// The first operation of the engine: one picture in, what it shows out.
import type { Picture } from '../picture.ts';
import { findTiles, type Grid, type Place } from './tiles.ts';

/** Plain data, so that it goes from a Worker to the page, and into the last scan, as it is. */
export interface ScreenshotReading {
  grid: Grid;
  /** Every whole tile, from left to right and from top to bottom. Its corner is given in pixels of the picture. */
  tiles: Place[];
}

/** `reference` only needs to say what a tile looks like: no pair is read yet. */
export function readScreenshot(picture: Picture, reference: { outline: ArrayLike<number> }): ScreenshotReading {
  return findTiles(picture, reference.outline);
}
