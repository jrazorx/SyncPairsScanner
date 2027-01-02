// Turns a picture into the bytes of a PNG file, as a phone would give it: red, green and blue, 8 bits each, or 16 as an
// iPhone does for an HDR screenshot.
import { crc32, deflateSync } from 'node:zlib';
import type { Picture } from '../src/engine/index.ts';

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

export function writePng({ width, height, data }: Picture, bits: 8 | 16 = 8): Buffer {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([bits, 2], 8); // 2 for red, green and blue

  // Each line starts with the number of its filter: 0, none.
  // On 16 bits, a colour is written twice: 0xABAB is as bright there as 0xAB on 8 bits.
  const times = bits / 8, lines = Buffer.alloc((1 + width * 3 * times) * height);
  for (let y = 0, from = 0, to = 0; y < height; y++) {
    to++;
    for (let x = 0; x < width; x++, from += 4) {
      for (let i = 0; i < times; i++) lines[to++] = data[from];
      for (let i = 0; i < times; i++) lines[to++] = data[from + 1];
      for (let i = 0; i < times; i++) lines[to++] = data[from + 2];
    }
  }
  return Buffer.concat([
    Buffer.from(SIGNATURE),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(lines, { level: 1 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]), length = Buffer.alloc(4), check = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, check]);
}
