// PROTOTYPE, throwaway. Reads and writes PNG files in Node, so that measurements can run without a browser.
//
// The browser decodes the screenshots itself. It also converts their colours: a Samsung screenshot carries a
// "Display P3" profile, and a canvas gives sRGB values back. decodePng does the same conversion, otherwise the
// colours would not be the game's.
import { deflateSync, inflateSync } from 'node:zlib';

/** @returns {{ width: number, height: number, data: Uint8ClampedArray, profile: string }} RGBA pixels, in sRGB */
export function decodePng(file, { convertProfile = true } = {}) {
  let offset = 8;
  let header;
  let palette;
  let transparency;
  let profile = 'none';
  const parts = [];
  while (offset < file.length) {
    const length = file.readUInt32BE(offset);
    const type = file.toString('latin1', offset + 4, offset + 8);
    const body = file.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      header = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8], color: body[9], interlace: body[12] };
    } else if (type === 'PLTE') palette = body;
    else if (type === 'tRNS') transparency = body;
    else if (type === 'IDAT') parts.push(body);
    else if (type === 'iCCP') profile = profileName(inflateSync(body.subarray(body.indexOf(0) + 2)));
    else if (type === 'IEND') break;
    offset += 12 + length;
  }
  if (header.interlace || header.depth !== 8) throw new Error(`unsupported PNG: ${JSON.stringify(header)}`);

  const { width, height, color } = header;
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[color];
  const stride = width * channels;
  const raw = inflateSync(Buffer.concat(parts));
  const lines = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x];
      const left = x >= channels ? lines[y * stride + x - channels] : 0;
      const up = y ? lines[(y - 1) * stride + x] : 0;
      const corner = y && x >= channels ? lines[(y - 1) * stride + x - channels] : 0;
      let add = 0;
      if (filter === 1) add = left;
      else if (filter === 2) add = up;
      else if (filter === 3) add = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const a = Math.abs(p - left);
        const b = Math.abs(p - up);
        const c = Math.abs(p - corner);
        add = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      lines[y * stride + x] = value + add;
    }
  }

  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const s = i * channels;
    let r;
    let g;
    let b;
    let a = 255;
    if (color === 3) {
      const p = lines[s];
      [r, g, b] = [palette[p * 3], palette[p * 3 + 1], palette[p * 3 + 2]];
      if (transparency && p < transparency.length) a = transparency[p];
    } else if (channels < 3) {
      r = g = b = lines[s];
      if (channels === 2) a = lines[s + 1];
    } else {
      [r, g, b] = [lines[s], lines[s + 1], lines[s + 2]];
      if (channels === 4) a = lines[s + 3];
    }
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = a;
  }
  if (convertProfile && /P3/.test(profile)) displayP3ToSrgb(data);
  return { width, height, data, profile };
}

function profileName(icc) {
  const count = icc.readUInt32BE(128);
  for (let i = 0; i < count; i++) {
    const at = 132 + 12 * i;
    if (icc.toString('latin1', at, at + 4) !== 'desc') continue;
    const offset = icc.readUInt32BE(at + 4);
    return icc.subarray(offset, offset + icc.readUInt32BE(at + 8)).toString('latin1').replace(/[^\x20-\x7e]/g, '');
  }
  return 'unnamed';
}

/** Linear Display P3 to linear sRGB: both use the D65 white point and the same transfer curve. */
function displayP3ToSrgb(data) {
  const toLinear = new Float64Array(256);
  for (let v = 0; v < 256; v++) toLinear[v] = v <= 10.31475 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4;
  const encode = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  const steps = 4096;
  const table = new Uint8ClampedArray(steps + 1);
  for (let i = 0; i <= steps; i++) table[i] = Math.round(encode(i / steps));
  const code = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : v < 0.02 ? Math.round(encode(v)) : table[Math.round(v * steps)]);
  for (let i = 0; i < data.length; i += 4) {
    const r = toLinear[data[i]];
    const g = toLinear[data[i + 1]];
    const b = toLinear[data[i + 2]];
    data[i] = code(1.2249401 * r - 0.2249404 * g);
    data[i + 1] = code(-0.0420569 * r + 1.0420571 * g);
    data[i + 2] = code(-0.0196376 * r - 0.0786361 * g + 1.0982735 * b);
  }
}

/** Writes RGBA pixels as a PNG file. */
export function encodePng({ width, height, data }) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(data.buffer, data.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const chunk = (type, body) => {
    const out = Buffer.alloc(12 + body.length);
    out.writeUInt32BE(body.length, 0);
    out.write(type, 4, 'latin1');
    body.copy(out, 8);
    out.writeUInt32BE(crc(out.subarray(4, 8 + body.length)), 8 + body.length);
    return out;
  };
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const CRC = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
function crc(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
