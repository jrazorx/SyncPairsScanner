// `npm run data`: makes the files of `data/` from the two public sources as they are now. When one of them is wrong as a
// whole, it says so and writes nothing.
//
//   --copy <folder>   Reads the copies of the sources that this folder holds, after filling it the first time. Without it,
//                     they go to a temporary folder, which is removed.
//
// It refuses that many pairs disappear, or lose something, at once. When they really did, remove `data/pairs.json` first:
// nothing is compared without the files of the run before.
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { download, openCopy } from '../update/download.ts';
import { DATA, readMadeFiles, writeMadeFiles } from '../update/files.ts';
import { POKEBIP } from '../update/game.ts';
import { makeData, nameOf, stop, type Made, type Stopped } from '../update/make-data.ts';
import type { Source } from '../update/source.ts';
import { SYNC_PAIRS_TRACKER } from '../update/tracker.ts';

const { copy } = parseArgs({ options: { copy: { type: 'string' } } }).values;
const folder = copy ? resolve(copy) : await mkdtemp(join(tmpdir(), 'sources-'));
const fromRepository = relative(join(import.meta.dirname, '..'), folder);
if (!fromRepository.startsWith('..') && !isAbsolute(fromRepository)) {
  throw new Error('The copies hold pictures of the game, so their folder cannot be in the repository.');
}

async function copyOf(source: Source, name: string) {
  const own = join(folder, name);
  if (!existsSync(own)) console.log(`${source.name}: taken at ${await download(source, own)}`);
  return openCopy(own);
}

async function make(): Promise<Made | Stopped> {
  try {
    const tracker = await copyOf(SYNC_PAIRS_TRACKER, 'tracker'), game = await copyOf(POKEBIP, 'game');
    return makeData({ tracker, game }, readMadeFiles(DATA));
  } catch (error) {
    return stop(error);
  } finally {
    if (!copy) await rm(folder, { recursive: true, force: true });
  }
}

const made = await make();
if ('problem' in made) {
  console.error(`Nothing was written. ${made.problem.text}`);
  process.exitCode = 1;
} else {
  writeMadeFiles(DATA, made.files);
  const { gameVersion, pairs } = made.files.pairs, changed = pairs.filter(({ id }) => made.changed.includes(id));
  console.log(`Version ${gameVersion} of the game, ${pairs.length} pairs. New or changed: ${changed.length}.`);
  if (changed.length < pairs.length) for (const pair of changed) console.log(`  ${nameOf(pair)}`);
  console.log(`Problems: ${made.problems.length}.`);
  for (const { text } of made.problems) console.log(`  ${text}`);
}
