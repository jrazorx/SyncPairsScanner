// Runs the tests of the page: those that can run side by side, then the ones that take times, one after the other. What is
// added to the command goes to both runs: `npm run test:page -- --project=firefox`.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const playwright = fileURLToPath(import.meta.resolve('@playwright/test/cli'));
const run = (...options: string[]) => (
  spawnSync(process.execPath, [playwright, 'test', ...options, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1
);

// A failure stops there: the second run would erase the report of the first one.
process.exitCode = run('--grep-invert', '@perf') || run('--grep', '@perf', '--workers=1', '--pass-with-no-tests');
