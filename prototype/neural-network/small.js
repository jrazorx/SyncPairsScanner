// PROTOTYPE, throwaway. Runs the small network made for this game in plain JavaScript, with no library.
/** One layer: 3 by 3, every second place, edges filled with zeros, then nothing below zero. Planes one after the other. */
function conv({ weights, bias, from, to }, x, side) {
  const half = side >> 1, out = new Float32Array(to * half * half), w = side + 2, pad = new Float32Array(from * w * w);
  for (let c = 0; c < from; c++) for (let y = 0; y < side; y++) pad.set(x.subarray((c * side + y) * side, (c * side + y + 1) * side), (c * w + y + 1) * w + 1);
  for (let o = 0; o < to; o++) {
    const at = o * half * half;
    for (let c = 0; c < from; c++) {
      const k = (o * from + c) * 9, a = weights[k], b = weights[k + 1], d = weights[k + 2], e = weights[k + 3], f = weights[k + 4], g = weights[k + 5], h = weights[k + 6], i = weights[k + 7], j = weights[k + 8];
      for (let y = 0; y < half; y++) for (let x_ = 0, p = (c * w + y * 2) * w, q = p + w, r = q + w, t = at + y * half; x_ < half; x_++, p += 2, q += 2, r += 2, t++)
        out[t] += a * pad[p] + b * pad[p + 1] + d * pad[p + 2] + e * pad[q] + f * pad[q + 1] + g * pad[q + 2] + h * pad[r] + i * pad[r + 1] + j * pad[r + 2];
    }
    for (let t = at; t < at + half * half; t++) out[t] = Math.max(0, out[t] + bias[o]);
  }
  return out;
}
/** `net`: { side, layers, head: { weights, bias, out } }. Gives a list of numbers of length 1. */
export function run(net, x) {
  let side = net.side; for (const l of net.layers) { x = conv(l, x, side); side >>= 1; }
  const { weights, bias, out } = net.head, z = new Float32Array(out); let sum = 0;
  for (let o = 0; o < out; o++) { let v = bias[o]; for (let i = 0, k = o * x.length; i < x.length; i++, k++) v += weights[k] * x[i]; z[o] = v; sum += v * v; }
  for (let o = 0; o < out; o++) z[o] /= Math.sqrt(sum); return z;
}
