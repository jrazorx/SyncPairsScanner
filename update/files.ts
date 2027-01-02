// Reads and writes the files of a folder such as `data/`. What they mean is for `reference.ts` alone.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MadeFiles, MadeOnce } from '../src/engine/reference.ts';

/** `data/` itself. */
export const DATA = join(import.meta.dirname, '../data');

const readJson = (folder: string, name: string) => JSON.parse(readFileSync(join(folder, `${name}.json`), 'utf8'));

/** The files that the update job writes, or nothing when they are not all there. */
export function readMadeFiles(folder: string): MadeFiles | undefined {
  if (!['pairs.json', 'points.bin', 'tracker.json'].every((name) => existsSync(join(folder, name)))) return undefined;
  const points = readFileSync(join(folder, 'points.bin'));
  return { pairs: readJson(folder, 'pairs'), points, tracker: readJson(folder, 'tracker') };
}

export const readMadeOnce = (folder: string): MadeOnce =>
  ({ outline: readJson(folder, 'outline'), marks: readJson(folder, 'marks') });

export function writeMadeFiles(folder: string, { pairs, points, tracker }: MadeFiles): void {
  writeFileSync(join(folder, 'pairs.json'), write(pairs));
  writeFileSync(join(folder, 'points.bin'), points);
  writeFileSync(join(folder, 'tracker.json'), write(tracker));
}

/** One line for each entry of a list, so that the history of the repository shows which pairs changed. */
function write(file: object): string {
  const list = (entries: unknown[]) => `[\n${entries.map((entry) => JSON.stringify(entry)).join(',\n')}\n]`;
  const fields = Object.entries(file).map(([name, value]) =>
    `${JSON.stringify(name)}: ${Array.isArray(value) && value.length ? list(value) : JSON.stringify(value)}`);
  return `{\n${fields.join(',\n')}\n}\n`;
}
