// The page's side of the background reading: a file in, what the reader finds in it out. They are read one at a time, in
// the order in which they were given.
import type { ScreenshotReading } from '../engine/index.ts';
import type { Answer, Problem, Question } from './messages.ts';
import { drawStrip, JPEG } from './strip.ts';

declare global {
  interface Window {
    /** Missing in older browsers, which the policy of the file then protects alone. */
    trustedTypes?: {
      createPolicy(name: string, rules: { createScriptURL(): string }): { createScriptURL(from: string): string };
    };
  }
}

export type FileReading = { reading: ScreenshotReading; strip?: Blob } | { problem: Problem };

/** The reader and the data come last in the file. What is picked before waits for them. */
const reader = new Promise((arrived) => document.addEventListener('DOMContentLoaded', arrived)).then(startReader);
let before: Promise<unknown> = reader;

export function readFile(file: File): Promise<FileReading> {
  const reading = before.then(() => read(file));
  before = reading;
  return reading;
}

async function read(file: File): Promise<FileReading> {
  const answer = await ask({ file });
  return 'noCanvas' in answer ? openHere(file) : answer;
}

/** The page opens the picture itself when the reader has no canvas. It is slower, and the page waits meanwhile. */
async function openHere(file: File): Promise<FileReading> {
  const address = URL.createObjectURL(file), image = new Image(), canvas = document.createElement('canvas');
  try {
    image.src = address;
    if (!await image.decode().then(() => true, () => false)) return { problem: 'cannot be opened' };
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const pen = canvas.getContext('2d', { willReadFrequently: true })!;
    pen.drawImage(image, 0, 0);
    const { width, height, data } = pen.getImageData(0, 0, canvas.width, canvas.height);
    const { reading } = await ask({ picture: { width, height, data } }, [data.buffer]) as { reading: ScreenshotReading };
    if (!reading.tiles.length) return { reading };

    const strip = document.createElement('canvas');
    drawStrip(strip, canvas, reading);
    return { reading, strip: await new Promise((cut) => strip.toBlob((blob) => cut(blob!), JPEG.type, JPEG.quality)) };
  } finally {
    canvas.width = canvas.height = 0; // Safari would keep its memory for a while
    URL.revokeObjectURL(address);
  }
}

/** The page never runs any other script than its own and this one. The policy called `reader` can give no other address. */
function startReader(): Worker {
  const text = (id: string) => document.getElementById(id)!.textContent!;
  const address = () => URL.createObjectURL(new Blob([text('reader')], { type: 'text/javascript' }));
  const policy = window.trustedTypes?.createPolicy('reader', { createScriptURL: address });
  const worker = new Worker(policy ? policy.createScriptURL('') : address());
  worker.postMessage({ reference: text('data') } satisfies Question);
  return worker;
}

async function ask(question: Question, give: Transferable[] = []): Promise<Answer> {
  const worker = await reader;
  return new Promise((answer, fail) => {
    worker.onmessage = ({ data }) => answer(data);
    worker.onerror = fail;
    worker.postMessage(question, give);
  });
}
