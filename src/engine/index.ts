// The engine's only door. It knows no page, no storage and no network, so it runs in a Worker, on the page and in Node.
export type { Picture } from './picture.ts';
export { readScreenshot, type ScreenshotReading } from './read/screenshot.ts';
