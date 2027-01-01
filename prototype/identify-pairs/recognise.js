// PROTOTYPE, throwaway. The part worth keeping: pixels in, readings out. No DOM, no file, no network.
//
// A picture is { width, height, data } with RGBA bytes in sRGB, as a canvas gives them.
// Lengths inside a tile are written in pixels of the first phone measured, where two columns of tiles are
// CELL px apart. `scale` converts them to the screenshot at hand.

export const CELL = 155.3;

/** Where the game draws each picture, measured from the corner of the tile's cell. */
export const PLACES = {
  trainer: { side: 144, dx: 0.2, dy: -2.3 },
  circle: { side: 50.4, dx: 81.2, dy: 78.5 },
  pentagon: { side: 63.6, dx: 70.7, dy: 71.8 },
};

/**
 * The part of the tile that is compared, as a grid of `cols` by `rows` samples over a rectangle, and the samples
 * that no star, icon, mark or band ever covers.
 */
export const AREAS = {
  trainer: {
    place: 'trainer', x: 13, y: 26, width: 112, height: 88, cols: 28, rows: 22,
    visible: (u, v) =>
      (v > 45 || u > 80) && // stars
      !(u < 39 && v < 64) && // role
      !(u < 30 && v < 95) && // medal
      !(u < 13 + (v - 78) && v > 92) && // hexagon
      !(u > 80 && v < 76) && // move types: up to three icons, on two columns
      Math.hypot(u - 106, v - 104.5) > 36, // Pokemon frame
  },
  circle: {
    place: 'circle', x: 82, y: 80, width: 48, height: 36, cols: 16, rows: 12,
    visible: (u, v) => Math.hypot(u - 106.3, v - 103.7) < 23,
  },
  pentagon: {
    place: 'pentagon', x: 77, y: 82, width: 56, height: 34, cols: 19, rows: 11,
    visible: (u, v) => v > 84 + Math.abs(u - 105) * 0.55 && u > 79 && u < 126,
  },
  role: { x: 6, y: 40, width: 32, height: 24, cols: 16, rows: 12, visible: () => true },
};

/** The ring around the Pokemon, in the colour of the pair's type. Its lower part can be under the band. */
const RING = { u: 106.3, v: 103.7, radius: 28.2, from: -200, to: 20, points: 23 };

/**
 * Average colour of each cell of a `cols` by `rows` grid laid over a rectangle of the picture. Every pixel counts
 * for the share of it that lies in the cell, so a position between two pixels is fine.
 * Writes r, g, b per cell into `out`, and the opacity into `alpha` when it is given.
 */
export function sampleGrid(picture, x, y, width, height, cols, rows, out, alpha) {
  const { data, width: W, height: H } = picture;
  const stepX = width / cols;
  const stepY = height / rows;
  for (let row = 0; row < rows; row++) {
    const top = y + row * stepY;
    const bottom = top + stepY;
    const y0 = Math.floor(top);
    const y1 = Math.ceil(bottom);
    for (let col = 0; col < cols; col++) {
      const left = x + col * stepX;
      const right = left + stepX;
      const x0 = Math.floor(left);
      const x1 = Math.ceil(right);
      let r = 0, g = 0, b = 0, a = 0, total = 0;
      for (let py = y0; py < y1; py++) {
        const wy = Math.min(py + 1, bottom) - Math.max(py, top);
        for (let px = x0; px < x1; px++) {
          const w = wy * (Math.min(px + 1, right) - Math.max(px, left));
          total += w;
          if (px < 0 || py < 0 || px >= W || py >= H) continue;
          const s = (py * W + px) * 4;
          const wa = w * data[s + 3];
          r += wa * data[s];
          g += wa * data[s + 1];
          b += wa * data[s + 2];
          a += wa;
        }
      }
      const at = row * cols + col;
      if (a > 0) {
        out[at * 3] = r / a;
        out[at * 3 + 1] = g / a;
        out[at * 3 + 2] = b / a;
      }
      if (alpha) alpha[at] = a / total / 255;
    }
  }
}

/** The cells of an area's grid that no star, icon, mark or band ever covers. */
export function visibleCells(area) {
  if (area.cells) return area.cells;
  const cells = [];
  for (let row = 0; row < area.rows; row++)
    for (let col = 0; col < area.cols; col++)
      if (area.visible(area.x + ((col + 0.5) * area.width) / area.cols, area.y + ((row + 0.5) * area.height) / area.rows))
        cells.push(row * area.cols + col);
  const every = Number(globalThis.process?.env.SPARSE ?? 5), step = { 1: 0, 2: 1, 3: 1, 4: 2, 5: 2, 6: 2, 7: 3, 8: 3 }[every];
  const kept = area.place && every > 1 ? cells.filter((cell) => ((cell % area.cols) + step * Math.floor(cell / area.cols)) % every === 0) : cells;
  return (area.cells = Uint16Array.from(kept));
}

const keep = (grid, cells) => {
  const out = new Float32Array(cells.length * 3);
  cells.forEach((cell, i) => { out[i * 3] = grid[cell * 3]; out[i * 3 + 1] = grid[cell * 3 + 1]; out[i * 3 + 2] = grid[cell * 3 + 2]; });
  return out;
};

/** Samples a reference image as if the game had drawn it on a tile. */
export function sampleReference(picture, area) {
  const place = PLACES[area.place], k = picture.width / place.side;
  const rgb = new Float32Array(area.cols * area.rows * 3), alpha = new Float32Array(area.cols * area.rows);
  sampleGrid(picture, (area.x - place.dx) * k, (area.y - place.dy) * k, area.width * k, area.height * k, area.cols, area.rows, rgb, alpha);
  const cells = visibleCells(area);
  return { rgb: keep(rgb, cells), opaque: Uint8Array.from(cells, (cell) => (alpha[cell] >= 0.98 ? 1 : 0)) };
}

/** Samples an area of the tile whose cell starts at (x, y): only the cells that are compared. A screenshot is opaque. */
export function sampleTile(picture, x, y, scale, area) {
  const cells = visibleCells(area), out = new Float32Array(cells.length * 3), { width: W, height: H, data } = picture;
  const left = x + area.x * scale, top = y + area.y * scale, stepX = (area.width * scale) / area.cols, stepY = (area.height * scale) / area.rows;
  for (let i = 0; i < cells.length; i++) {
    const col = cells[i] % area.cols, row = (cells[i] - col) / area.cols;
    const x0 = left + col * stepX, x1 = x0 + stepX, y0 = top + row * stepY, y1 = y0 + stepY;
    let red = 0, green = 0, blue = 0, total = 0;
    for (let py = Math.max(0, Math.floor(y0)), end = Math.min(H, Math.ceil(y1)); py < end; py++) {
      const wy = Math.min(py + 1, y1) - Math.max(py, y0);
      for (let px = Math.max(0, Math.floor(x0)), last = Math.min(W, Math.ceil(x1)), s = (py * W + px) * 4; px < last; px++, s += 4) {
        const w = wy * (Math.min(px + 1, x1) - Math.max(px, x0));
        red += w * data[s]; green += w * data[s + 1]; blue += w * data[s + 2]; total += w;
      }
    }
    if (total) { out[i * 3] = red / total; out[i * 3 + 1] = green / total; out[i * 3 + 2] = blue / total; }
  }
  return out;
}

/** The usual colour of the ring: the median of points spread over the part that no band covers. */
export function ringColour(picture, x, y, scale) {
  const points = [[], [], []];
  for (let i = 0; i < RING.points; i++) {
    const angle = ((RING.from + ((RING.to - RING.from) * i) / (RING.points - 1)) * Math.PI) / 180;
    const px = Math.round(x + (RING.u + RING.radius * Math.cos(angle)) * scale - 0.5);
    const py = Math.round(y + (RING.v + RING.radius * Math.sin(angle)) * scale - 0.5);
    if (px < 0 || py < 0 || px >= picture.width || py >= picture.height) continue;
    for (let c = 0; c < 3; c++) points[c].push(picture.data[(py * picture.width + px) * 4 + c]);
  }
  return points.map((list) => list.sort((a, b) => a - b)[list.length >> 1] ?? 0);
}

/**
 * Prepares reference images for quick comparison. `rgb` and `opaque` hold the visible samples only, one reference
 * after the other. Samples where the picture is transparent count for nothing: the game's background shows there.
 */
export function prepare(count, size, rgb, opaque) {
  const weights = new Float32Array(count * size * 3); // centred and normalised, so that a sum of products is the score
  const masks = new Float32Array(count * size);
  const used = new Uint16Array(count);
  const energy = new Float32Array(count), means = new Float32Array(count);
  for (let index = 0; index < count; index++) {
    const at = index * size;
    let n = 0, sum = 0;
    for (let i = at; i < at + size; i++) {
      if (!opaque[i]) continue;
      n++;
      sum += rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2];
    }
    used[index] = n;
    if (!n) continue;
    const mean = (means[index] = sum / (n * 3));
    let e = 0;
    for (let i = at; i < at + size; i++) if (opaque[i]) for (let c = 0; c < 3; c++) e += (rgb[i * 3 + c] - mean) ** 2;
    energy[index] = Math.sqrt(e) || 1;
    for (let i = at; i < at + size; i++) {
      if (!opaque[i]) continue;
      masks[i] = 1;
      for (let c = 0; c < 3; c++) weights[i * 3 + c] = (rgb[i * 3 + c] - mean) / energy[index];
    }
  }
  return { count, size, weights, masks, used, energy, means };
}

/**
 * Normalised correlation of one tile with every reference: 1 means the same picture, whatever its brightness.
 * `gaps`, when given, receives what is left once brightness and contrast are matched: the usual difference per
 * sample, in levels from 0 to 255 at the brightness of the reference.
 * The smallest references, with too few opaque samples to prove anything, get -1.
 * `only` lists the references to compare. The others get -1 too.
 */
export function correlate(tile, set, scores = new Float32Array(set.count), gaps, only) {
  const { count, size, weights, masks, used, energy } = set;
  const sums = new Float32Array(size), squares = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const r = tile[i * 3], g = tile[i * 3 + 1], b = tile[i * 3 + 2];
    sums[i] = r + g + b;
    squares[i] = r * r + g * g + b * b;
  }
  if (only) { scores.fill(-1); if (gaps) gaps.fill(255); }
  for (let k = 0, end = only ? only.length : count; k < end; k++) {
    const index = only ? only[k] : k, at = index * size;
    const n = used[index] * 3;
    if (n < size * 0.6) { scores[index] = -1; if (gaps) gaps[index] = 255; continue; }
    let dot = 0, sum = 0, square = 0;
    for (let i = 0, t = 0, w = at * 3; i < size; i++, t += 3, w += 3) {
      const m = masks[at + i];
      dot += tile[t] * weights[w] + tile[t + 1] * weights[w + 1] + tile[t + 2] * weights[w + 2];
      sum += m * sums[i];
      square += m * squares[i];
    }
    const spread = square - (sum * sum) / n;
    scores[index] = spread > n ? dot / Math.sqrt(spread) : -1;
    // dot / energy is the brightness of the tile compared with the reference: about 1, or 0.5 when dimmed.
    if (gaps) gaps[index] = dot > 0 ? Math.min(255, (Math.sqrt(Math.max(0, spread - dot * dot) / n) * energy[index]) / dot) : 255;
  }
  return scores;
}

// ---------------------------------------------------------------- Finding the tiles

export const COLUMNS = 4;

/** The edge map of a tile: CELLS by CELLS cells, over one whole pitch, starting a little above and left of the tile. */
export const EDGE = { cells: 26, x: -7, y: -9 };

/** Brightness of the picture at about `width` px wide, and how strong its edges are. */
export function edgeMap(picture, width = 360) {
  const W = Math.min(width, picture.width);
  const factor = picture.width / W;
  const H = Math.floor(picture.height / factor);
  const light = new Float32Array(W * H);
  const { data } = picture;
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y * factor), y1 = Math.max(y0 + 1, Math.floor((y + 1) * factor));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * factor), x1 = Math.max(x0 + 1, Math.floor((x + 1) * factor));
      let sum = 0;
      for (let py = y0; py < y1; py++)
        for (let px = x0; px < x1; px++) {
          const s = (py * picture.width + px) * 4;
          sum += data[s] * 0.3 + data[s + 1] * 0.59 + data[s + 2] * 0.11;
        }
      light[y * W + x] = sum / ((y1 - y0) * (x1 - x0));
    }
  }
  const edges = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      // Strong edges are capped, so that a few of them do not outweigh the layout.
      edges[i] = Math.min(60, Math.abs(light[i + 1] - light[i - 1])) + Math.min(60, Math.abs(light[i + W] - light[i - W]));
    }
  // Summed-area table: the total of any rectangle in four reads.
  const sums = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let line = 0;
    for (let x = 0; x < W; x++) {
      line += edges[y * W + x];
      sums[(y + 1) * (W + 1) + x + 1] = sums[y * (W + 1) + x + 1] + line;
    }
  }
  return { width: W, height: H, factor, sums };
}

/** Total of the edges above and left of a point, which may fall between two pixels. */
function total(map, x, y) {
  x = Math.max(0, Math.min(map.width - 0.001, x));
  y = Math.max(0, Math.min(map.height - 0.001, y));
  const ix = x | 0, iy = y | 0, fx = x - ix, fy = y - iy, w = map.width + 1, i = iy * w + ix;
  const s = map.sums;
  return (s[i] * (1 - fx) + s[i + 1] * fx) * (1 - fy) + (s[i + w] * (1 - fx) + s[i + w + 1] * fx) * fy;
}

/** Adds to `out` the edge map of the tile whose cell starts at (x, y), in pixels of the reduced picture. */
export function addTileEdges(map, x, y, pitch, out, cells = EDGE.cells) {
  const step = pitch / cells, left = x + (EDGE.x / CELL) * pitch, top = y + (EDGE.y / CELL) * pitch;
  const n = cells + 1;
  const corners = (addTileEdges.corners ??= new Float64Array((EDGE.cells + 1) ** 2));
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) corners[row * n + col] = total(map, left + col * step, top + row * step);
  for (let row = 0; row < cells; row++)
    for (let col = 0; col < cells; col++) {
      const i = row * n + col;
      out[row * cells + col] += (corners[i + n + 1] - corners[i + n] - corners[i + 1] + corners[i]) / (step * step);
    }
  return out;
}

export function similarity(a, b, from = 0, to = a.length) {
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
  const n = to - from;
  for (let i = from; i < to; i++) { sa += a[i]; sb += b[i]; saa += a[i] * a[i]; sbb += b[i] * b[i]; sab += a[i] * b[i]; }
  const va = saa - (sa * sa) / n, vb = sbb - (sb * sb) / n;
  return va > 1e-3 && vb > 1e-3 ? (sab - (sa * sb) / n) / Math.sqrt(va * vb) : 0;
}

/** Four evenly spaced columns: full of edges inside the tiles, nearly none between them. */
function findColumns(map, y0, y1) {
  const profile = new Float64Array(map.width + 1);
  for (let x = 0; x <= map.width; x++) profile[x] = total(map, x, y1) - total(map, x, y0);
  const at = (x) => { const i = Math.min(map.width - 1, x | 0); return profile[i] + (profile[i + 1] - profile[i]) * (x - i); };
  const mean = (a, b) => (at(b) - at(a)) / (b - a);
  let best = { score: -Infinity };
  const test = (pitch, left) => {
    if (left - pitch * 0.08 < 0 || left + pitch * (COLUMNS - 0.02) > map.width) return;
    let inside = 0, between = 0;
    for (let c = 0; c < COLUMNS; c++) inside += mean(left + (c + 0.04) * pitch, left + (c + 0.86) * pitch);
    for (let c = 0; c <= COLUMNS; c++) between += mean(left + (c - 0.08) * pitch, left + (c - 0.02) * pitch);
    const score = inside / COLUMNS - between / (COLUMNS + 1);
    if (score > best.score) best = { score, pitch, left };
  };
  for (let pitch = map.width * 0.12; pitch <= map.width * 0.25; pitch += 0.5)
    for (let left = pitch * 0.08; left < map.width - pitch * 3.9; left += 1) test(pitch, left);
  const { pitch: p, left: l } = best;
  for (let pitch = p - 0.6; pitch <= p + 0.6; pitch += 0.1) for (let left = l - 1.2; left <= l + 1.2; left += 0.2) test(pitch, left);
  return best;
}

/** The layout with cells twice as large, for a first quick search. */
function half(layout) {
  const n = EDGE.cells / 2, out = new Float32Array(n * n);
  for (let i = 0; i < layout.length; i++) out[((i / EDGE.cells) >> 1) * n + ((i % EDGE.cells) >> 1)] += layout[i] / 4;
  return out;
}

/** The height at which rows start, from 0 to one pitch: the one where rows of tiles look most like the layout. */
function findTop(map, { pitch, left }, layout) {
  const small = half(layout), cells = EDGE.cells / 2, sum = new Float32Array(cells * cells);
  const heights = [];
  const step = 2;
  for (let y = 0; y + pitch * 0.9 < map.height; y += step) {
    sum.fill(0);
    for (let col = 0; col < COLUMNS; col++) addTileEdges(map, left + col * pitch, y, pitch, sum, cells);
    heights.push(similarity(sum, small));
  }
  const at = (y) => { const i = y / step, a = i | 0; return a + 1 >= heights.length ? 0 : heights[a] + (heights[a + 1] - heights[a]) * (i - a); };
  let best = { score: 0, top: 0 };
  for (let top = 0; top < pitch; top += 0.5) {
    let score = 0;
    for (let y = top; y < map.height - pitch * 0.9; y += pitch) score += Math.max(0, at(y) - 0.3);
    if (score > best.score) best = { score, top };
  }
  return best.top;
}

/** Every cell of the grid, and how well its top half and its bottom half look like a tile. */
function cellsOf(map, { pitch, left, top }, layout) {
  const edges = new Float32Array(EDGE.cells ** 2), middle = (EDGE.cells / 2) * EDGE.cells, cells = [];
  for (let row = 0, y = top; y < map.height - pitch * 0.85; row++, y += pitch)
    for (let col = 0; col < COLUMNS; col++) {
      edges.fill(0);
      addTileEdges(map, left + col * pitch, y, pitch, edges);
      cells.push({ row, col, x: left + col * pitch, y, upper: similarity(edges, layout, 0, middle), lower: similarity(edges, layout, middle) });
    }
  return cells;
}

/** A cut tile looks right on one side only, so both halves must fit. */
export const isTile = (cell) => cell.upper > 0.4 && cell.lower > 0.4;
/** Once the grid is known. A tile that glows looks less like the others, and an empty place stays under 0. */
export const maybeTile = (cell) => cell.upper > 0.2 && cell.lower > 0.2;

/** Slides and stretches the grid until the average of its tiles fits the layout best. */
function settle(map, grid, layout) {
  const cells = cellsOf(map, grid, layout).filter(isTile);
  if (!cells.length) return grid;
  const sum = new Float32Array(EDGE.cells ** 2);
  const middleRow = (Math.min(...cells.map((c) => c.row)) + Math.max(...cells.map((c) => c.row))) / 2;
  const fit = ({ pitch, left, top }) => {
    sum.fill(0);
    for (const { row, col } of cells) addTileEdges(map, left + col * pitch, top + row * pitch, pitch, sum);
    return similarity(sum, layout);
  };
  let best = { ...grid }, score = fit(best);
  for (let step = 1.6; step >= 0.1; step /= 2)
    for (let again = true; again; ) {
      again = false;
      // The pitch is stretched around the middle of the tiles, so that the three moves do not undo each other.
      for (const [dx, dy, dp] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 0.3], [0, 0, -0.3]]) {
        const p = best.pitch + dp * step;
        const next = { pitch: p, left: best.left + dx * step - 1.5 * dp * step, top: best.top + dy * step - middleRow * dp * step };
        const s = fit(next);
        if (s > score + 1e-5) { best = next; score = s; again = true; }
      }
    }
  return best;
}

/**
 * Finds the grid, then the tiles on it. `layout` is the average edge map of a tile, made from known tiles.
 * Returns positions in pixels of the picture.
 */
export function findTiles(picture, layout) {
  const map = edgeMap(picture);
  let columns = findColumns(map, 0, map.height);
  let top = findTop(map, columns, layout);
  const first = cellsOf(map, { ...columns, top }, layout).filter(isTile);
  if (first.length) {
    // The columns again, on the rows of tiles only: the rest of the screen no longer counts.
    columns = findColumns(map, Math.min(...first.map((c) => c.y)), Math.max(...first.map((c) => c.y)) + columns.pitch * 0.9);
    top = findTop(map, columns, layout);
  }
  const grid = settle(map, { pitch: columns.pitch, left: columns.left, top }, layout);
  const f = map.factor;
  const cells = cellsOf(map, grid, layout).map((c) => ({ ...c, x: c.x * f, y: c.y * f }));
  return { pitch: grid.pitch * f, left: grid.left * f, top: grid.top * f, cells, tiles: cells.filter(maybeTile) };
}

// ---------------------------------------------------------------- The reference file

/** One small file for everything: a header in JSON, then the samples of the pictures. */
export function packReference(header, blocks) {
  const text = new TextEncoder().encode(JSON.stringify({ ...header, blocks: blocks.map((b) => ({ name: b.name, bytes: b.bytes.length })) }));
  const out = new Uint8Array(4 + text.length + blocks.reduce((sum, b) => sum + b.bytes.length, 0));
  new DataView(out.buffer).setUint32(0, text.length);
  out.set(text, 4);
  let at = 4 + text.length;
  for (const b of blocks) { out.set(b.bytes, at); at += b.bytes.length; }
  return out;
}

export function loadReference(buffer) {
  const bytes = new Uint8Array(buffer);
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)));
  const blocks = {};
  let at = 4 + length;
  for (const b of header.blocks) { blocks[b.name] = bytes.subarray(at, at + b.bytes); at += b.bytes; }
  const set = (name) => {
    const size = visibleCells(AREAS[name === 'roles' ? 'role' : name]).length;
    const rgb = blocks[name], opaque = blocks[name + 'Opaque'];
    return prepare(opaque.length / size, size, rgb, opaque);
  };
  const trainer = set('trainer');
  return {
    pairs: header.pairs,
    layout: Float32Array.from(header.layout),
    trainer,
    avatarSamples: alwaysOpaque(trainer),
    circle: set('circle'),
    pentagon: set('pentagon'),
    /** The pentagon set only holds the pictures of the pairs that may have that frame. */
    pentagonOf: new Map(header.pentagonPictures.map((picture, i) => [picture, i])),
    role: header.roles ? set('roles') : null,
    roles: header.roles,
    types: header.types,
    extra: header.extra ? new Map(header.extra.map((e) => [`${e.pictures[0]},${e.pictures[1]}`, { cells: Uint16Array.from(e.cells), a: e.a, b: e.b }])) : null,
  };
}

/**
 * The samples where nearly every trainer stands. Around them the background shows, and it changes from tile to tile:
 * grey, gold or rainbow, after the pair's rarity.
 */
function alwaysOpaque({ count, size, masks }, share = 0.95) {
  const out = [];
  for (let i = 0; i < size; i++) {
    let n = 0;
    for (let index = 0; index < count; index++) n += masks[index * size + i];
    if (n >= share * count) out.push(i);
  }
  return out;
}

// ---------------------------------------------------------------- Reading a screenshot

const argMax = (list) => { let best = 0; for (let i = 1; i < list.length; i++) if (list[i] > list[best]) best = i; return best; };

/** The same references with one sample in four, for a first quick pass. */
function coarse({ count, size, weights, masks, used, energy }) {
  const n = Math.ceil(size / 4), rgb = new Float32Array(count * n * 3), opaque = new Uint8Array(count * n);
  for (let index = 0; index < count; index++) for (let k = 0; k < n; k++) {
    const from = index * size + k * 4, to = index * n + k;
    opaque[to] = masks[from];
    for (let c = 0; c < 3; c++) rgb[to * 3 + c] = weights[from * 3 + c] * energy[index];
  }
  return prepare(count, n, rgb, opaque);
}

/** The closest reference, in two passes: all of them on one sample in four, then the best 40 on every sample. */
function closest(tile, set) {
  set.coarse ??= coarse(set);
  const few = new Float32Array(set.coarse.size * 3);
  for (let k = 0; k < set.coarse.size; k++) for (let c = 0; c < 3; c++) few[k * 3 + c] = tile[k * 12 + c];
  const rough = correlate(few, set.coarse), best = Array.from(rough, (_, i) => i).sort((a, b) => rough[b] - rough[a]).slice(0, 40);
  return argMax(correlate(tile, set, undefined, undefined, best));
}

/** Score of one reference only, at a given place. */
function scoreAt(picture, x, y, scale, area, set, index) {
  const one = { count: 1, size: set.size, weights: set.weights.subarray(index * set.size * 3, (index + 1) * set.size * 3), masks: set.masks.subarray(index * set.size, (index + 1) * set.size), used: set.used.subarray(index, index + 1), energy: set.energy.subarray(index, index + 1) };
  return correlate(sampleTile(picture, x, y, scale, area), one)[0];
}

/**
 * Corrects the grid with the portraits themselves. A few tiles are identified, each one is slid until it fits its
 * portrait best, and the grid that passes through these places is kept.
 */
export function alignGrid(picture, grid, reference, wanted = 8) {
  // A few tiles are enough, most of the time. When too few of them are recognised, all of them are used.
  const align = (from) => { const few = alignOnce(picture, from, reference, wanted); return few.anchors.length >= 5 ? few : alignOnce(picture, from, reference, Infinity); };
  return align(align(grid));
}
function alignOnce(picture, grid, reference, wanted) {
  const scale = grid.pitch / CELL, area = AREAS.trainer, set = reference.trainer;
  const anchors = [];
  const candidates = [...grid.tiles].sort((a, b) => b.upper + b.lower - a.upper - a.lower).slice(0, wanted);
  for (const tile of candidates) {
    const index = closest(sampleTile(picture, tile.x, tile.y, scale, area), set);
    let { x, y } = tile, score = scoreAt(picture, x, y, scale, area, set, index);
    for (let step = 2 * scale; step > 0.1 * scale; step /= 2)
      for (let again = true, turns = 0; again && turns < 6; turns++) {
        again = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const s = scoreAt(picture, x + dx * step, y + dy * step, scale, area, set, index);
          if (s > score) { x += dx * step; y += dy * step; score = s; again = true; }
        }
      }
    if (score > 0.95) anchors.push({ row: tile.row, col: tile.col, x, y, score });
  }
  if (anchors.length < 3) return { ...grid, anchors };
  // Least squares for left, top and pitch, once more without the anchors that do not agree.
  const solve = (list) => {
    const n = list.length, mean = (f) => list.reduce((s, a) => s + f(a), 0) / n;
    const mc = mean((a) => a.col), mr = mean((a) => a.row), mx = mean((a) => a.x), my = mean((a) => a.y);
    let up = 0, down = 0;
    for (const a of list) { up += (a.col - mc) * (a.x - mx) + (a.row - mr) * (a.y - my); down += (a.col - mc) ** 2 + (a.row - mr) ** 2; }
    const pitch = down ? up / down : grid.pitch;
    return { pitch, left: mx - mc * pitch, top: my - mr * pitch };
  };
  let fit = solve(anchors);
  const close = anchors.filter((a) => Math.hypot(a.x - fit.left - a.col * fit.pitch, a.y - fit.top - a.row * fit.pitch) < 1 * scale);
  if (close.length >= 3) fit = solve(close);
  const move = (c) => ({ ...c, x: fit.left + c.col * fit.pitch, y: fit.top + c.row * fit.pitch });
  return { ...fit, cells: grid.cells.map(move), tiles: grid.tiles.map(move), anchors: close };
}

/** What each part of a tile looks like, before deciding which pair it is. */
export function scoreTile(picture, x, y, scale, reference) {
  const at = (area, set) => {
    const gaps = new Float32Array(set.count), sample = sampleTile(picture, x, y, scale, area);
    return { scores: correlate(sample, set, undefined, gaps), gaps, sample };
  };
  return {
    trainer: at(AREAS.trainer, reference.trainer),
    circle: at(AREAS.circle, reference.circle),
    pentagon: at(AREAS.pentagon, reference.pentagon),
    role: reference.role && at(AREAS.role, reference.role),
    ring: ringColour(picture, x, y, scale),
  };
}

// ---------------------------------------------------------------- Deciding which pair it is

/**
 * How far a tile may be from the right picture, in levels from 0 to 255, and how sure the role must be.
 * Set on the setup pairs only: see the measurements.
 */
export const LIMITS = { trainer: +(globalThis.process?.env.LT ?? 14), pokemon: +(globalThis.process?.env.LP ?? 20), role: 0.9, ring: 40, avatar: 20, side: 0.3, room: 80, weakRole: 0.6 };

/**
 * On which side of two pictures a sample is: 0 is the first one itself, 1 the second one. Only what differs between the two
 * counts, with the brightness and the contrast of the tile matched. `room` tells how much they differ.
 */
function sideOf(sample, set, a, b, extra) {
  const { size, weights, masks, energy } = set, M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], v = [0, 0, 0]; let room = 0;
  const add = (p, q, seen) => { const r = [p, q - p, 1]; for (let i = 0; i < 3; i++) { v[i] += r[i] * seen; for (let j = 0; j < 3; j++) M[i][j] += r[i] * r[j]; } };
  for (let i = 0; i < size; i++) if (masks[a * size + i] && masks[b * size + i]) for (let c = 0; c < 3; c++) add(weights[(a * size + i) * 3 + c] * energy[a] + set.means[a], weights[(b * size + i) * 3 + c] * energy[b] + set.means[b], sample[i * 3 + c]);
  if (extra) for (let i = 0; i < extra.sample.length; i++) add(extra.a[i], extra.b[i], extra.sample[i]);
  room = Math.sqrt(M[1][1]);
  const det = (A) => A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
  const with_ = M.map((row, r) => row.map((x, c) => (c === 1 ? v[r] : x)));
  return { side: det(with_) / det(M), room };
}

/**
 * Several pairs fit a tile: they are compared with each other, two by two. The one that wins against all the others is
 * kept, when it wins clearly. `more` samples the points added where two pictures look alike.
 */
function settleBetween(fits, scores, reference, more) {
  const against = (r, o) => {
    const found = [];
    if (r.look >= 0 && o.look >= 0 && r.look !== o.look) found.push(sideOf(scores.trainer.sample, reference.trainer, r.look, o.look, more?.(r.look, o.look)));
    if (r.picture !== o.picture && r.frame === 'circle' && o.frame === 'circle') found.push(sideOf(scores.circle.sample, reference.circle, r.picture, o.picture));
    return found.sort((p, q) => q.room - p.room)[0] ?? { side: 0.5, room: 0 }; // what differs most decides
  };
  for (const r of fits) { const all = fits.filter((o) => o !== r).map((o) => against(r, o)); if (all.every((x) => x.side < LIMITS.side && x.room >= LIMITS.room)) return { winner: r, direct: all.map((x) => x.side) }; }
  return null;
}

/**
 * The role that the icon shows. On a compressed picture it is less clear, and the closest one is still used: it can only
 * remove pairs, and the pictures of the trainer and of the Pokemon have to fit as well. `hideRole` is for the tests.
 */
const seenRole = (role, index, reference) => (reference.hideRole ? '*' : role.scores[index] >= LIMITS.weakRole ? reference.roles[index] : null);

/** Rates every pair of the list against one tile. */
export function ratePairs(scores, reference) {
  const { trainer, circle, pentagon, role, ring } = scores;
  const roleIndex = argMax(role.scores);
  const roleSeen = seenRole(role, roleIndex, reference);
  // Ring colours are close for some types, so the type is only checked against the pair, never read on its own.
  const typeGap = {};
  for (const type in reference.types) typeGap[type] = Math.hypot(...reference.types[type].map((v, c) => v - ring[c]));
  let closestTrainer = 255;
  // `unknown` holds the pictures of a pair that a test pretends not to know.
  for (let i = 0; i < trainer.gaps.length; i++) if (trainer.gaps[i] < closestTrainer && !reference.unknown?.has(i)) closestTrainer = trainer.gaps[i];

  const rated = reference.pairs.map((pair) => {
    let t = pair.looks.length ? 255 : null, look = -1, p = 255, picture = -1, frame = 'circle';
    for (const i of pair.looks) if (trainer.gaps[i] < t) { t = trainer.gaps[i]; look = i; }
    for (const i of pair.pokemon) {
      if (circle.gaps[i] < p) { p = circle.gaps[i]; picture = i; frame = 'circle'; }
      const k = reference.pentagonOf.get(i);
      if (k !== undefined && pentagon.gaps[k] < p) { p = pentagon.gaps[k]; picture = i; frame = 'pentagon'; }
    }
    return {
      pair, t, p, look, picture, frame,
      roleFits: roleSeen === '*' || roleSeen === pair.role,
      // The five-sided frame has no ring at the places that are read.
      typeFits: frame === 'pentagon' || typeGap[pair.type] <= LIMITS.ring,
    };
  });
  return { rated, roleSeen, closestTrainer };
}

/**
 * Reads one tile. The reading is sure when exactly one pair of the list fits: its trainer and its Pokemon are both
 * close to the tile, and the tile shows its role and its type.
 * The Player's avatar is in no picture, so a Player pair fits when no trainer does. `checkAvatar` confirms it later.
 */
export function decide(scores, reference, more) {
  const { rated, roleSeen, closestTrainer } = ratePairs(scores, reference);
  const fits = [], near = [];
  for (const r of rated) {
    const trainerFits = r.t === null ? closestTrainer > LIMITS.avatar : r.t <= LIMITS.trainer;
    if (trainerFits && r.p <= LIMITS.pokemon && r.roleFits && r.typeFits) fits.push(r);
    // How far from fitting, 1 being the limit. A wrong role or type costs as much as one limit.
    r.distance = (r.t === null ? (closestTrainer > LIMITS.avatar ? 0.5 : 3) : r.t / LIMITS.trainer) + r.p / LIMITS.pokemon + (r.roleFits ? 0 : 1) + (r.typeFits ? 0 : 1);
    near.push(r);
  }
  near.sort((a, b) => a.distance - b.distance);
  const settled = fits.length > 1 && !fits.some((r) => r.t === null) ? settleBetween(fits, scores, reference, more) : null;
  if (settled) fits.splice(0, fits.length, settled.winner);
  const best = fits.length === 1 ? fits[0] : near[0];
  const reasons = [];
  if (!fits.length) {
    if (best.t !== null && best.t > LIMITS.trainer) reasons.push('trainer');
    if (best.t === null && closestTrainer <= LIMITS.avatar) reasons.push('trainer');
    if (best.p > LIMITS.pokemon) reasons.push('Pokemon');
    if (!best.roleFits) reasons.push('role');
    if (!best.typeFits) reasons.push('type');
  } else if (fits.length > 1) reasons.push('several pairs fit');
  return { direct: settled?.direct, pair: best.pair, sure: fits.length === 1, reasons, best, second: near.find((r) => r !== best), fits: fits.map((f) => f.pair.key), roleSeen, closestTrainer };
}

/**
 * Reads one tile without comparing it with the whole list. The role icon and the ring leave a few pairs, then the
 * Pokemon leaves one or two, and only their trainers are compared. When exactly one pair fits, the full comparison
 * would give the same one. Otherwise it is done, to find the closest pair and say why the reading is doubtful.
 */
export function readTile(picture, x, y, scale, reference) {
  const at = (area, set, only) => {
    const gaps = new Float32Array(set.count), sample = sampleTile(picture, x, y, scale, area);
    return { scores: correlate(sample, set, undefined, gaps, only), gaps, sample };
  };
  // The points added for two pictures that look alike: their cells of the same grid, and the colours of each one.
  const more = reference.extra && ((a, b) => {
    const e = reference.extra.get(`${Math.min(a, b)},${Math.max(a, b)}`);
    return e && { sample: sampleTile(picture, x, y, scale, { ...AREAS.trainer, cells: e.cells }), a: a < b ? e.a : e.b, b: a < b ? e.b : e.a };
  });
  const { pentagonOf } = reference, role = at(AREAS.role, reference.role), ring = ringColour(picture, x, y, scale);
  const roleIndex = argMax(role.scores), roleSeen = seenRole(role, roleIndex, reference);
  const typeFits = (type) => Math.hypot(...reference.types[type].map((v, c) => v - ring[c])) <= LIMITS.ring;
  const possible = reference.pairs.filter((p) => (roleSeen === '*' || p.role === roleSeen) && (typeFits(p.type) || p.pokemon.some((i) => pentagonOf.has(i))));
  const pictures = possible.flatMap((p) => p.pokemon);
  const circle = at(AREAS.circle, reference.circle, pictures);
  const pentagon = at(AREAS.pentagon, reference.pentagon, pictures.filter((i) => pentagonOf.has(i)).map((i) => pentagonOf.get(i)));
  const pairs = possible.filter((p) => p.pokemon.some((i) => circle.gaps[i] <= LIMITS.pokemon || pentagon.gaps[pentagonOf.get(i)] <= LIMITS.pokemon));
  if (pairs.length) {
    // The Player's avatar is in no picture: the whole list must tell that no trainer fits.
    const looks = pairs.every((p) => p.looks.length) ? pairs.flatMap((p) => p.looks) : undefined;
    const trainer = at(AREAS.trainer, reference.trainer, looks);
    const read = decide({ trainer, circle, pentagon, role, ring }, { ...reference, pairs }, more);
    if (read.sure) return { ...read, portrait: trainer.sample, compared: possible.length };
  }
  const scores = scoreTile(picture, x, y, scale, reference);
  return { ...decide(scores, reference, more), portrait: scores.trainer.sample, compared: reference.pairs.length };
}

// ---------------------------------------------------------------- Checking the tiles of a scan against each other

/** Usual difference between two portraits cut from tiles, once brightness and contrast are matched. */
export function portraitGap(a, b) {
  const n = a.length;
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
  for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; saa += a[i] * a[i]; sbb += b[i] * b[i]; sab += a[i] * b[i]; }
  const va = saa - (sa * sa) / n, vb = sbb - (sb * sb) / n, cov = sab - (sa * sb) / n;
  return cov > 0 ? Math.sqrt(Math.max(0, va - (cov * cov) / vb) / n) * Math.max(1, Math.sqrt(vb / va)) : 255;
}

/**
 * The Player's avatar is the same on all their tiles. A tile read as a Player pair stays sure only when another
 * Player pair of the scan shows the same portrait.
 */
export function checkAvatar(readings, reference, limit = LIMITS.trainer) {
  const players = readings.filter((r) => r.pair.player && r.portrait);
  const inside = new Map(players.map((r) => [r, reference.avatarSamples.flatMap((i) => [r.portrait[i * 3], r.portrait[i * 3 + 1], r.portrait[i * 3 + 2]])]));
  for (const r of players) {
    r.avatarGap = Math.min(255, ...players.filter((o) => o.pair.key !== r.pair.key).map((o) => portraitGap(inside.get(r), inside.get(o))));
    if (r.avatarGap > limit && r.sure) { r.sure = false; r.reasons = [...r.reasons, 'unknown trainer']; }
  }
  return readings;
}

// ---------------------------------------------------------------- One tab, all its screenshots together

/** The bar on the right of the list: a plain grey-green mark, a little right of the last column. */
export function readScrollBar(picture, grid) {
  const scale = grid.pitch / CELL;
  const x = Math.round(grid.left + 4 * grid.pitch + 13.5 * scale), side = Math.round(5 * scale);
  const light = (px, y) => { const s = (y * picture.width + px) * 4; return picture.data[s] * 0.3 + picture.data[s + 1] * 0.59 + picture.data[s + 2] * 0.11; };
  let best = null, from = -1;
  for (let y = 0; y <= picture.height; y++) {
    const dark = y < picture.height && light(x, y) < 185 && light(x + side, y) - light(x, y) > 35 && light(x - side, y) - light(x, y) > 35;
    if (dark && from < 0) from = y;
    if (!dark && from >= 0) { if (!best || y - from > best.bottom - best.top) best = { top: from, bottom: y }; from = -1; }
  }
  return best;
}

/**
 * Number of the row, in the whole list, of a tile at height `y`. `screen` tells where this phone draws the list:
 * the ends of the scroll bar's track, and the height of the first row when the list is at the top.
 */
export function rowInList(y, bar, pitch, total, screen) {
  const rows = Math.ceil(total / COLUMNS), track = screen.trackBottom - screen.trackTop;
  const lastTop = screen.trackBottom - (138 / CELL) * pitch; // where the last row stops when the list is at the bottom
  const hidden = Math.max(0, screen.firstRow + (rows - 1) * pitch - lastTop);
  const share = (bar.top - screen.trackTop) / (track - (bar.bottom - bar.top));
  return (y - screen.firstRow + share * hidden) / pitch;
}

/** Pairs that nothing on a tile tells apart: same pictures, same role, same type. */
export function twinsOf(pairs) {
  const groups = new Map();
  for (const p of pairs) {
    const id = JSON.stringify([p.looks, p.pokemon, p.role, p.type]);
    groups.set(id, [...(groups.get(id) ?? []), p]);
  }
  return [...groups.values()].filter((g) => g.length > 1).map((g) => g.sort((a, b) => b.released - a.released));
}

/**
 * Gathers the readings of one tab. Each one has the number of its place in the list, `place`, or null when unknown.
 * Returns one entry per place, sure or doubtful, with the reasons.
 */
export function gather(readings, reference) {
  checkAvatar(readings, reference);
  const places = new Map();
  readings.forEach((r, i) => { const id = r.place ?? `?${i}`; places.set(id, [...(places.get(id) ?? []), r]); });
  const entries = [...places].map(([place, list]) => {
    // The same row on two screenshots: the clearest view speaks, and any disagreement is a doubt.
    const best = [...list].sort((a, b) => b.sure - a.sure || a.best.distance - b.best.distance)[0];
    const agree = list.every((r) => r.pair.key === best.pair.key);
    return { place, pair: best.pair, sure: best.sure && agree, reasons: agree ? best.reasons : [...best.reasons, 'two views disagree'], fits: best.fits, views: list.length, best };
  });
  // Twins: the list goes from the newest to the oldest, so the first tile is most likely the last one released.
  for (const group of twinsOf(reference.pairs)) {
    const keys = new Set(group.map((p) => p.key));
    entries.filter((e) => keys.has(e.pair.key)).sort((a, b) => a.place - b.place).forEach((e, i) => {
      e.pair = group[Math.min(i, group.length - 1)];
      e.sure = false;
      e.reasons = ['nothing tells it from its twin'];
    });
  }
  // A pair appears once in the list. Read at two places, at least one reading is wrong.
  for (const list of Map.groupBy ? Map.groupBy(entries, (e) => e.pair.key).values() : groupByKey(entries))
    if (list.length > 1) for (const e of list) { e.sure = false; e.reasons = [...e.reasons, 'read at two places']; }
  return entries.sort((a, b) => a.place - b.place);
}
function groupByKey(entries) {
  const groups = new Map();
  for (const e of entries) groups.set(e.pair.key, [...(groups.get(e.pair.key) ?? []), e]);
  return groups.values();
}
