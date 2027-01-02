// The workflows of GitHub: whose code they run, and what goes online, from where and after what.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const folder = new URL('../../.github/workflows/', import.meta.url);
const files = Object.fromEntries(readdirSync(folder)
  .map((file) => [file, readFileSync(new URL(file, folder), 'utf8').replaceAll('\r\n', '\n')]));

// A tag can be moved to other code, a commit cannot.
test('every action is pinned by its commit, with its version next to it', () => {
  const actions = Object.values(files).flatMap((file) => file.split('\n'))
    .filter((line) => /\buses:/.test(line))
    .map((line) => line.replace(/^[\s-]*uses:\s*/, ''));
  const [own, others] = [actions.filter((action) => action.startsWith('./')), actions.filter((action) => !action.startsWith('./'))];
  expect(others.length).toBeGreaterThan(0);
  expect(others.filter((action) => !/^[\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/.test(action))).toEqual([]);
  expect(own.filter((path) => !existsSync(new URL(`../../${path}`, import.meta.url))), 'a file of this repository').toEqual([]);
});

describe('what goes online', () => {
  /** The jobs of a workflow, by their names. */
  const jobsOf = (file: string) => Object.fromEntries(files[file].split('\njobs:\n')[1].split(/^ {2}(?=[\w-]+:$)/m).slice(1)
    .map((job) => [job.slice(0, job.indexOf(':')), job]));
  const { publish, ...others } = jobsOf('ci.yml');
  const MAIN = { repository: 'jrazorx/SyncPairsScanner', ref: 'refs/heads/main' };
  /** What GitHub makes of a condition, which is written as in JavaScript. */
  const decide = (condition: string, github: typeof MAIN): boolean => new Function('github', `return ${condition}`)(github);

  test.for([
    ['yes', 'main', MAIN],
    ['no', 'another branch', { ...MAIN, ref: 'refs/heads/ticket/41-online' }],
    ['no', 'a pull request', { ...MAIN, ref: 'refs/pull/41/merge' }],
    ['no', 'a tag', { ...MAIN, ref: 'refs/tags/main' }],
    ['no', 'the main of a fork', { ...MAIN, repository: 'somebody/SyncPairsScanner' }],
  ] as const)('%s: a run of %s', ([online, , github]) => {
    expect(decide(publish.match(/^ {4}if: (.*)$/m)![1], github)).toBe(online === 'yes');
  });

  test('it waits for every other job, and a failure stops it', () => {
    expect(publish.match(/^ {4}needs: \[(.*)\]$/m)![1].split(', ')).toEqual(Object.keys(others));
  });

  test('only one publication runs at a time, and nothing stops it on its way', () => {
    expect(Object.keys(files).filter((file) => files[file].includes('actions/deploy-pages@'))).toEqual(['publish.yml']);
    expect(files['publish.yml']).toMatch(/\n {4}concurrency:\n {6}group: publish\n {6}cancel-in-progress: false\n {6}queue: max\n/);
    // A newer push on main does not stop the run that publishes either.
    expect(decide(files['ci.yml'].match(/\n {2}cancel-in-progress: \$\{\{ (.*) \}\}\n/)![1], MAIN)).toBe(false);
  });
});
