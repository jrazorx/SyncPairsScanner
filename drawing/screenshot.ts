// The drawing tool: screenshots of the Upgrades screen, for the tests and the update job, never in the page.
// Lengths are in units: two columns of tiles are 155.3 apart, which makes one pixel on a phone 720 px wide.
import type { Picture } from '../src/engine/index.ts';
import { Paper, type Colour } from './paper.ts';
import { drawTile } from './tile.ts';

/** Measured on real screenshots: the units across the screen, its height for a width of 1, and the place of the list. */
const SHAPES = {
  /** A long phone. */
  phone: { across: 720, height: 1560 / 720, left: 57, top: 208, belowList: 371 },
  /** A 16:9 screen, where the game leaves a small margin on both sides. */
  wide: { across: 756.8, height: 16 / 9, left: 75.6, top: 208.7, belowList: 370.7 },
  /** A 4:3 tablet, with large margins. */
  tablet: { across: 1027.4, height: 4 / 3, left: 210.7, top: 233.2, belowList: 370.5 },
} as const;
export type Shape = keyof typeof SHAPES;

const COLUMNS = 4;
const PITCH = 155.3;

export interface DrawnTile {
  /** Its top left corner, in pixels. */
  x: number;
  y: number;
  /** The average of its colours, which tells it from the tiles around it. */
  colour: Colour;
}

export interface DrawnScreenshot {
  picture: Picture;
  /** How many pixels make one unit. */
  unit: number;
  /** The whole tiles, from left to right and from top to bottom. */
  tiles: DrawnTile[];
}

/**
 * Draws the list of a box of `pairs` sync pairs, once `hidden` rows have gone above the screen: 7.5 stops in the middle
 * of a row. Only the whole rows are drawn for now, without what stands around the list.
 */
export function drawScreenshot(
  { shape, width, pairs, hidden = 0 }: { shape: Shape; width: number; pairs: number; hidden?: number },
): DrawnScreenshot {
  const { across, height, left, top, belowList } = SHAPES[shape];
  const unit = width / across;
  const paper = new Paper(width, Math.round(width * height), [240, 249, 249]);
  const bottom = paper.height / unit - belowList;

  const tiles: DrawnTile[] = [];
  for (let i = 0; i < pairs; i++) {
    const row = Math.floor(i / COLUMNS) - hidden, y = top + 16 + row * PITCH;
    if (y - 3 < top || y + 138 > bottom) continue;
    const colour: Colour = [100 + ((i * 29) % 66), 100 + ((i * 47) % 66), 100 + ((i * 13) % 66)];
    const tile = { x: (left + (i % COLUMNS) * PITCH) * unit, y: y * unit, colour };
    drawTile(paper, tile.x, tile.y, unit, colour);
    tiles.push(tile);
  }
  return { picture: paper.picture(), unit, tiles };
}
