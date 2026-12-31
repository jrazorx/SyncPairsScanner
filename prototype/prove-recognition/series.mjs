// PROTOTYPE, throwaway. The series of real screenshots, all in the owner's git-ignored `private/` folder.
import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { CAPTURES, PRIVATE } from '../identify-pairs/paths.mjs';

export const HOME = join(PRIVATE, 'issue-11');
const A = join(CAPTURES, 'issue-8'), pngs = (dir) => readdirSync(dir).filter((n) => n.endsWith('.png') && !n.startsWith('_')).sort().map((n) => join(dir, n));
const time = (f) => basename(f).match(/_(\d{6})_/)?.[1];
/** `box`: the state of the box that day. `log`: the exact distance scrolled is known. `held`: read only once the corrected version is frozen. */
export const SERIES = {
  first: { files: () => pngs(CAPTURES).filter((f) => time(f) > '112050'), box: '12-22', device: 'Android 720', language: 'fr' },
  'fr-720': { files: () => pngs(join(A, 's24-720x1560-png-fr')), box: '12-25', log: join(A, 's24-720x1560-png-fr'), device: 'Android 720', language: 'fr' },
  'fr-1080': { files: () => pngs(join(A, 's24-1080x2340-png-fr')), box: '12-25', log: join(A, 's24-1080x2340-png-fr'), device: 'Android 1080', language: 'fr' },
  'fr-1440': { files: () => pngs(join(A, 's24-1440x3120-png-fr')), box: '12-25', log: join(A, 's24-1440x3120-png-fr'), device: 'Android 1440', language: 'fr' },
  'fr-16:9': { files: () => pngs(join(A, 's24-1080x1920-png-fr')), box: '12-25', log: join(A, 's24-1080x1920-png-fr'), device: 'Android 16:9', language: 'fr' },
  'fr-tablet': { files: () => pngs(join(A, 's24-1536x2048-png-fr')), box: '12-25', log: join(A, 's24-1536x2048-png-fr'), device: 'Android 3:4', language: 'fr' },
  'fr-jpg': { files: () => pngs(join(HOME, 'png', 's24-720x1560-jpg-fr')), box: '12-25', device: 'Android 720 JPEG', language: 'fr' },
  'fr-low': { files: () => pngs(join(A, 's24-720x1560-png-fr-low')), box: '12-25', log: join(A, 's24-720x1560-png-fr-low'), device: 'Android 720 low', language: 'fr' },
  en: { files: () => pngs(join(A, 's24-720x1560-png-en')), box: '12-25', log: join(A, 's24-720x1560-png-en'), device: 'Android 720', language: 'en' },
  de: { files: () => pngs(join(A, 's24-720x1560-png-de')), box: '12-25', log: join(A, 's24-720x1560-png-de'), device: 'Android 720', language: 'de' },
  ja: { files: () => pngs(join(A, 's24-720x1560-png-ja')), box: '12-25', log: join(A, 's24-720x1560-png-ja'), device: 'Android 720', language: 'ja' },
  ko: { files: () => pngs(join(A, 's24-720x1560-png-ko')), box: '12-25', log: join(A, 's24-720x1560-png-ko'), device: 'Android 720', language: 'ko' },
  zh: { files: () => pngs(join(A, 's24-720x1560-png-zh')), box: '12-25', log: join(A, 's24-720x1560-png-zh'), device: 'Android 720', language: 'zh' },
  'iphone-png': { files: () => pngs(join(A, 'iphone-2025-1320x2868-png-fr')), box: '12-25', device: 'iPhone 2025', language: 'fr' },
  'iphone-heic': { files: () => pngs(join(A, 'iphone-2025-1320x2868-heic-fr', 'as-png')), box: '12-25', device: 'iPhone 2025 HEIC', language: 'fr' },
  iphone: { files: () => pngs(join(CAPTURES, 'issue-16', 'size')), box: '12-29', device: 'iPhone 2025', language: 'fr', held: true },
  online: { files: () => pngs(join(HOME, 'png', 'online')), device: 'online', language: '' },
};
export const pick = (names) => (names.length ? names.flatMap((n) => (n === 'open' ? Object.keys(SERIES).filter((k) => !SERIES[k].held) : [n])) : Object.keys(SERIES).filter((k) => !SERIES[k].held));
