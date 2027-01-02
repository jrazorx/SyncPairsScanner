// The tests that need no browser. Those of the built page are in playwright.config.ts.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // This computer is shared with other copies of the repository: TEST_WORKERS changes the number.
    maxWorkers: Number(process.env.TEST_WORKERS ?? 3),
    projects: [
      // The engine, through its two operations.
      { test: { name: 'engine', include: ['tests/engine/**/*.test.ts'] } },
      // The update job: copies of the two sources in, the reference data or the problems out.
      { test: { name: 'update', include: ['tests/update/**/*.test.ts'] } },
      // The built file, and every file of the repository. After `npm run build`.
      { test: { name: 'build', include: ['tests/build/**/*.test.ts'] } },
    ],
  },
});
