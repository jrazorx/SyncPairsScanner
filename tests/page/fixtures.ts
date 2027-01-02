// What every test of the page starts from: the built file, on a server of its own, and a guard. Whatever a test is about,
// it also fails if the page asked for anything but itself, if the policy had to refuse something, or after an error.
import { expect, test as base } from '@playwright/test';
import { serve, type Site } from './site.ts';

export { expect };

interface Fixtures {
  site: Site;
  /** What the guard has seen. A test that wants such things on purpose empties it. */
  complaints: string[];
}

export const test = base.extend<Fixtures>({
  site: async ({}, use) => {
    const site = await serve();
    await use(site);
    await site.close();
  },
  baseURL: async ({ site }, use) => use(site.url),
  complaints: [
    async ({ context, page, site }, use, testInfo) => {
      const complaints: string[] = [];
      context.on('request', (request) => {
        const url = request.url(), own = request.isNavigationRequest() && url.startsWith(site.url);
        if (!own && !/^(blob|data):/.test(url)) complaints.push(`asked for ${url}`);
      });
      page.on('pageerror', (error) => complaints.push(`error: ${error}`));
      page.on('console', (message) => {
        // In Firefox, Playwright's own script in a Worker complains when the page leaves while this script still loads.
        const own = message.location().url.startsWith('chrome://juggler/');
        if (message.type() === 'error' && !own) complaints.push(`error: ${message.text()}`);
      });
      await context.exposeBinding('sayRefused', (_, what: string) => { complaints.push(`refused ${what}`); });
      await context.addInitScript(() => addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI }) => {
        (window as unknown as { sayRefused(what: string): void }).sayRefused(`${effectiveDirective} ${blockedURI}`);
      }));
      await use(complaints);
      // After a failure, Playwright adds a style to take its picture of the page, and the policy refuses it in WebKit.
      const own = testInfo.status === 'passed' ? complaints : complaints.filter((complaint) => !complaint.includes('style'));
      expect(own, 'seen by the guard of every test').toEqual([]);
    },
    { auto: true },
  ],
});
