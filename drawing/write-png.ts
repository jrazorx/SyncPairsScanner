// Turns a picture into the bytes of a PNG file, as a phone would give it: red, green and blue, 8 bits each.
import { crc32, deflateSync } from 'node:zlib';
import type { Picture } from '../src/engine/index.ts';

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

export function writePng({ width, height, data }: Picture): Buffer {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2], 8); // 8 bits, and 2 for red, green and blue

  // Each line starts with the number of its filter: 0, none.
  const across = 1 + width * 3, lines = Buffer.alloc(across * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4, to = y * across + 1 + x * 3;
      lines[to] = data[from];
      lines[to + 1] = data[from + 1];
      lines[to + 2] = data[from + 2];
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
