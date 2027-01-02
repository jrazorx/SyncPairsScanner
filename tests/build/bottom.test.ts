// The bottom of the page: which version this is, then the notice, which the README holds too.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { html } from './built-file.ts';

/** The notice of the spec, word for word. */
const NOTICE = [
  'Unofficial fan project: free, no ads, no donations. Not affiliated with or endorsed by DeNA, The Pokémon Company, Nintendo, Creatures Inc. or GAME FREAK inc.',
  '©DeNA ©Pokémon/Nintendo/Creatures/GAME FREAK. TM, ®, and character names are trademarks of Nintendo.',
  'Rights holders: please open an issue on GitHub if something should be removed.',
  'Credits: SyncPairsTracker (pair list, icons), Pokebip (portraits used to compute the reference points, game data).',
  'Host: GitHub, Inc., 88 Colin P Kelly Jr St, San Francisco, CA 94107.',
];

/** The paragraphs at the bottom of a built page, as a player reads them. */
function bottomOf(page: string): string[] {
  const [, bottom] = page.match(/<footer>([\s\S]*)<\/footer>/) ?? ['', ''];
  return [...bottom.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(([, text]) => text.replace(/<[^>]*>/g, ''));
}

test('the bottom says which version of the scanner this is, and how far its sync pairs go', () => {
  const { gameVersion } = JSON.parse(readFileSync(new URL('../../data/pairs.json', import.meta.url), 'utf8'));
  expect(bottomOf(html).slice(0, -NOTICE.length)).toEqual([
    expect.stringMatching(/^SyncPairsScanner, version \d{4}-\d\d-\d\d \([0-9a-f]{7,}\)$/),
    `Sync pairs up to game version ${gameVersion}`,
  ]);
});

test('the page ends with the notice, word for word', () => {
  expect(bottomOf(html).slice(-NOTICE.length)).toEqual(NOTICE);
});

test('the README ends with the same notice', () => {
  const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const [, notice] = readme.split('\n## Notice\n\n');
  // There, a link is written [its text](its address).
  expect(notice.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim().split('\n\n')).toEqual(NOTICE);
});

describe('the version of the scanner', { timeout: 60_000 }, () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  let folder: string, copy: string;

  /** Git in the throwaway copy or around it, without the settings of whoever runs the tests. */
  const git = (where: string, ...what: string[]) => execFileSync('git', what, { cwd: where, encoding: 'utf8', env: {
    ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Anybody', GIT_AUTHOR_EMAIL: 'anybody@example.com', GIT_AUTHOR_DATE: '2026-02-03T12:00:00Z',
    GIT_COMMITTER_NAME: 'Anybody', GIT_COMMITTER_EMAIL: 'anybody@example.com', GIT_COMMITTER_DATE: '2026-03-04T23:30:00-05:00',
  } }).trim();
  const commit = (where: string) => {
    git(where, 'init', '--quiet');
    git(where, 'commit', '--quiet', '--allow-empty', '--message', 'Any change');
    return git(where, 'rev-parse', 'HEAD');
  };
  const build = () => {
    execFileSync(process.execPath, ['scripts/build.ts'], { cwd: copy });
    return bottomOf(readFileSync(join(copy, 'dist/index.html'), 'utf8'))[0];
  };

  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'scanner-'));
    copy = join(folder, 'copy');
    const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' });
    for (const path of files.split('\0')) if (path && existsSync(join(root, path))) cpSync(join(root, path), join(copy, path));
    symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'), 'junction');
  });
  afterAll(() => {
    unlinkSync(join(copy, 'node_modules')); // before the rest, so that what it leads to stays
    rmSync(folder, { recursive: true, force: true });
  });

  test('without git, it is unknown, even inside the folder of another project', () => {
    commit(folder);
    expect(build()).toBe('SyncPairsScanner, unknown version');
  });

  test('it is the day of the commit, where it was made, and its short number', () => {
    const number = commit(copy);
    expect(build()).toBe(`SyncPairsScanner, version 2026-03-04 (${number.slice(0, 7)})`);
  });
});
