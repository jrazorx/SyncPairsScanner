// Every sentence of the page, with one section per block. They use the words of GLOSSARY.md, or the plainer ones that the
// spec allows. What shows before the script is in index.html.
export const texts = {
  screenshots: {
    title: 'Screenshots',
    choose: 'Choose your screenshots',
    add: 'Add screenshots',
    tiles: (count: number) => (count === 0 ? 'No tile found.' : count === 1 ? '1 tile' : `${count} tiles`),
    strip: (file: string) => `Tiles of ${file}`,
    setAside: {
      'cannot be opened': (file: string) => `${file} could not be opened.`,
    },
  },
  instructions: {
    title: 'How to take them',
    language: 'My game is in',
    open: 'Open the EX Role tab, with no filter, and scroll to the very top.',
    repeat: 'Take a screenshot, scroll a little less than one screen, and repeat down to the last pair. '
      + 'The last whole row must show again at the top of the next screenshot.',
    untilTheEnd: 'Until the end, do not upgrade a pair, get a new one or change the sort.',
    whole: 'Do not crop the pictures.',
    optional: 'Optional:',
    sameThere: 'do the same on the Sync Grid tab, for the energy caps.',
  },
};
