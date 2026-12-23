// PROTOTYPE, throwaway. One background thread of the page: a screenshot in, its tiles out.
import { CELL, alignGrid, decide, findTiles, loadReference, readScrollBar, scoreTile } from './recognise.js';

const THUMB = 76;
let reference;

onmessage = async ({ data }) => {
  if (data.reference) {
    const from = performance.now();
    reference = loadReference(data.reference);
    return postMessage({ ready: performance.now() - from });
  }
  try {
    postMessage({ id: data.id, ...(await read(data.file)) });
  } catch (error) {
    postMessage({ id: data.id, error: String(error?.message ?? error), tiles: [], ms: {} });
  }
};

async function read(file) {
  const times = [performance.now()], lap = () => times.push(performance.now());
  const bitmap = await createImageBitmap(file);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const shot = context.getImageData(0, 0, canvas.width, canvas.height);
  lap();
  const found = findTiles(shot, reference.layout);
  lap();
  const grid = alignGrid(shot, found, reference), scale = grid.pitch / CELL;
  lap();
  const tiles = grid.tiles.map(({ row, col, x, y }) => {
    const scores = scoreTile(shot, x, y, scale, reference);
    const { pair, sure, reasons, best, fits, closestTrainer } = decide(scores, reference);
    return { row, col, x, y, pair, sure, reasons, best, fits, closestTrainer, portrait: scores.trainer.sample };
  });
  lap();
  // What the scanner would keep of a screenshot: its readings, and one small picture of its tiles.
  const rows = [...new Set(tiles.map((t) => t.row))].sort((a, b) => a - b);
  const sheet = new OffscreenCanvas(4 * THUMB, Math.max(1, rows.length) * THUMB), pen = sheet.getContext('2d');
  pen.drawImage(canvas, grid.left - 3 * scale, grid.top + (rows[0] ?? 0) * grid.pitch - 5 * scale, 4 * grid.pitch, rows.length * grid.pitch, 0, 0, sheet.width, sheet.height);
  const picture = await sheet.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
  lap();
  const [decode, find, align, compare, thumbs] = times.slice(1).map((t, i) => t - times[i]);
  return { width: shot.width, height: shot.height, pitch: grid.pitch, bar: readScrollBar(shot, grid), rows, tiles, picture, ms: { decode, find, align, compare, thumbs } };
}
