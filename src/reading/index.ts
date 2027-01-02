// The page's side of the background reading: a file in, what the reader finds in it out. The files are shared out among
// several readers, each one in a Worker of its own.
import type { ScreenshotReading } from '../engine/index.ts';
import type { Answer, Problem, Question } from './messages.ts';
import { cutStrip, freeCanvas } from './strip.ts';

export type { Problem };

declare global {
  interface Window {
    /** Missing in older browsers, which the policy of the file then protects alone. */
    trustedTypes?: {
      createPolicy(name: string, rules: { createScriptURL(): string }): { createScriptURL(from: string): string };
    };
  }
}

/** Plain data and bytes, which can be kept on the device. `strip` is a JPEG of the tiles, missing when there is none. */
export type FileReading = { reading: ScreenshotReading; strip?: ArrayBuffer } | { problem: Problem };

/** Where a Worker finds the reader. */
let address: string;
/** How many readers may work at once: none as long as the reader and the data, which come last in the file, are on their way. */
let most = 0;
let busy = 0;
const free: Reader[] = [];
/** The files that no reader has taken yet, in the order in which they were given. */
const waiting: { file: File; done: (found: FileReading) => void }[] = [];

export function readFile(file: File): Promise<FileReading> {
  return new Promise((done) => {
    waiting.push({ file, done });
    shareOut();
  });
}

function shareOut(): void {
  while (busy < most && waiting.length) {
    const reader = free.pop() ?? new Reader(), { file, done } = waiting.shift()!;
    busy++;
    void reader.read(file).then((found) => {
      free.push(reader);
      return found;
    }, (): FileReading => {
      reader.stop(); // whatever state the error left it in, another one takes its place
      return { problem: 'cannot be read' };
    }).then((found) => {
      busy--;
      done(found);
      shareOut();
    });
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const text = URL.createObjectURL(new Blob([textOf('reader')], { type: 'text/javascript' }));
  // The page never runs any other script than its own and this one: the policy called `reader` can give no other address.
  const policy = window.trustedTypes?.createPolicy('reader', { createScriptURL: () => text });
  address = policy ? policy.createScriptURL('') : text;

  const first = new Reader();
  free.push(first);
  // One core is left to the page, and a browser may not say how many there are. When the page has to open the pictures
  // itself, it opens one at a time.
  most = await first.opens.catch(() => false) && Math.min(4, navigator.hardwareConcurrency - 1) || 1;
  shareOut();
});

const textOf = (id: string) => document.getElementById(id)!.textContent!;

/**
 * Firefox opens the files of a Worker on the thread of the page, which stops for each one: several at once stop it for more
 * than 0.1 s. The ones of an image of the page, it opens aside. Nothing but its name tells.
 */
const STOPS_THE_PAGE = navigator.userAgent.includes('Firefox/');

/** Between two steps that hold the page: it shows what has changed, and answers the player. */
const pause = () => new Promise((turn) => setTimeout(turn));

/** A Worker, which answers one question at a time. */
class Reader {
  readonly #worker = new Worker(address);
  /** Whether it can open a picture. Otherwise, the page does it. */
  readonly opens = this.#ask({ reference: textOf('data') }).then((answer) => 'opens' in answer && answer.opens);

  /** Fails when something unexpected happens, here or in the Worker. */
  async read(file: File): Promise<FileReading> {
    const opens = await this.opens;
    if (opens && !STOPS_THE_PAGE) return await this.#ask({ file }) as FileReading;

    const address = URL.createObjectURL(file), image = new Image();
    try {
      if (!opens) await pause();
      image.src = address;
      if (!await image.decode().then(() => true, () => false)) return { problem: 'cannot be opened' };
      if (!opens) return await this.#readHere(image);
      const bitmap = await createImageBitmap(image);
      return await this.#ask({ bitmap }, [bitmap]) as FileReading;
    } finally {
      URL.revokeObjectURL(address);
      image.removeAttribute('src'); // otherwise, Firefox keeps the picture in memory long after
    }
  }

  stop(): void {
    this.#worker.terminate();
  }

  /** For a Worker without a canvas. Slower, and the page waits meanwhile. */
  async #readHere(image: HTMLImageElement): Promise<FileReading> {
    await pause();
    const canvas = document.createElement('canvas');
    try {
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const pen = canvas.getContext('2d', { willReadFrequently: true })!;
      pen.drawImage(image, 0, 0);
      const { width, height, data } = pen.getImageData(0, 0, canvas.width, canvas.height);
      const { reading } = await this.#ask({ picture: { width, height, data } }, [data.buffer]) as { reading: ScreenshotReading };
      return reading.tiles.length ? { reading, strip: await cutStrip(document.createElement('canvas'), canvas, reading) } : { reading };
    } finally {
      freeCanvas(canvas);
    }
  }

  #ask(question: Question, give: Transferable[] = []): Promise<Answer> {
    return new Promise((answer, fail) => {
      this.#worker.onmessage = ({ data }) => answer(data);
      this.#worker.onerror = fail;
      this.#worker.postMessage(question, give);
    });
  }
}
