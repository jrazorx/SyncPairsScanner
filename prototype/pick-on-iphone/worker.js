// PROTOTYPE, throwaway. One background thread of the page. It opens a picture, or receives its pixels, then reads it.
// The page starts it from a `blob:` address, with shared.js and the reader in front, as the one-file scanner will.
let reference, known, canvas;

onmessage = async ({ data }) => {
  if (data.start) {
    const from = performance.now();
    if (data.start.reference) { reference = recognise.loadReference(data.start.reference); known = progress.loadMarks(data.start.marks); }
    return postMessage({ ready: performance.now() - from, canvas: typeof OffscreenCanvas, bitmap: typeof createImageBitmap });
  }
  try {
    postMessage(await work(data));
  } catch (error) {
    postMessage({ error: `${error?.name ?? ''} ${error?.message ?? error}`.trim(), ms: {} });
  }
};

async function work({ file, width, height, buffer, ms = {}, read, right, check, hash }) {
  let last = performance.now(), picture;
  const lap = (name) => { const now = performance.now(); ms[name] = now - last; last = now; };
  if (file) {
    const bitmap = await createImageBitmap(file);
    lap('open');
    canvas ??= new OffscreenCanvas(bitmap.width, bitmap.height);
    if (canvas.width !== bitmap.width) canvas.width = bitmap.width;
    if (canvas.height !== bitmap.height) canvas.height = bitmap.height;
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    pen.drawImage(bitmap, 0, 0);
    bitmap.close();
    picture = pen.getImageData(0, 0, canvas.width, canvas.height);
    lap('pixels');
  } else picture = { width, height, data: new Uint8ClampedArray(buffer) };
  const out = { width: picture.width, height: picture.height, ms };
  if (read && reference) {
    const found = scan.readScreenshot(picture, reference, known);
    lap('read');
    out.tiles = found.tiles.length;
    out.reading = shared.signature(found);
  }
  if (check) out.check = shared.compare(picture, right && new Uint8Array(right));
  if (hash) out.number = shared.number(new Uint32Array(picture.data.buffer));
  return out;
}
