// What every test of the page starts from: the built file, on a server of its own.
import { test as base } from '@playwright/test';
import { serve, type Site } from './site.ts';

export { expect } from '@playwright/test';

export const test = base.extend<object, { site: Site }>({
  site: [
    async ({}, use) => {
      const site = await serve();
      await use(site);
      await site.close();
    },
    { scope: 'worker' },
  ],
  baseURL: async ({ site }, use) => use(site.url),
});
