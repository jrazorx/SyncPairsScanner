// Nothing leaves the page, because the browser itself refuses to send anything.
import { expect, test } from './fixtures.ts';

/** Every way that a script of the page has of sending something. */
const WAYS = ['fetch', 'sendBeacon', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'image', 'frame', 'form'];

/** Runs in the page: tries them all, and names those that the browser says it has refused. */
async function tryToSend(to: string): Promise<string[]> {
  const refused = new Set<string>();
  document.addEventListener('securitypolicyviolation', ({ blockedURI }) => refused.add(blockedURI.split('/').pop()!));
  const add = <T extends HTMLElement>(tag: string, set: (element: T) => void) => {
    const element = document.createElement(tag) as T;
    set(element);
    document.body.append(element);
    return element;
  };
  add<HTMLIFrameElement>('iframe', (frame) => { frame.name = 'elsewhere'; }); // so that the form does not leave the page
  const attempts = [
    () => fetch(`${to}fetch`).catch(() => {}),
    () => navigator.sendBeacon(`${to}sendBeacon`, 'x'),
    () => {
      const request = new XMLHttpRequest();
      request.open('GET', `${to}XMLHttpRequest`);
      request.send();
    },
    () => new WebSocket(`${to.replace('http', 'ws')}WebSocket`),
    () => { new EventSource(`${to}EventSource`).onerror = ({ target }) => (target as EventSource).close(); },
    () => add<HTMLImageElement>('img', (image) => { image.src = `${to}image`; }),
    () => add<HTMLIFrameElement>('iframe', (frame) => { frame.src = `${to}frame`; }),
    () => add<HTMLFormElement>('form', (form) => { form.action = `${to}form`; form.method = 'post'; form.target = 'elsewhere'; }).submit(),
  ];
  // Some browsers refuse at once, with an error, and the others a little later.
  for (const attempt of attempts) try { attempt(); } catch { /* the event says it too */ }
  await new Promise((later) => setTimeout(later, 500));
  return [...refused];
}

test('the browser refuses everything that a script of the page tries to send', async ({ page, site }) => {
  await page.goto('/');
  site.requests.length = 0;
  expect((await page.evaluate(tryToSend, site.url)).sort()).toEqual([...WAYS].sort());
  expect(site.requests).toEqual([]);
});

test('without the policy, all of it would be sent', async ({ page, site }) => {
  await page.goto('/no-policy');
  site.requests.length = 0;
  expect(await page.evaluate(tryToSend, site.url)).toEqual([]);
  await expect.poll(() => WAYS.filter((way) => !site.requests.some((request) => request.endsWith(`/${way}`)))).toEqual([]);
});
