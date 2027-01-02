// Every sentence of the page, with one section per block. They use the words of GLOSSARY.md, or the plainer ones that the
// spec allows. What shows before the script is in index.html.
export const texts = {
  screenshots: {
    title: 'Screenshots',
    choose: 'Choose your screenshots',
    add: 'Add screenshots',
    tiles: (count: number) => (count === 1 ? '1 tile' : `${count} tiles`),
    strip: (file: string) => `Tiles of ${file}`,
  },
};
