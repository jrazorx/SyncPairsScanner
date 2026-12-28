// PROTOTYPE, throwaway. Small pure functions, used by the page, by its Workers and by the Node scripts.

/** One number for a list of numbers. The same list always gives the same one, on the phone and on the PC. */
export function number(list) {
  let h = 0x811c9dc5;
  for (let i = 0; i < list.length; i++) h = Math.imul(h ^ list[i], 16777619);
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** The colours of a made-up picture, that the server draws and that the page can work out by itself. */
export const made = (x, y, channel) => (channel === 0 ? x * 7 + y * 3 : channel === 1 ? x ^ y : (x * y) >> 4) & 255;

/** How far the pixels that a canvas gives are from the right ones. `right` holds RGB bytes, or nothing for the made-up picture. */
export function compare({ width, height, data }, right) {
  const steps = {};
  let changed = 0, most = 0, sum = 0, clear = 0;
  for (let y = 0, i = 0, j = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4, j += 3) {
      let worst = 0;
      for (let c = 0; c < 3; c++) {
        const gap = Math.abs(data[i + c] - (right ? right[j + c] : made(x, y, c)));
        sum += gap;
        if (gap > worst) worst = gap;
      }
      if (data[i + 3] !== 255) clear++;
      if (worst) { changed++; steps[worst] = (steps[worst] ?? 0) + 1; if (worst > most) most = worst; }
    }
  }
  return { pixels: width * height, changed, most, mean: sum / (width * height * 3), clear, steps };
}

/** What was read on a screenshot, short enough to be compared from one device to another. */
export const signature = ({ screen, tiles }) => ({
  tab: screen.tab?.value ?? null, count: screen.count?.value ?? null, missing: screen.missing ?? [],
  tiles: tiles.map((t) => [t.row, t.col, t.read.pair.key, t.read.sure ? 1 : 0, ...Object.entries(t.progress).map(([name, v]) => `${name}=${v.value}${v.reasons.length ? '?' : ''}`)].join(' ')),
});

/** The luma table of the JPEG standard adds up to this. A file whose table adds up to less was compressed less. */
const LUMA = 3685;

/** What the first bytes of a file say about it: what it really is, its size in pixels, its colours. */
export function describe(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), text = (at, n) => String.fromCharCode(...bytes.subarray(at, at + n)), word = (at, most = 40) => { let s = ''; for (let i = at; i < at + most && bytes[i] > 31 && bytes[i] < 127; i++) s += String.fromCharCode(bytes[i]); return s; };
  if (bytes.length < 16) return { kind: 'empty', bytes: bytes.length };
  if (view.getUint32(0) === 0x89504e47) {
    const out = { kind: 'png', width: view.getUint32(16), height: view.getUint32(20), depth: bytes[24], colour: bytes[25], parts: [] };
    for (let at = 8; at + 12 <= bytes.length;) {
      const n = view.getUint32(at), name = text(at + 4, 4);
      if (name === 'IDAT') break;
      out.parts.push(`${name}:${n}${name === 'iCCP' ? `:${word(at + 8)}` : ''}`);
      at += 12 + n;
    }
    return out;
  }
  if (view.getUint16(0) === 0xffd8) {
    const out = { kind: 'jpeg', parts: [], tables: [] };
    for (let at = 2; at + 4 <= bytes.length && bytes[at] === 0xff;) {
      const marker = bytes[at + 1], n = view.getUint16(at + 2), body = at + 4;
      if (marker === 0xda) break;
      if (marker >= 0xe0 && marker <= 0xef) out.parts.push(`APP${marker - 0xe0}:${n}:${word(body)}`);
      if (marker === 0xe2 && word(body) === 'ICC_PROFILE') out.profile = profileName(bytes.subarray(body + 14, body + n - 2));
      if (marker === 0xdb) for (let p = body; p < body + n - 2;) { const wide = bytes[p] >> 4; let sum = 0; for (let i = 0; i < 64; i++) sum += wide ? view.getUint16(p + 1 + 2 * i) : bytes[p + 1 + i]; out.tables.push(sum); p += 1 + 64 * (wide + 1); }
      if (marker >= 0xc0 && marker <= 0xc2) Object.assign(out, { height: view.getUint16(body + 1), width: view.getUint16(body + 3), depth: bytes[body], sampling: Array.from({ length: bytes[body + 5] }, (_, i) => bytes[body + 7 + 3 * i].toString(16)).join(' ') });
      at += 2 + n;
    }
    if (out.tables.length) { const scale = (100 * out.tables[0]) / LUMA; out.quality = Math.round(scale <= 100 ? (200 - scale) / 2 : 5000 / scale); }
    return out;
  }
  if (text(4, 4) === 'ftyp') {
    const out = { kind: text(8, 4), brands: [], width: 0, height: 0 };
    for (let at = 16; at < view.getUint32(0); at += 4) out.brands.push(text(at, 4));
    for (let at = 0; at + 16 < bytes.length; at++) if (bytes[at] === 105 && text(at, 4) === 'ispe' && view.getUint32(at + 8) > out.width) Object.assign(out, { width: view.getUint32(at + 8), height: view.getUint32(at + 12) });
    return out;
  }
  return { kind: 'unknown', start: [...bytes.subarray(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join(' ') };
}

function profileName(icc) {
  const view = new DataView(icc.buffer, icc.byteOffset, icc.byteLength);
  if (icc.length < 132) return 'cut';
  for (let i = 0; i < Math.min(40, view.getUint32(128)); i++) {
    const at = 132 + 12 * i;
    if (at + 12 > icc.length || view.getUint32(at) !== 0x64657363) continue; // 'desc'
    const from = view.getUint32(at + 4), length = view.getUint32(at + 8);
    return String.fromCharCode(...icc.subarray(from + 8, from + length)).replace(/[^\x20-\x7e]/g, '').replace(/^.*enUS/, '').trim();
  }
  return 'no name';
}
