// A copy of a source: some files of its public repository, taken at its last commit. What comes is data, never run.
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { SourceError, type Copy, type Source } from './source.ts';

/** Nothing of this computer's settings takes part, and nothing asks for a password. */
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))),
  GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C',
};
/** No hook may run, and a link stays a small text: a downloaded repository could hold both. */
const safe = ['-c', 'core.hooksPath=/dev/null', '-c', 'core.symlinks=false', '-c', 'core.autocrlf=false'];

/** Downloads the files of a source into a new folder, and gives the commit that they come from. A failure leaves no folder. */
export async function download({ name, repository, files }: Source, folder: string): Promise<string> {
  const git = async (args: string[], input = '') => {
    // Windows would first look for git itself in the folder that it runs from, so it never runs from the downloaded one.
    const running = promisify(execFile)('git', ['-C', folder, ...safe, ...args], { env });
    running.child.stdin?.end(input);
    return (await running).stdout.trim();
  };
  if (!await mkdir(folder, { recursive: true })) throw new Error(`${folder} is already there.`);
  try {
    await git(['init', '--quiet', '--template=', '.']);
    await git(['remote', 'add', 'origin', repository]);
    await git(['fetch', '--quiet', '--depth=1', '--filter=blob:none', 'origin', 'HEAD']);
    await git(['sparse-checkout', 'set', '--no-cone', '--stdin'], files.join('\n'));
    await git(['checkout', '--quiet', '--force', '--detach', 'FETCH_HEAD']);
    return await git(['rev-parse', 'HEAD']);
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    const reason = (error as { stderr?: string }).stderr?.match(/^(?:fatal|error): (.+)$/m)?.[1];
    throw reason ? new SourceError(name, `its repository does not open: ${reason}.`) : error;
  }
}

/** Opens a downloaded copy. */
export function openCopy(folder: string): Copy {
  return {
    get(path) {
      try {
        return readFileSync(join(folder, path));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
        throw error;
      }
    },
  };
}
