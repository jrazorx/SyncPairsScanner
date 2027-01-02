// `npm run data`: makes the files of `data/` from the two public sources as they are now. When one of them is wrong as a
// whole, it says so and writes nothing.
//
//   --copy <folder>   Reads the copies of the sources that this folder holds, after filling it the first time. Without it,
//                     they go to a temporary folder, which is removed. It must not be in the repository.
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { download, openCopy } from '../update/download.ts';
import { DATA, readMadeFiles, writeMadeFiles } from '../update/files.ts';
import { POKEBIP } from '../update/game.ts';
import { makeData } from '../update/make-data.ts';
import type { Source } from '../update/source.ts';
import { SYNC_PAIRS_TRACKER } from '../update/tracker.ts';

const { copy } = parseArgs({ options: { copy: { type: 'string' } } }).values;
const folder = copy ? resolve(copy) : await mkdtemp(join(tmpdir(), 'sources-'));

async function copyOf(source: Source, name: string) {
  const own = join(folder, name);
  if (!existsSync(own)) console.log(`${source.name}: taken at ${await download(source, own)}`);
  return openCopy(own);
}

try {
  const [tracker, game] = await Promise.all([copyOf(SYNC_PAIRS_TRACKER, 'tracker'), copyOf(POKEBIP, 'game')]);
  const made = makeData({ tracker, game }, readMadeFiles(DATA));
  if ('problem' in made) {
    console.error(`Nothing was written. ${made.problem.text}`);
    process.exitCode = 1;
  } else {
    writeMadeFiles(DATA, made.files);
    const { gameVersion, pairs } = made.files.pairs, changed = new Set(made.changed);
    console.log(`Version ${gameVersion} of the game, ${pairs.length} pairs. New or changed: ${changed.size}.`);
    if (changed.size < pairs.length) for (const pair of pairs) if (changed.has(pair.id)) console.log(`  ${pair.trainer} & ${pair.pokemon}`);
    console.log(`Problems: ${made.problems.length}.`);
    for (const { text } of made.problems) console.log(`  ${text}`);
  }
} finally {
  if (!copy) await rm(folder, { recursive: true, force: true });
}
