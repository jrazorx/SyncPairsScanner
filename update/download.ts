// A copy of a source: some files of its public repository, taken at its last commit. What comes is data, never run.
import { execFile } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { Copy } from './source.ts';

/** Where a source is, and the files that the job reads there, written as in a `.gitignore`. */
export interface Source {
  repository: string;
  files: readonly string[];
}

/** Nothing of this computer's settings takes part, nothing asks for a password. */
const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_TERMINAL_PROMPT: '0' };

/** Downloads the files of a source into an empty folder, and gives the commit that they come from. */
export async function download({ repository, files }: Source, folder: string): Promise<string> {
  // No hook may run, and a link stays a small text: a downloaded repository could hold both.
  const safe = ['-c', 'core.hooksPath=/dev/null', '-c', 'core.symlinks=false', '-c', 'core.autocrlf=false'];
  const git = async (args: string[], input = '') => {
    const running = promisify(execFile)('git', [...safe, ...args], { cwd: folder, env });
    running.child.stdin?.end(input);
    return (await running).stdout.trim();
  };
  await mkdir(folder, { recursive: true });
  await git(['init', '--quiet', '--template=', '.']);
  await git(['remote', 'add', 'origin', repository]);
  await git(['fetch', '--quiet', '--depth=1', '--filter=blob:none', 'origin', 'HEAD']);
  await git(['sparse-checkout', 'set', '--no-cone', '--stdin'], files.join('\n'));
  await git(['checkout', '--quiet', '--force', '--detach', 'FETCH_HEAD']);
  return git(['rev-parse', 'HEAD']);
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
