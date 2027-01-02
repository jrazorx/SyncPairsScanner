// One tile. It is still blank: no pair, no progress.
import type { Colour, Paper } from './paper.ts';

/**
 * Draws a tile whose corner is at (x, y), `unit` being the number of pixels in one unit. Squares of two shades stand for
 * everything that the game draws there: the reader finds the tiles by their edges, and never sees a plain one.
 */
export function drawTile(paper: Paper, x: number, y: number, unit: number, colour: Colour): void {
  for (let down = 3, row = 0; down < 131; down += 4, row++) {
    for (let across = 9, column = 0; across < 133; across += 4, column++) {
      const shade = (row + column) % 2 ? 77 : -77;
      const [red, green, blue] = colour;
      paper.rect(x + across * unit, y + down * unit, 4 * unit, 4 * unit, [red + shade, green + shade, blue + shade]);
    }
  }
}
