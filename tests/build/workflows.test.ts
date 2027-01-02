// The workflows of GitHub use other people's actions. A tag can be moved to other code, a commit cannot.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('every action is pinned by its commit, with its version next to it', () => {
  const folder = new URL('../../.github/workflows/', import.meta.url);
  const actions = readdirSync(folder)
    .flatMap((file) => readFileSync(new URL(file, folder), 'utf8').split(/\r?\n/))
    .filter((line) => /\buses:/.test(line))
    .map((line) => line.replace(/^[\s-]*uses:\s*/, ''));
  expect(actions.length).toBeGreaterThan(0);
  expect(actions.filter((action) => !/^[\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/.test(action))).toEqual([]);
});
