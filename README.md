# SyncPairsScanner

Reads your Pokémon Masters EX sync pairs from screenshots of the game, and gives you a tracker save to import on [SyncPairsTracker](https://pomasters.github.io/SyncPairsTracker/).

**<https://jrazorx.github.io/SyncPairsScanner/>**

1. Take screenshots of the Upgrades screen, from the top of the list to the bottom. The page shows you how, with the path in the language of your game.
2. Pick them all at once. The page reads every pair and its progress, and shows you each tile that it is not sure of.
3. Copy the tracker save, and import it on SyncPairsTracker. If you also give your old save, the page first shows you everything that went down.

It is free, with nothing to install and no account. Your screenshots never leave your device: the browser itself refuses to let the page send anything.

It works on phones, tablets and computers. It needs iOS 15.5, Chrome 111, Firefox 114 or Samsung Internet 22, or newer.

## Building and testing

You need git and [Node.js](https://nodejs.org) 24 or newer.

```sh
npm ci                  # the exact versions of package-lock.json
npx playwright install  # the browsers of the page tests, only once

npm run check           # the types
npm test                # the engine and the update job
npm run build           # makes dist/index.html, the whole scanner in one file
npm run test:build      # the built file, and every file of this repository
npm run test:page       # the built page, in the engines of Chrome, Firefox and Safari
```

Open `dist/index.html` in a browser to use what you have just built. The last two commands test this very file, so build it again after each change. The tests run three at a time, and `TEST_WORKERS` changes this number.

The [glossary](GLOSSARY.md) holds the words of this project, [docs/adr](docs/adr) its lasting decisions, and [the spec](https://github.com/jrazorx/SyncPairsScanner/issues/20) everything that the scanner has to do. No picture of the game goes into this repository, not even in a test: [here is why](docs/adr/0001-publish-points-not-pictures.md).

## For the owner

### How a change goes online

By itself. Each push on `main` runs every test, then publishes the very file that they tested. If one fails, the site stays as it is. On any other branch, only the tests run. Players have nothing to do: they get the new version within about ten minutes.

Two things in the settings of this repository have to stay as they are:

- In **Settings > Pages**, the source is **GitHub Actions**.
- No rule asks for a pull request on `main`: it would block the update job, which writes there by itself.

### Taking the site down

If a rights holder asks for it, make the repository private the same day: **Settings > General**, then at the very bottom, in the **Danger Zone**, **Change visibility**. The site goes with it, and so do the code, the data and the issues. There is nothing else to take down, because the site has no other host.

Then check that its address no longer opens. A browser that has just shown the page can keep its own copy for ten minutes. The repository loses its stars, and the copies that other people made of it on GitHub, its forks, stay public.

This is how it goes on GitHub's free plan. A paid plan lets a private repository have a site. There, first switch the workflows off in **Settings > Actions > General**, because the next one would publish the site again, then choose **Unpublish site** in **Settings > Pages**.

To bring the site back, make the repository public in the same place, and look at the source in **Settings > Pages** again. Then publish: **Actions > CI > Run workflow**, on `main`.

### Making the data again

`npm run data` downloads the pair list of SyncPairsTracker and the game data of Pokebip as they are now, and writes what the scanner needs of them in `data/`. It names the pairs that are new or changed, and those with a problem, which do not stop the others. To keep what it downloads and read it again the next time, name a folder: `npm run data -- --copy <folder>`. Pictures of the game go into this folder, so it cannot be inside this repository.

Wrong data would make wrong tracker saves. So the command writes nothing, and says why, when a whole source looks wrong:

- A source does not open, or something in it is missing or not known to the scanner, such as a new type.
- The two sources disagree on the role, the type or the stars of more than 5 pairs.
- At once, more than 5 pairs are gone, can no longer be read, or lost something that the game never takes back, such as EX or a superawakening.

The last case is nearly always a mistake of the source: in two years, SyncPairsTracker's list never lost more than one pair at a time. When so many pairs really did change, remove `data/pairs.json` and run the command again. It then has nothing to compare with.

## Notice

Unofficial fan project: free, no ads, no donations. Not affiliated with or endorsed by DeNA, The Pokémon Company, Nintendo, Creatures Inc. or GAME FREAK inc.

©DeNA ©Pokémon/Nintendo/Creatures/GAME FREAK. TM, ®, and character names are trademarks of Nintendo.

Rights holders: please [open an issue on GitHub](https://github.com/jrazorx/SyncPairsScanner/issues) if something should be removed.

Credits: SyncPairsTracker (pair list, icons), Pokebip (portraits used to compute the reference points, game data).

Host: GitHub, Inc., 88 Colin P Kelly Jr St, San Francisco, CA 94107.
