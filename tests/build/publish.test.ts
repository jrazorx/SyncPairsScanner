// The two checks of .github/workflows/publish.yml, run as GitHub runs them: the one before the publication on a throwaway
// repository, the one after it on a small server.
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

const workflow = readFileSync(new URL('../../.github/workflows/publish.yml', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
/** On Windows, the bash that comes with git: the system has one of its own, which is another thing. */
const bash = process.platform === 'win32'
  ? join(execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(), '../../../bin/bash.exe')
  : 'bash';
/** What GitHub adds: much less when a workflow does not say that it wants bash. */
const options = workflow.includes('\ndefaults:\n  run:\n    shell: bash') ? ['--noprofile', '--norc', '-eo', 'pipefail'] : ['-e'];

let folder: string;
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), 'publish-')); });
afterEach(() => rmSync(folder, { recursive: true, force: true }));

/** Runs a step of the workflow, without its waits. Gives how it ended, and what it says to the next steps. */
async function run(step: string, env: Record<string, string>): Promise<{ failed: boolean; log: string; output: string }> {
  const [, lines] = workflow.slice(workflow.indexOf(`- name: ${step}\n`)).match(/\n {8}run: \|\n((?: {10}.*\n)+)/)!;
  writeFileSync(join(folder, 'step.sh'), `sleep() { :; }\n${lines}`);
  return new Promise((done) => {
    execFile(bash, [...options, 'step.sh'], { cwd: folder, env: { ...process.env, GITHUB_OUTPUT: 'output', ...env } }, (error, log) => {
      const output = join(folder, 'output');
      done({ failed: error !== null, log, output: existsSync(output) ? readFileSync(output, 'utf8') : '' });
    });
  });
}

describe('before the publication', () => {
  /** A repository with two commits on a branch. */
  function makeRepository(branch: string): { older: string; newest: string } {
    const git = (...what: string[]) => execFileSync('git', what, { cwd: folder, encoding: 'utf8', env: {
      ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
      GIT_AUTHOR_NAME: 'Anybody', GIT_AUTHOR_EMAIL: 'anybody@example.com',
      GIT_COMMITTER_NAME: 'Anybody', GIT_COMMITTER_EMAIL: 'anybody@example.com',
    } }).trim();
    const commit = (title: string) => {
      git('-C', 'scanner', 'commit', '--quiet', '--allow-empty', '--message', title);
      return git('-C', 'scanner', 'rev-parse', 'HEAD');
    };
    git('init', '--quiet', '--initial-branch', branch, 'scanner');
    return { older: commit('One change'), newest: commit('Another change') };
  }
  const check = (commit: string, repository = 'scanner') => run('Is this commit still the newest of main?', {
    GITHUB_SERVER_URL: folder.replaceAll('\\', '/'), GITHUB_REPOSITORY: repository, COMMIT: commit,
  });

  test('the newest commit of main goes on', async () => {
    const { newest } = makeRepository('main');
    expect(await check(newest)).toMatchObject({ failed: false, output: 'newest=true\n' });
  });

  test('an older one publishes nothing, which is no failure', async () => {
    const { older, newest } = makeRepository('main');
    expect(await check(older)).toEqual({
      failed: false, output: '',
      log: `::notice::Nothing is published: this page was built from ${older}, and main is now at ${newest}.\n`,
    });
  });

  test('without main, or from a private repository, which gives no answer, it fails and publishes nothing', async () => {
    const { newest } = makeRepository('other');
    expect(await check(newest)).toMatchObject({ failed: true, output: '' });
    expect(await check(newest, 'nowhere')).toMatchObject({ failed: true, output: '' });
  });
});

describe('after the publication', { timeout: 30_000 }, () => {
  const TESTED = '<!doctype html>the page that was tested', BEFORE = '<!doctype html>the page of before', ERROR = 503;

  test.for([
    ['the right page at once', [TESTED], false],
    ['the right page, after an error and the page of before', [ERROR, BEFORE, BEFORE, TESTED], false],
    ['never the right page', [BEFORE], true],
  ] as const)('%s', async ([, answers, fails]) => {
    let asked = 0;
    const server = createServer(({ headers }, answer) => {
      const page = answers[Math.min(asked++, answers.length - 1)];
      if (page === ERROR) answer.writeHead(ERROR).end();
      // A browser asks for a page that is compressed, and GitHub keeps this copy apart from the other one.
      else if (!headers['accept-encoding']?.includes('gzip')) answer.end(BEFORE);
      else answer.setHeader('content-encoding', 'gzip').end(gzipSync(page));
    });
    await new Promise<void>((ready) => { server.listen(0, '127.0.0.1', ready); });
    mkdirSync(join(folder, 'dist'));
    writeFileSync(join(folder, 'dist/index.html'), TESTED);

    const { port } = server.address() as AddressInfo;
    const { failed, log } = await run('Is the page online the one that was tested?', { ADDRESS: `http://127.0.0.1:${port}/` });
    server.close();
    expect(failed).toBe(fails);
    expect(log).toBe(fails ? '::error::The page online is still not the one that was tested. Start this job again in a while.\n' : '');
  });
});
