// PROTOTYPE, throwaway. Real screenshots made harder to read, as another screen, a messaging app or a private tab would.
import { spawnSync } from 'node:child_process';

/** Resized and compressed by ffmpeg. */
function resave(shot, { width = shot.width, quality }) {
  const height = Math.round((shot.height * width) / shot.width), raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba'];
  const run = (args, input) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { input, maxBuffer: 1 << 28 }); if (r.status) throw new Error(r.stderr.toString()); return r.stdout; };
  let data = run([...raw, '-s', `${shot.width}x${shot.height}`, '-i', '-', '-vf', `scale=${width}:${height}:flags=${width < shot.width ? 'area' : 'bicubic'}`, ...(quality ? ['-q:v', String(quality), '-pix_fmt', 'yuvj420p', '-f', 'mjpeg', '-'] : [...raw, '-'])], shot.data);
  const bytes = data.length; if (quality) data = run(['-f', 'mjpeg', '-i', '-', ...raw, '-'], data);
  return { width, height, bytes, data: new Uint8ClampedArray(data) };
}
/** Each new pixel is the mean of the pixels it covers: the way of issue 14, where the open tab was lost. */
function smaller(p, w) {
  const f = p.width / w, h = Math.round(p.height / f), data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, t = 0;
    for (let py = Math.floor(y * f); py < Math.min(p.height, Math.ceil((y + 1) * f)); py++) { const wy = Math.min(py + 1, (y + 1) * f) - Math.max(py, y * f); for (let px = Math.floor(x * f); px < Math.min(p.width, Math.ceil((x + 1) * f)); px++) { const q = wy * (Math.min(px + 1, (x + 1) * f) - Math.max(px, x * f)), s = (py * p.width + px) * 4; r += q * p.data[s]; g += q * p.data[s + 1]; b += q * p.data[s + 2]; t += q; } }
    data.set([r / t, g / t, b / t, 255], (y * w + x) * 4);
  }
  return { width: w, height: h, data };
}
/** `mean=640`, `width=640`, `quality=14`, `noise=3`, joined with a comma. */
export function change(picture, text) {
  const o = Object.fromEntries(text.split(',').map((x) => x.split('=').map((v, i) => (i ? +v : v))));
  const out = o.mean ? smaller(picture, o.mean) : o.width || o.quality ? resave(picture, o) : { ...picture, data: new Uint8ClampedArray(picture.data) };
  if (o.noise) safariNoise(out, o.noise);
  return out;
}

// Safari's change of colours in a private tab: copied from prototype/pick-on-iphone, where it was compared with a real iPhone.
function hash(salt, colour) {
  let h = Math.imul(salt ^ colour, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca77);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae3d);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Changes `data` in place, pixel after pixel: a pixel is compared with neighbours of which half have already changed. */
export function safariNoise({ width, height, data }, salt) {
  const words = new Int32Array(data.buffer, data.byteOffset, data.length >> 2), low = [0, 0, 0, 0], high = [0, 0, 0, 0], tight = [0, 0, 0, 0];
  const gap = (a, b, c) => Math.abs(data[a + c] - data[b + c]);
  const near = (a, b) => gap(a, b, 0) <= 8 && gap(a, b, 1) <= 8 && gap(a, b, 2) <= 8 && gap(a, b, 3) <= 8;
  const shift = (at, by, from, to) => {
    const value = data[at];
    if (value > to) to = 255;
    if (value < from) from = 0;
    if (value + by > to) by = to - value;
    else if (value + by < from) by = from - value;
    data[at] = value + by;
  };
  for (let y = 0, p = 0; y < height; y++) {
    for (let x = 0; x < width; x++, p++) {
      const side = x === 0 || x === width - 1, end = y === 0 || y === height - 1, colour = words[p], i = p * 4;
      if (!data[i + 3]) continue;
      // Nothing around differs: the pixel stays as it is
      if (!side && !end && words[p - 1] === colour && words[p + 1] === colour && words[p - width] === colour && words[p + width] === colour && words[p - width - 1] === colour && words[p + width + 1] === colour && words[p - width + 1] === colour && words[p + width - 1] === colour) continue;
      let bounds = 0; // 0: none found, 1: the pixel itself, 2: two neighbours
      if (!(side && end)) {
        tight.fill(255);
        const steps = end ? [1] : side ? [width] : [1, width, width + 1, width - 1];
        for (const step of steps) {
          const a = i - step * 4, b = i + step * 4;
          if (!near(i, a) && !near(i, b)) continue;
          let flat = true, tighter = true;
          for (let c = 0; c < 4; c++) { const across = gap(a, b, c); if (across > 1 || gap(a, i, c) > 1 || gap(i, b, c) > 1) flat = false; if (across >= tight[c]) tighter = false; }
          if (flat) tight.fill(0);
          else if (tighter) for (let c = 0; c < 4; c++) tight[c] = gap(a, b, c);
          else continue;
          if (!tight[0] && !tight[1] && !tight[2] && !tight[3]) bounds = 1;
          else { bounds = 2; for (let c = 0; c < 4; c++) { low[c] = data[a + c]; high[c] = data[b + c]; } }
        }
      }
      if (bounds === 1) continue;
      let most = 3;
      if (!bounds) { low.fill(0); high.fill(255); } else if (low.some((v, c) => v !== high[c]) && low.some((v) => v !== 0) && high.some((v) => v !== 255)) {
        most = 1;
        for (let c = 0; c < 4; c++) {
          const a = low[c], b = data[i + c], d = high[c];
          let from = b, to = b;
          if (a <= d) { if (a === b || b === d) { /* the pixel itself */ } else if (a <= b && b <= d) { from = a; to = d; } else if (b <= a) { from = b; to = a; } else { from = d; to = b; } } else if (d <= b && b <= a) { from = d; to = a; } else if (b < d) { from = b; to = d; } else { from = a; to = b; }
          low[c] = from;
          high[c] = to;
        }
      }
      const by = Math.floor((hash(salt, colour) * 2 * most) / 4294967295) - most;
      if (!by) continue;
      if (data[i] || data[i + 1] || data[i + 2]) for (let c = 0; c < 3; c++) shift(i + c, by, low[c], high[c]);
      shift(i + 3, by, low[3], high[3]);
    }
  }
}
