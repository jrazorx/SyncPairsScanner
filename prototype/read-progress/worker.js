// PROTOTYPE, throwaway. One background thread of the page: a screenshot in, its readings out.
import { CELL, loadReference } from '../identify-pairs/recognise.js';
import { loadMarks } from './progress.js';
import { readScreenshot } from './scan.js';

const THUMB = 88;
let reference, known;

onmessage = async ({ data }) => {
  if (data.reference) {
    const from = performance.now();
    reference = loadReference(data.reference);
    known = loadMarks(data.marks);
    return postMessage({ ready: performance.now() - from });
  }
  try {
    postMessage({ id: data.id, ...(await read(data.file)) });
  } catch (error) {
    postMessage({ id: data.id, error: String(error?.message ?? error), screen: { missing: ['unreadable'] }, tiles: [], ms: {} });
  }
};

async function read(file) {
  const ms = {};
  let last = performance.now();
  const lap = (name) => { const now = performance.now(); ms[name] = now - last; last = now; };
  const bitmap = await createImageBitmap(file), canvas = new OffscreenCanvas(bitmap.width, bitmap.height), context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const shot = context.getImageData(0, 0, canvas.width, canvas.height);
  lap('open');
  const out = readScreenshot(shot, reference, known, lap);
  if (!out.tiles.length) return { ...out, ms };
  // What the scanner would keep of a screenshot: its readings, and one small picture of its tiles.
  const rows = [...new Set(out.tiles.map((t) => t.row))].sort((a, b) => a - b), scale = out.pitch / CELL;
  const sheet = new OffscreenCanvas(4 * THUMB, rows.length * THUMB), pen = sheet.getContext('2d');
  pen.drawImage(canvas, out.left - 3 * scale, out.top + rows[0] * out.pitch - 5 * scale, 4 * out.pitch, rows.length * out.pitch, 0, 0, sheet.width, sheet.height);
  const picture = await sheet.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
  lap('pictures');
  return { ...out, rows, picture, ms };
}
