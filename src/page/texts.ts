// Every sentence of the page, with one section per block. They use the words of GLOSSARY.md, or the plainer ones that the
// spec allows. What shows before the script is in index.html.
export const texts = {
  insideApp: 'This page is open inside another app, where choosing pictures may not work. Please open it in Chrome or Safari.',
  screenshots: {
    title: 'Screenshots',
    choose: 'Choose your screenshots',
    add: 'Add screenshots',
    tiles: (count: number) => (count === 0 ? 'No tile found.' : count === 1 ? '1 tile' : `${count} tiles`),
    strip: (file: string) => `Tiles of ${file}`,
    setAside: {
      'cannot be opened': (file: string) => `${file} could not be opened.`,
      'cannot be read': (file: string) => `${file} could not be read.`,
    },
  },
  instructions: {
    title: 'How to take them',
    language: 'My game is in',
    open: 'Open the EX Role tab, with no filter, and scroll to the very top.',
    tabs: (exRole: string, syncGrid: string) => 'The tabs are in two rows at the bottom of the screen. '
      + `${exRole} is the last tab of the first row, and ${syncGrid} the first tab of the second row.`,
    repeat: 'Take a screenshot, scroll a little less than one screen, and repeat down to the last pair. '
      + 'Each row must be whole in at least one screenshot. Seeing a row twice is fine.',
    good: {
      title: 'Good',
      why: 'Row whole in screenshot\u00a02',
      told: 'Good: a row that is cut at the bottom of screenshot 1 is whole in screenshot 2.',
    },
    tooFar: {
      title: 'Too far',
      why: 'Row cut in both screenshots',
      told: 'Too far: the same row is cut at the bottom of screenshot 1, and again at the top of screenshot 2.',
    },
    twoScreenshots: ['Screenshot 1', 'Screenshot 2'],
    untilTheEnd: 'Until the end, do not upgrade a pair, get a new one or change the sort.',
    whole: 'Do not crop the pictures.',
    optional: 'Optional:',
    sameThere: 'do the same on the Sync Grid tab, for the energy caps.',
    iPhone: 'On an iPhone, tap Done once and wait: nothing moves at first.',
  },
  bar: {
    nothing: 'No picture arrived. If you chose some, try again with fewer at a time.',
    waiting: 'Waiting for your pictures',
    reading: (now: number, of: number) => `Reading ${now} of ${of}`,
  },
};
