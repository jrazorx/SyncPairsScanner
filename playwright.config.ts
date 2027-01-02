// The built page, in the engines of Chrome, Firefox and Safari. Run `npm run build` first.
// There is no server here and no fixed port: tests/page/fixtures.ts takes a free one, so that several copies of the
// repository can run their tests together.
import { existsSync, realpathSync } from 'node:fs';
import { defineConfig, devices, firefox } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/page',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: Number(process.env.TEST_WORKERS ?? 3),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    serviceWorkers: 'block', // one of them could hide a request
    screenshot: 'only-on-failure', // and no trace: to record one, Playwright asks for things from inside the page
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], launchOptions: { executablePath: realPath(firefox.executablePath()) } } },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
});

/**
 * Where a browser really is. Windows moves the folder that Playwright installs in when the tests are started by an app
 * from its store, and Firefox then does not find its own libraries through the usual path.
 */
function realPath(path: string): string | undefined {
  return existsSync(path) ? realpathSync.native(path) : undefined;
}
