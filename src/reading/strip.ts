// The small picture that the page keeps of a screenshot: its rows of tiles, one under the other, and nothing else.
import type { ScreenshotReading } from '../engine/index.ts';

const JPEG = { type: 'image/jpeg', quality: 0.8 };
/** How wide a tile is there, in pixels. It is never enlarged. */
const WIDEST = 120;
const COLUMNS = 4;

/**
 * Draws every row, from the first to the last one that holds a tile: a tile is found again by its row and its column. Gives
 * the bytes of a JPEG, which any browser can keep on the device. `strip` is a new canvas, of the kind that exists there.
 */
export async function cutStrip(
  strip: HTMLCanvasElement | OffscreenCanvas,
  screenshot: CanvasImageSource,
  { grid: { left, top, pitch }, tiles }: ScreenshotReading,
): Promise<ArrayBuffer> {
  const first = tiles[0].row, rows = tiles[tiles.length - 1].row - first + 1;
  const side = Math.min(WIDEST, Math.round(pitch));
  strip.width = COLUMNS * side;
  strip.height = rows * side;
  const pen = strip.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  // From a little before the corner of the first tile: the space between two tiles is then shared between them.
  const x = left - 0.02 * pitch, y = top + (first - 0.03) * pitch;
  pen.drawImage(screenshot, x, y, COLUMNS * pitch, rows * pitch, 0, 0, strip.width, strip.height);
  const cut = 'convertToBlob' in strip ? await strip.convertToBlob(JPEG)
    : await new Promise<Blob | null>((cut) => strip.toBlob(cut, JPEG.type, JPEG.quality));
  freeCanvas(strip);
  return cut!.arrayBuffer();
}

/** Gives back the memory of a canvas that is no longer used. Safari would keep it for a while, and soon refuse a new one. */
export function freeCanvas(canvas: HTMLCanvasElement | OffscreenCanvas): void {
  canvas.width = canvas.height = 0;
}
