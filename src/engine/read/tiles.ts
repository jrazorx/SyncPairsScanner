// Finds the tiles of a picture, by their edges only: four columns first, then the rows that look most like the outline of
// a tile. Every length follows the distance between two columns, so any size of screen works.
import type { Picture } from '../picture.ts';
import { mapEdges, total, type EdgeMap } from './edges.ts';

/** From one column of tiles to the next, in units. Every other length of the reader is given in the same units. */
export const PITCH = 155.3;
const COLUMNS = 4;

/** The outline of a tile holds this many cells each way, over one whole pitch. It starts a little before the tile. */
const CELLS = 26;
const OUTLINE_LEFT = -7;
const OUTLINE_TOP = -9;

/** Where the columns and the rows of tiles start, in pixels, and how far apart they are. */
export interface Grid {
  left: number;
  top: number;
  pitch: number;
}

/** One place of the grid. */
export interface Place {
  row: number;
  col: number;
  x: number;
  y: number;
}
/** How much its upper half and its lower half look like a tile: 1 is the same, 0 has nothing to do with it. */
interface Looks extends Place {
  upper: number;
  lower: number;
}

/** A tile that is cut only looks right on one side, so both halves must. */
const isTile = ({ upper, lower }: Looks) => upper > 0.4 && lower > 0.4;
/** Enough once the grid is known: a tile whose frame glows looks less like the others, and an empty place stays under 0. */
const maybeTile = ({ upper, lower }: Looks) => upper > 0.2 && lower > 0.2;

/** `outline` says how strong the edges of a tile are, on average, in each of its cells. */
export function findTiles(picture: Picture, outline: ArrayLike<number>): { grid: Grid; tiles: Place[] } {
  const map = mapEdges(picture), shape = Float32Array.from(outline);
  let columns = findColumns(map, 0, map.height), top = findTop(map, columns, shape);
  const first = placesOf(map, { ...columns, top }, shape).filter(isTile).map(({ y }) => y);
  if (first.length) {
    // The columns once more, on the rows of tiles only: what the rest of the screen shows no longer counts.
    columns = findColumns(map, Math.min(...first), Math.max(...first) + columns.pitch * 0.9);
    top = findTop(map, columns, shape);
  }
  const grid = settle(map, { ...columns, top }, shape), { factor } = map;
  return {
    grid: { left: grid.left * factor, top: grid.top * factor, pitch: grid.pitch * factor },
    tiles: placesOf(map, grid, shape).filter(maybeTile)
      .map(({ row, col, x, y }) => ({ row, col, x: x * factor, y: y * factor })),
  };
}

/** Four columns at the same distance from each other: most edges inside the tiles, fewest between them. */
function findColumns(map: EdgeMap, from: number, to: number): { left: number; pitch: number } {
  const profile = new Float64Array(map.width + 1);
  for (let x = 0; x <= map.width; x++) profile[x] = total(map, x, to) - total(map, x, from);
  const at = (x: number) => {
    const i = Math.min(map.width - 1, Math.floor(x));
    return profile[i] + (profile[i + 1] - profile[i]) * (x - i);
  };
  const mean = (a: number, b: number) => (at(b) - at(a)) / (b - a);

  let best = { score: -Infinity, left: 0, pitch: 0 };
  const attempt = (pitch: number, left: number) => {
    if (left - pitch * 0.08 < 0 || left + pitch * (COLUMNS - 0.02) > map.width) return;
    let inside = 0, between = 0;
    for (let c = 0; c < COLUMNS; c++) inside += mean(left + (c + 0.04) * pitch, left + (c + 0.86) * pitch);
    for (let c = 0; c <= COLUMNS; c++) between += mean(left + (c - 0.08) * pitch, left + (c - 0.02) * pitch);
    const score = inside / COLUMNS - between / (COLUMNS + 1);
    if (score > best.score) best = { score, left, pitch };
  };
  for (let pitch = map.width * 0.12; pitch <= map.width * 0.25; pitch += 0.5) {
    for (let left = pitch * 0.08; left < map.width - pitch * 3.9; left += 1) attempt(pitch, left);
  }
  const { left: l, pitch: p } = best;
  for (let pitch = p - 0.6; pitch <= p + 0.6; pitch += 0.1) {
    for (let left = l - 1.2; left <= l + 1.2; left += 0.2) attempt(pitch, left);
  }
  return { left: best.left, pitch: best.pitch };
}

/** The height of the first row, from 0 to one pitch: the one where rows of tiles look most like the outline. */
function findTop(map: EdgeMap, { left, pitch }: { left: number; pitch: number }, outline: Float32Array): number {
  // Cells twice as large are enough here, and four times faster.
  const cells = CELLS / 2, coarse = new Float32Array(cells * cells), sum = new Float32Array(cells * cells);
  outline.forEach((value, i) => { coarse[((i / CELLS) >> 1) * cells + ((i % CELLS) >> 1)] += value / 4; });

  const step = 2, likeness: number[] = [];
  for (let y = 0; y + pitch * 0.9 < map.height; y += step) {
    sum.fill(0);
    for (let col = 0; col < COLUMNS; col++) addEdges(map, left + col * pitch, y, pitch, cells, sum);
    likeness.push(similarity(sum, coarse));
  }
  const at = (y: number) => {
    const i = y / step, a = Math.floor(i);
    return a + 1 >= likeness.length ? 0 : likeness[a] + (likeness[a + 1] - likeness[a]) * (i - a);
  };

  let best = { score: 0, top: 0 };
  for (let top = 0; top < pitch; top += 0.5) {
    let score = 0;
    for (let y = top; y < map.height - pitch * 0.9; y += pitch) score += Math.max(0, at(y) - 0.3);
    if (score > best.score) best = { score, top };
  }
  return best.top;
}

/** Every place of the grid, from left to right and from top to bottom, and how much it looks like a tile. */
function placesOf(map: EdgeMap, { left, top, pitch }: Grid, outline: Float32Array): Looks[] {
  const edges = new Float32Array(CELLS * CELLS), middle = edges.length / 2, places: Looks[] = [];
  for (let row = 0, y = top; y < map.height - pitch * 0.85; row++, y += pitch) {
    for (let col = 0; col < COLUMNS; col++) {
      const x = left + col * pitch;
      edges.fill(0);
      addEdges(map, x, y, pitch, CELLS, edges);
      const upper = similarity(edges, outline, 0, middle), lower = similarity(edges, outline, middle);
      places.push({ row, col, x, y, upper, lower });
    }
  }
  return places;
}

/** Slides and stretches the grid until the average of its tiles looks most like the outline. */
function settle(map: EdgeMap, grid: Grid, outline: Float32Array): Grid {
  const tiles = placesOf(map, grid, outline).filter(isTile), rows = tiles.map(({ row }) => row);
  if (!tiles.length) return grid;
  const middle = (Math.min(...rows) + Math.max(...rows)) / 2, sum = new Float32Array(CELLS * CELLS);
  const fit = ({ left, top, pitch }: Grid) => {
    sum.fill(0);
    for (const { row, col } of tiles) addEdges(map, left + col * pitch, top + row * pitch, pitch, CELLS, sum);
    return similarity(sum, outline);
  };

  const moves = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 0.3], [0, 0, -0.3]];
  let best = grid, score = fit(best);
  for (let step = 1.6; step >= 0.1; step /= 2) {
    for (let again = true; again;) {
      again = false;
      for (const [right, down, wider] of moves) {
        // Stretched around the middle of the tiles, so that the three kinds of moves do not undo each other.
        const next = {
          left: best.left + right * step - 1.5 * wider * step,
          top: best.top + down * step - middle * wider * step,
          pitch: best.pitch + wider * step,
        };
        const found = fit(next);
        if (found > score + 1e-5) {
          best = next;
          score = found;
          again = true;
        }
      }
    }
  }
  return best;
}

/** Used again by each call of `addEdges`, which comes thousands of times for one picture. */
const corners = new Float64Array((CELLS + 1) ** 2);

/** Adds to `sum` how strong the edges are in each cell of the tile whose corner is at (x, y), in pixels of the map. */
function addEdges(map: EdgeMap, x: number, y: number, pitch: number, cells: number, sum: Float32Array): void {
  const step = pitch / cells, left = x + (OUTLINE_LEFT / PITCH) * pitch, top = y + (OUTLINE_TOP / PITCH) * pitch;
  const across = cells + 1;
  for (let row = 0; row < across; row++) {
    for (let col = 0; col < across; col++) corners[row * across + col] = total(map, left + col * step, top + row * step);
  }
  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      const i = row * across + col;
      const edges = corners[i + across + 1] - corners[i + across] - corners[i + 1] + corners[i];
      sum[row * cells + col] += edges / (step * step);
    }
  }
}

/** How much two lists of numbers go up and down together: 1 always, 0 never, and -1 the opposite of each other. */
function similarity(a: Float32Array, b: Float32Array, from = 0, to = a.length): number {
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
  for (let i = from; i < to; i++) {
    sa += a[i];
    sb += b[i];
    saa += a[i] * a[i];
    sbb += b[i] * b[i];
    sab += a[i] * b[i];
  }
  const n = to - from, va = saa - (sa * sa) / n, vb = sbb - (sb * sb) / n;
  return va > 1e-3 && vb > 1e-3 ? (sab - (sa * sb) / n) / Math.sqrt(va * vb) : 0;
}
