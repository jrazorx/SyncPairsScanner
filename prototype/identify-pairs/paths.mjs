// PROTOTYPE, throwaway. Where the private material is.
//
// The screenshots, the verified files and the game's pictures stay in the git-ignored `private/` folder of the
// main checkout. A worktree does not see that folder, so it is found from the shared .git folder.
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = dirname(fileURLToPath(import.meta.url));

const gitDir = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
  cwd: HERE,
  encoding: 'utf8',
}).trim();

export const PRIVATE = process.env.SCANNER_PRIVATE ?? join(dirname(gitDir), 'private');
export const CAPTURES = join(PRIVATE, 'captures');
export const REFERENCE = join(PRIVATE, 'reference');
export const DATA = process.env.SCANNER_DATA ?? join(PRIVATE, 'issue-11', 'data');
export const OUT = join(DATA, 'prototype-identify-pairs');
