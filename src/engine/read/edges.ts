// How strong the edges of a picture are, everywhere in it. Tiles are full of edges, and there is nearly none between them.
import type { Picture } from '../picture.ts';

/** The picture is reduced to this width first: enough to see the tiles, whatever its real size. */
const WIDTH = 360;
/** A stronger edge counts as much as this one, so that a few of them do not hide the others. */
const STRONGEST = 60;

export interface EdgeMap {
  readonly width: number;
  readonly height: number;
  /** How many pixels of the picture make one of the map. */
  readonly factor: number;
  /** At each point, the total of what is above it and on its left: any rectangle is then added up in four reads. */
  readonly sums: Float64Array;
}

export function mapEdges(picture: Picture): EdgeMap {
  const width = Math.min(WIDTH, picture.width), factor = picture.width / width;
  const height = Math.floor(picture.height / factor);
  const light = reduce(picture, width, height, factor);

  const edges = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      edges[i] = Math.min(STRONGEST, Math.abs(light[i + 1] - light[i - 1]))
        + Math.min(STRONGEST, Math.abs(light[i + width] - light[i - width]));
    }
  }

  const sums = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let line = 0;
    for (let x = 0; x < width; x++) {
      line += edges[y * width + x];
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + line;
    }
  }
  return { width, height, factor, sums };
}

/** How light the picture is, each pixel being the average of those that it stands for. */
function reduce({ width: across, data }: Picture, width: number, height: number, factor: number): Float32Array {
  const light = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const top = Math.floor(y * factor), bottom = Math.max(top + 1, Math.floor((y + 1) * factor));
    for (let x = 0; x < width; x++) {
      const left = Math.floor(x * factor), right = Math.max(left + 1, Math.floor((x + 1) * factor));
      let sum = 0;
      for (let py = top; py < bottom; py++) {
        for (let px = left; px < right; px++) {
          const i = (py * across + px) * 4;
          sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
        }
      }
      light[y * width + x] = sum / ((bottom - top) * (right - left));
    }
  }
  return light;
}

/** The total of the edges above a point and on its left. The point may fall between two pixels. */
export function total(map: EdgeMap, x: number, y: number): number {
  const inX = Math.max(0, Math.min(map.width - 0.001, x)), inY = Math.max(0, Math.min(map.height - 0.001, y));
  const column = inX | 0, row = inY | 0, fx = inX - column, fy = inY - row; // `| 0` is a faster Math.floor here
  const across = map.width + 1, i = row * across + column, { sums } = map;
  return (sums[i] * (1 - fx) + sums[i + 1] * fx) * (1 - fy) + (sums[i + across] * (1 - fx) + sums[i + across + 1] * fx) * fy;
}
