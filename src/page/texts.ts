// Every sentence of the page, with one section per block. They use the words of GLOSSARY.md, or the plainer ones that the
// spec allows. What shows before the script is in index.html.
export const texts = {
  insideApp: 'This page is open inside another app, where choosing pictures may not work. Please open it in Chrome or Safari.',
  screenshots: {
    title: 'Screenshots',
    choose: 'Choose your screenshots',
    add: 'Add screenshots',
    nothing: 'No picture arrived. If you chose some, try again with fewer at a time.',
    tiles: (count: number) => (count === 0 ? 'No tile found.' : count === 1 ? '1 tile' : `${count} tiles`),
    strip: (file: string) => `Tiles of ${file}`,
    setAside: {
      'cannot be opened': (file: string) => `${file} could not be opened.`,
      'cannot be read': (file: string) => `${file} could not be read.`,
    },
  },
  bar: {
    waiting: 'Waiting for your pictures',
    reading: (now: number, of: number) => `Reading ${now} of ${of}`,
  },
};
