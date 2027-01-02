// The reader, which runs in a Worker: it opens a picture, finds its tiles and cuts them out. Its text stands near the end
// of the built file, and the page starts it from there.
import { readScreenshot } from '../engine/index.ts';
import type { Answer, Question } from './messages.ts';
import { cutStrip, freeCanvas } from './strip.ts';

// TypeScript only knows the `self` of a page.
const port = self as unknown as {
  onmessage: (event: MessageEvent<Question>) => void;
  postMessage(answer: Answer, give: Transferable[]): void;
};

/** One canvas for every screenshot. Before iOS 16.4, a Worker has none. */
const pen = typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
let reference: { outline: number[] };

port.onmessage = ({ data: question }) => {
  // The page never hears of an error in a promise, and would wait for ever. Reported like this, it does.
  void answer(question)
    .then((found) => port.postMessage(found, 'strip' in found && found.strip ? [found.strip] : []))
    .catch((error) => reportError(error));
};

async function answer(question: Question): Promise<Answer> {
  if ('reference' in question) {
    reference = JSON.parse(question.reference);
    return { opens: !!pen };
  }
  if ('picture' in question) return { reading: readScreenshot(question.picture, reference) };
  const bitmap = 'bitmap' in question ? question.bitmap : await createImageBitmap(question.file).catch(() => null);
  return bitmap ? read(bitmap, pen!) : { problem: 'cannot be opened' };
}

async function read(bitmap: ImageBitmap, pen: OffscreenCanvasRenderingContext2D): Promise<Answer> {
  const { canvas } = pen;
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  pen.drawImage(bitmap, 0, 0);
  bitmap.close();
  const reading = readScreenshot(pen.getImageData(0, 0, canvas.width, canvas.height), reference);
  const strip = reading.tiles.length ? await cutStrip(new OffscreenCanvas(1, 1), canvas, reading) : undefined;
  freeCanvas(canvas);
  return { reading, strip };
}
