// Nothing leaves the page, because the browser itself refuses to send anything, and nothing stays behind.
import type { Page } from '@playwright/test';
import { drawScreenshot } from '../../drawing/screenshot.ts';
import { expect, test } from './fixtures.ts';
import { pick } from './player.ts';

test('after a whole run, nothing was asked for and nothing is kept on the device', async ({ page, site, context }) => {
  await page.goto('/');
  await pick(page, { 'one.png': drawScreenshot({ shape: 'phone', width: 720, pairs: 200 }) });
  await expect(page.getByRole('listitem')).toHaveCount(1);

  expect(site.requests).toEqual(['GET /']);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(async () => ({
    localStorage: localStorage.length,
    sessionStorage: sessionStorage.length,
    databases: await indexedDB.databases(),
    caches: await caches.keys(),
  }))).toEqual({ localStorage: 0, sessionStorage: 0, databases: [], caches: [] });
});

/** The two places where a script runs, every way that it has of sending something there, and those refused aloud. */
const PLACES = {
  page: {
    ways: ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'sendBeacon', 'image', 'frame', 'form'],
    aloud: ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'sendBeacon', 'image', 'frame', 'form'],
  },
  // Firefox refuses an EventSource there without a word. The last two are refused before their address is even looked at.
  Worker: {
    ways: ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'Worker'],
    aloud: ['fetch', 'XMLHttpRequest', 'WebSocket', 'trusted-types-sink'],
  },
};

/** Runs in the page or in its Worker: tries every way, and names those that the browser says it has refused. */
async function tryToSend(to: string): Promise<string[]> {
  const refused = new Set<string>();
  addEventListener('securitypolicyviolation', (event) => {
    refused.add((event as SecurityPolicyViolationEvent).blockedURI.split('/').pop()!);
  });
  const attempts = [
    () => fetch(`${to}fetch`).catch(() => {}),
    () => {
      const request = new XMLHttpRequest();
      request.open('GET', `${to}XMLHttpRequest`);
      request.send();
    },
    () => new WebSocket(`${to.replace('http', 'ws')}WebSocket`),
    () => { new EventSource(`${to}EventSource`).onerror = ({ target }) => (target as EventSource).close(); },
  ];
  if ('document' in globalThis) {
    const add = <T extends HTMLElement>(tag: string, set: (element: T) => void) => {
      const element = document.createElement(tag) as T;
      set(element);
      document.body.append(element);
      return element;
    };
    add<HTMLIFrameElement>('iframe', (frame) => { frame.name = 'elsewhere'; }); // so that the form does not leave the page
    attempts.push(
      () => navigator.sendBeacon(`${to}sendBeacon`, 'x'),
      () => add<HTMLImageElement>('img', (image) => { image.src = `${to}image`; }),
      () => add<HTMLIFrameElement>('iframe', (frame) => { frame.src = `${to}frame`; }),
      () => add<HTMLFormElement>('form', (form) => { form.action = `${to}form`; form.method = 'post'; form.target = 'elsewhere'; }).submit(),
    );
  } else {
    attempts.push(
      () => (globalThis as unknown as { importScripts(from: string): void }).importScripts(`${to}importScripts`),
      () => new Worker(`${to}Worker`),
    );
  }
  // Some browsers refuse at once, with an error, and the others a little later.
  for (const attempt of attempts) try { attempt(); } catch { /* the event says it too */ }
  await new Promise((later) => setTimeout(later, 500));
  return [...refused];
}

/** Opens the page, and tries to send from one of the two places. */
async function tryFrom(place: keyof typeof PLACES, page: Page, path: string, to: string): Promise<string[]> {
  await page.goto(path);
  if (place === 'page') return page.evaluate(tryToSend, to);
  await expect.poll(() => page.workers().length).toBe(1);
  return page.workers()[0].evaluate(tryToSend, to);
}

for (const place of ['page', 'Worker'] as const) {
  const { ways, aloud } = PLACES[place];

  test(`the browser refuses everything that a script tries to send from the ${place}`, async ({ page, site, complaints }) => {
    expect(await tryFrom(place, page, '/', site.url)).toEqual(expect.arrayContaining(aloud));
    expect(site.requests).toEqual(['GET /']);
    complaints.length = 0;
  });

  test(`without the policy, all of it would be sent from the ${place}`, async ({ page, site, complaints }) => {
    expect(await tryFrom(place, page, '/no-policy', site.url)).toEqual([]);
    await expect.poll(() => ways.filter((way) => !site.requests.some((request) => request.endsWith(`/${way}`)))).toEqual([]);
    complaints.length = 0;
  });
}

/** The form above aims at a frame, which the policy refuses anyway. This one would take the whole page along. */
function submitForm(): void {
  const form = document.createElement('form');
  form.action = '/';
  form.method = 'post';
  document.body.append(form);
  try { form.submit(); } catch { /* Firefox refuses at once, with an error */ }
}

test('the browser refuses a form that would take the page along', async ({ page, site, complaints }) => {
  await page.goto('/');
  await page.evaluate(submitForm);
  await expect.poll(() => complaints.length, 'it says so to the page, and in its console').toBe(2);
  expect(complaints.splice(0)).toContain(`refused form-action ${site.url}`);
  expect(site.requests).toEqual(['GET /']);
});

test('without the policy, this form would be sent', async ({ page, site }) => {
  await page.goto('/no-policy');
  await page.evaluate(submitForm);
  await expect.poll(() => site.requests).toEqual(['GET /no-policy', 'POST /']);
});
