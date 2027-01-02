// The small picture that the page keeps of a screenshot: its rows of tiles, one under the other, and nothing else.
import type { ScreenshotReading } from '../engine/index.ts';

export const JPEG = { type: 'image/jpeg', quality: 0.8 };
/** How wide a tile is there, in pixels. It is never enlarged. */
const WIDEST = 120;
const COLUMNS = 4;

/** Draws every row, from the first to the last one that holds a tile: a tile is found again by its row and its column. */
export function drawStrip(
  strip: HTMLCanvasElement | OffscreenCanvas,
  screenshot: CanvasImageSource,
  { grid: { left, top, pitch }, tiles }: ScreenshotReading,
): void {
  const first = tiles[0].row, rows = tiles[tiles.length - 1].row - first + 1;
  const side = Math.min(WIDEST, Math.round(pitch));
  strip.width = COLUMNS * side;
  strip.height = rows * side;
  const pen = strip.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  // From a little before the corner of the first tile: the space between two tiles is then shared between them.
  const x = left - 0.02 * pitch, y = top + (first - 0.03) * pitch;
  pen.drawImage(screenshot, x, y, COLUMNS * pitch, rows * pitch, 0, 0, strip.width, strip.height);
}
