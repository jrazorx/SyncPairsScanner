// Serves the built file on a free port, over http as GitHub Pages does, and writes down every request.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

/** Among the ports that a system gives, those that browsers refuse to open: https://fetch.spec.whatwg.org/#port-blocking */
const REFUSED = [1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080];

const PAGE = '<script>';
const READER = '<script type="text/plain" id="reader">';

export interface Site {
  readonly url: string;
  /** Everything that was asked, as `GET /`. */
  readonly requests: string[];
  /** Sends the end of the file to the pages that wait for it, at `/held/page` or `/held/reader`. */
  release(): void;
  close(): Promise<void>;
}

export async function serve(): Promise<Site> {
  const html = readFileSync(new URL('../../dist/index.html', import.meta.url), 'utf8');
  const pages: Record<string, string> = {
    '/': html,
    // What the browser would let through without the policy.
    '/no-policy': html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ''),
    // Safari before iOS 16.4, which has no canvas in a Worker. The policy says nothing of the reader's text.
    '/no-canvas': html.replace(READER, `${READER}delete self.OffscreenCanvas;`),
    // A browser that cannot run the reader.
    '/no-reader': html.replace(READER, `${READER}throw new Error('The reader cannot start here.');`),
  };
  /** A slow network, without waiting for any given time: what comes from there on only leaves after `release()`. */
  const stops: Record<string, string> = { '/held/page': PAGE, '/held/reader': READER };
  const requests: string[] = [], held: (() => void)[] = [];

  const server = createServer((request, answer) => {
    const path = request.url!;
    requests.push(`${request.method} ${path}`);
    answer.setHeader('content-type', 'text/html; charset=utf-8');
    if (path in pages) answer.end(pages[path]);
    else if (path in stops) {
      const stop = html.indexOf(stops[path]);
      answer.write(html.slice(0, stop));
      held.push(() => answer.end(html.slice(stop)));
    } else answer.writeHead(404).end();
  });
  // Port 0: the system gives a free one. When browsers refuse it, the next one is taken.
  const listen = () => new Promise<number>((ready) => {
    server.listen(0, '127.0.0.1', () => ready((server.address() as AddressInfo).port));
  });
  let port = await listen();
  while (REFUSED.includes(port)) {
    await new Promise((closed) => server.close(closed));
    port = await listen();
  }

  return {
    url: `http://127.0.0.1:${port}/`,
    requests,
    release: () => held.splice(0).forEach((send) => send()),
    close: () => new Promise((closed) => {
      server.close(() => closed());
      server.closeAllConnections();
    }),
  };
}
