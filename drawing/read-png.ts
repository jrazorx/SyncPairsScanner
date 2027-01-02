// Opens a PNG in Node, without a library: 8 bits for each of red, green and blue, and for the opacity if it is there.
import { inflateSync } from 'node:zlib';

/** Four numbers for each pixel: red, green, blue and opacity. */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
/** How many bytes a pixel takes, by kind of PNG: without its opacity, then with it. */
const BYTES: Record<number, number> = { 2: 3, 6: 4 };

export function readPng(file: Uint8Array): Picture {
  const bytes = Buffer.from(file.buffer, file.byteOffset, file.length);
  if (!bytes.subarray(0, 8).equals(SIGNATURE)) throw new Error('not a PNG');
  const head = bytes.subarray(16, 29), width = head.readUInt32BE(0), height = head.readUInt32BE(4);
  const [depth, kind, , , interlaced] = head.subarray(8), pixel = BYTES[kind];
  if (depth !== 8 || !pixel || interlaced) throw new Error(`a PNG of another kind: ${[...head.subarray(8)]}`);

  const parts: Buffer[] = [];
  for (let at = 8; at < bytes.length; at += bytes.readUInt32BE(at) + 12) {
    if (bytes.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(bytes.subarray(at + 8, at + 8 + bytes.readUInt32BE(at)));
  }
  const stride = width * pixel, size = height * (stride + 1);
  // What a file says about its size bounds what it may fill in memory.
  const rows = inflateSync(Buffer.concat(parts), { maxOutputLength: size });
  if (rows.length !== size) throw new Error('a PNG that is cut');

  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  let above = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const start = y * (stride + 1) + 1, row = rows.subarray(start, start + stride);
    unfilter(rows[start - 1], row, above, pixel);
    if (pixel === 4) data.set(row, y * stride);
    else for (let from = 0, to = y * width * 4; from < stride; from += 3, to += 4) {
      data[to] = row[from];
      data[to + 1] = row[from + 1];
      data[to + 2] = row[from + 2];
    }
    above = row;
  }
  return { width, height, data };
}

/** A row is written as differences: from the pixel on its left, from the one above, or from both. */
function unfilter(filter: number, row: Uint8Array, above: Uint8Array, pixel: number): void {
  if (filter === 1) {
    for (let i = pixel; i < row.length; i++) row[i] += row[i - pixel];
  } else if (filter === 2) {
    for (let i = 0; i < row.length; i++) row[i] += above[i];
  } else if (filter === 3) {
    for (let i = 0; i < row.length; i++) row[i] += ((i < pixel ? 0 : row[i - pixel]) + above[i]) >> 1;
  } else if (filter === 4) {
    for (let i = 0; i < pixel; i++) row[i] += above[i];
    for (let i = pixel; i < row.length; i++) {
      const left = row[i - pixel], up = above[i], corner = above[i - pixel];
      const toLeft = Math.abs(up - corner), toUp = Math.abs(left - corner), toCorner = Math.abs(left + up - 2 * corner);
      row[i] += toLeft <= toUp && toLeft <= toCorner ? left : toUp <= toCorner ? up : corner;
    }
  }
}
