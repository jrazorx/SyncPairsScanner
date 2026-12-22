# Which reference images cover every look a tile can take?

Research for [ticket #3][t3], read on 2026-12-22, when the game was at version 2.75.

- A **link** is the source I read for that claim. Links to files and code point to a fixed commit.
- **Counts** compare the tracker's [list of 679 pairs][list] with the file list of each source. I opened about 200 small public pictures, not whole folders.
- *Checked on real tiles* marks a comparison with the private screenshots, made on this computer only. This page gives general results and never what the box contains.
- *Deduced* marks my own reasoning. *Not verified* marks what I could not check.

Two words used below: a **trainer portrait** is the picture of the trainer alone, and a **Pokémon picture** is the picture of the Pokémon alone, both without the rest of the tile.

## The answer

**Take the game's own small pictures, from the public copy kept by [Pokebip][pkb].** It is the only source I found with every look of every pair in the list.

| What the scanner needs | Pokebip |
|---|---|
| Every look | Yes: all the looks of the 667 pairs whose trainer is not customised, and the Pokémon of all 679 pairs |
| The trainer and the Pokémon apart | Yes: two separate files |
| No background | Yes: both are transparent around the drawing |
| New pairs quickly | Yes: usually within about an hour of a game version |
| Readable from our own site | Yes, technically |
| A licence | **No. No source has one** |

**Looks left uncovered**

1. **The player's own avatar: 12 pairs.** The Player's pairs show a customised trainer, so no fixed picture can exist. Their Pokémon pictures are covered, and [they are enough for 8 of the 12](#the-players-12-pairs).
2. **The base pose with the EX outfit: no picture anywhere**, for any of the 475 pairs that have an EX outfit. The game's own files have none either, so I do not expect a tile to show it (*deduced*).

**What the tracker's reference icons miss** is mainly one look: the EX pose in the normal outfit, for 475 pairs ([details](#what-the-trackers-reference-icons-miss)).

**The open problem is the terms.** The pictures belong to the game's owners, whose terms forbid copying and publishing them. Every source is in the same situation, so choosing another one would not help. The owner has to decide what the scanner may publish ([see below](#a-question-for-its-own-ticket)).

**If Pokebip stops one day**, PoMaTools has almost all the same pictures up to version 2.67, and the MaNeRz library up to 2.72. For newer pairs, only the tracker's reference icons remain.

## The looks a tile can take

| Look | When | Pairs that have it | Shown by the tracker |
|---|---|---|---|
| **Normal**: base pose, normal outfit | Before EX | 667 | 667 |
| **EX pose**, normal outfit | At EX | 656 | 181 |
| **EX outfit**, EX pose | At EX, if the player turns it on | 475 | 475 |
| Total | | 1,798 | 1,323 |

The counts leave out the Player's 12 pairs. They come from the fields `syncPairEXPose` and `syncPairEXColor` of the [tracker's list][list]. So 475 pairs have three looks, 181 have two, and 11 have one.

- **The game's announcements agree.** Reaching EX changes the trainer's pose, and lets the player switch to the "EX Style" ([DeNA, 2020][dena-ex]). That style is a special colour of the outfit, and some pairs have none ([DeNA, 2025][dena-style]).
- **The game's files agree.** Apart from chat stickers, Pokebip's [portrait folder][pkb-trainer] has only these three kinds of 128 px portraits. The "special poses" of some trainers belong to the [Photo Creator][dena-pose].
- **An EX pair can appear without its EX outfit** (*checked on real tiles*). So compare each tile with every look of a pair, whatever its stars.

Three other things can change the Pokémon on a tile:

- **Evolution.** In 27 pairs, the Pokémon evolves. That adds 40 pictures for the earlier stages ([game table][evo]). Pokebip has all of them, the tracker none.
- **Form.** The two Rosa (Academy) & Deerling pairs have different Pokémon pictures, and so do the two Victor (Academy) & Urshifu pairs. For Alcremie, see [the Player's 12 pairs](#the-players-12-pairs).
- **Five-sided frame.** It holds the same Pokémon picture, drawn larger (*checked on real tiles*).

## The sources compared

### What each one has

| Source | Trainer portraits with a transparent background | Pokémon pictures on their own | Normal (of 667) | EX pose (of 656) | EX outfit (of 475) | Pokémon (of 679) |
|---|---|---|---|---|---|---|
| **[Pokebip][pkb]** | Yes | Yes | **667** | **656** | **475** | **679** |
| [MaNeRz library][mnz] | Yes | Yes | 653 | 639 | 458 | 669 |
| [PoMaTools][pmt] | Yes | Yes | 629 | 611 | 434 | 635 |
| [gamepress][gpr] | Yes | Yes | 547 | 497 | 332 | 605 |
| [pokemaster-tool][psh] | Yes | Yes | 667 | 0 | 0 | 657 |
| [SyncPairsTracker][trk] | No: merged into one picture | No | 667 | 181 | 475 | 679 |
| [ScoutSimulator][sct] | No: merged into one picture | No | 667 | 181 | 475 | 679 |
| [SyncPairEditor][spe] | Full body only | Full body only | 342 | 2 | 131 | 361 |
| [EXMasters][exm] | Full body only | Full body only | Not counted | Not counted | Not counted | Not counted |
| [Serebii][sereb] | Yes, wider framing | *Not verified* | Not counted | 0 | 462 | Not counted |

- **Transparency** was checked on samples: 33 portraits and 14 Pokémon pictures from Pokebip, 1 to 13 pictures from each other source.
- **Four copies of the same files.** One sample portrait is identical, byte for byte, on Pokebip, PoMaTools, MaNeRz and gamepress. So these are the game's own files (*deduced*).
- **PoMaTools** uses its own numbering. I matched it through identical files, so its figures are minimums.
- **pokemaster-tool** has separate portraits for the normal look only, and 9 of them were cut by hand out of full-body pictures. It also has merged pictures, copied from the tracker.
- **ScoutSimulator** uses the same file names as the tracker. On the samples I opened, it shows the same look on a background like the game's, so I gave it the tracker's figures (*deduced*).
- **EXMasters** lists 629 pairs. It also has merged pictures, with one look per pair at EX.
- **Not counted at all**, because they refuse automated reading: Bulbapedia, the Fandom wiki, The Spriters Resource, PokéWiki and 52poke. Game8 answered with an empty page.

### Terms, access and updates

| Source | Licence or terms, as published | Can another site read it? | Delay after a game version |
|---|---|---|---|
| **Pokebip** | None in its repository. Its website has a [charter][charter] that I could not read | Yes | **Median 0.8 h**, worst 7.1 h |
| MaNeRz library | None | Yes | 23 days for 2.72, nothing since |
| PoMaTools | None | Yes | 20 days for 2.67, nothing since |
| gamepress | None | Yes | Stopped in November 2024 |
| pokemaster-tool | MIT for the code. Its [notice][psh-notice] says the pictures are not covered | Yes on GitHub, no on its own site | 9 h to 7 days |
| SyncPairsTracker | None | Yes | Median 9.5 h, worst 10 days |
| ScoutSimulator | None | Yes | Median 11.4 h, worst 10.5 days |
| SyncPairEditor | None | Yes | Not measured |
| EXMasters | [Its terms][exm-terms] forbid copying, modifying and distributing without permission | Yes | Nothing for 2.71 and later |
| Serebii | Its pages claim copyright on all their content | No | Not measured |

- **"Can another site read it?"** I asked each server for a picture as if I were a page on another site. "Yes" means its answer carries `Access-Control-Allow-Origin: *`. That is a technical permission, not a legal one.
- **Delays** run from the release time in [Pokebip's list of versions][dates] to the first change of the picture folder after it. They cover versions 2.60 to 2.75 for Pokebip and the tracker, 2.65 to 2.75 for ScoutSimulator, and 2.72 to 2.75 for pokemaster-tool.
- For the last five versions, I also checked that Pokebip's first change already held every look of every new pair.

## What the tracker's reference icons miss

| Missing | Pairs | Why |
|---|---|---|
| **The EX pose in the normal outfit** | 475 | A pair has at most one reference icon at EX, and it shows the EX outfit when the pair has one. I checked 8 of them: 7 agree, and one is too close to tell |
| The Pokémon before it evolves | 27 | Only the last stage is shown |
| The player's avatar | 12 | The default avatar is shown |
| The game's background | 679 | It is painted in the colour of the type |
| Separate pieces | 679 | Trainer, Pokémon and background are one picture |

**The first line matters most, and someone has measured it.** In its author's tests, pokemaster-tool ranked the right trainer only [about 250th of 617][psh-250]. The author's explanation: EX changes both the portrait and the background. With references made for EX, the trainer became more reliable.

## How to use Pokebip's pictures

### Addresses

All start with `https://pokemon.brybry.ch/masters/data/actor/`.

| Picture | Path |
|---|---|
| Normal look | `Trainer/<id>/<id>_128.png` |
| EX pose | `Trainer/<id>_expose/<id>_expose_128.png` |
| EX outfit | `Trainer/<id>_01_expose/<id>_01_expose_128.png` |
| Pokémon | `Monster/<id>/<id>_128.png` |

`<id>` is the tracker's `trainerActorId` or `pokemonActorId`. There are two exceptions:

- **Eight pairs borrow the portrait of a generic character**: Helena & Haunter, Kali & Azumarill, Eve & Eevee, Katherine & Slurpuff, Petey & Pikachu, Blossom & Kirlia, Teddy & Rellor, Linnea & Aromatisse. The game table [ReplaceActorKeyword][rak] gives the id to use, and [Pokebip's own code][pkb-code] does the same. Without it, these eight look missing.
- **Blue & Arcanine** has `_02` instead of `_01`. The tables [TrainerDress][td] and [ActorDress][ad] give the outfit's id for every pair.

One trap: an EX outfit file belongs to a trainer, but not always to all of that trainer's pairs. Leaf's is for Leaf & Eevee, not for Leaf & Beedrill. So trust the tracker's `syncPairEXColor`, not the existence of the file.

### Which size

Take the 128 px files: they are the drawings shown on tiles. The 256 px Pokémon is another drawing, and the 256 px trainer is framed differently (*checked on real tiles*).

### Which background

The [recognition research][rt] names the background as a risk. Transparent pictures give two ways out:

1. **Ignore the transparent pixels** when comparing. The [check below](#check-on-real-tiles) does this.
2. **Rebuild the tile** by placing the portrait on the game's own background. The MaNeRz library has the four of them as separate files: [bronze][bg-bronze], [silver][bg-silver], [gold][bg-gold] and [rainbow][bg-ex]. By eye, they match real tiles at 3★ (bronze), 5★ (gold) and EX (rainbow). Silver for 4★ is *deduced*.

Some Pokémon pictures fill almost the whole square, so also cut them to the shape of the tile's circle.

### Why both halves are needed

- Together, a portrait and a Pokémon picture always name one pair only, among the 667 pairs and in every look (*counted*).
- Alone, they often do not: 309 of the 667 pairs share their portrait with another pair, and 274 of the 679 share their Pokémon picture.

### Weight

There are 1,997 files, for 31.8 MB: 1,432 portraits and 565 Pokémon pictures. That is too heavy for a phone. A build step should shrink them into small reference data, which the [recognition research][rt] estimates at 1 to 5 MB.

Only that step needs the addresses above, so replacing the source later means changing one naming rule (*deduced*).

## Check on real tiles

I compared a few real tiles with the sampled pictures. The score is the typical colour difference (root mean square) on the opaque pixels, from 0 (identical) to 255.

| | Right picture first | Difference with the right picture | Difference with the closest wrong one |
|---|---|---|---|
| Trainer, among 33 portraits | 14 of 14 | 16 to 27 | 47 to 72 |
| Pokémon, among 14 pictures | 12 of 12 | 14 to 29 | 50 to 63 |

- **This shows that these are the right pictures.** It does not prove recognition: the tiles were few, and I chose them by hand. [Ticket #9][t9] will do that.
- "Wrong" means another trainer. Two looks of the same trainer can be almost identical.

Starting values for the prototype, measured on screenshots of 720 × 1560 px. The unit is the distance between two columns of tiles, about 156 px there.

| Picture | Drawn size | Its corner, from the portrait's top left corner |
|---|---|---|
| Trainer portrait | 0.93 | - |
| Pokémon in a circle | 0.32 | 0.52 right, 0.52 down |
| Pokémon in a five-sided frame | 0.40 | 0.46 right, 0.48 down |

## The Player's 12 pairs

The game's tables list [hair][hero-hair], [outfits][hero-cloth] and [skin colours][hero-skin] for the avatar, so the phone probably draws it (*deduced*). Only the Pokémon can be compared.

| Pokémon | Does an ordinary pair have the same picture? |
|---|---|
| Torchic, Cobalion, Regirock, Mesprit, Registeel, Poipole | No: the Pokémon alone names the pair |
| Alcremie (two entries) | No, but the tracker does not say how to tell the two entries apart |
| Solgaleo | Yes: Lillie (Anniversary 2024). The role differs |
| Buzzwole | Yes: Guzma (Special Costume). The role differs |
| Pikachu | Yes: four pairs. Ash & Pikachu even has the same role |
| Raikou | Yes: Ethan (Champion), with the same role |

- For the last four, the scanner must also conclude that the trainer is none of the known ones. That is weaker proof, so a doubtful reading is safer when the role does not settle it.
- **Alcremie.** The tracker's two entries have the same ids and the same 28 reference icons. The [game's table][trainers] holds seven Alcremie pairs for the Player, each with its own picture. Six seem to have come with version 2.41 and one with 2.53, like the two entries (*deduced* from their release codes). Whether that settles which entry is which is *not verified*.

## Terms

This is what the published texts say, not legal advice.

- **The game's owners.** DeNA's [terms of use][dena] allow personal, non-commercial use on one's own device. Beyond that, "you may not copy, modify, translate, distribute, transmit, publish, republish" its content.
- **No licence does not mean free to use.** Default copyright applies, and others may only view and fork the repository ([GitHub][gh-lic]).
- **A licence on a copy would not be enough**, because fan sites cannot license drawings they do not own (*deduced*).
- **What others do.** [scipocketex.com][sci] loads its pictures straight from Pokebip, and the tracker publishes copies. That is common practice, not permission.
- **Traffic.** GitHub Pages serves Pokebip's copy, with a [soft limit of 100 GB a month][gh-pages]. That is about 3,100 full downloads. The copy also weighs 1.6 GB, above the documented limit of 1 GB, so its address may change one day (*deduced*). Players' phones should not load pictures from there.

## A question for its own ticket

**What may the scanner publish?** The map leaves "Licence, credits and fan-project notice" open until the source is known. It now is.

| Option | For | Against |
|---|---|---|
| Load Pokebip's files on each phone | We publish no picture | 31.8 MB per player, and it breaks when Pokebip moves |
| Publish a copy of the pictures | Works without Pokebip | Republishes the artwork, which the terms forbid |
| Publish only small reference data computed from them | Light, works without Pokebip, publishes the least | Still made from the artwork |

I recommend the third option. The ticket should also settle the credits, the notice, and whether to ask Pokebip first.

## What this changes in other tickets

- **[Ticket #9][t9], identify every pair.** Start from Pokebip's pictures rather than from the tracker's reference icons. Two scanners for this game already exist, which the [recognition research][rt] had not found. I read their code but ran neither:
  - [pokemaster-tool][psh-match] finds tiles by the [bright gaps between them][psh-grid], then compares both halves with a small neural network. It runs on a server, and its author [only enables it for local development][psh-local]. The code is under MIT, so it can be reused with credit.
  - [Escaner-Pokemon-Masters-EX][esc] runs in the browser. It [shrinks each tile to 48 × 48 px][esc-48] and compares it with the tracker's [5★ and EX reference icons][esc-icons]. Its readme asks the player to check the results. It has no licence.
- **[Ticket #10][t10], read the marks, and [ticket #13][t13], reference data.** Most marks do not have to be cut out of private screenshots. The tracker has the ten sync level marks as [separate pictures][marks] (`1.png` to `5.png`, `1_2.png` to `5_2.png`), and the MaNeRz library has the game's [stars][star] and [EX star][star-ex]. By eye, they look like those on real tiles. I found no picture of the small digits in the band, such as `65/66`. The terms are the same as above.
- **[Ticket #13][t13], new pairs.** Pokebip usually has the pictures some nine hours before the tracker adds the pairs and their reference icons.

## What I could not verify

- **Pokebip's own rules.** The `robots.txt` of www.pokebip.com refuses our automated reader, so I did not read its [charter][charter]. A person should read it. I had opened the site's home page once before I saw this.
- **Whether a player can go back to the base pose at EX.** [Serebii][sereb] says that both the pose and the outfit can be switched. DeNA only mentions the outfit. All three looks are covered either way.
- **Other screens.** All the real tiles come from one phone.
- **Which pairs have a five-sided frame.** The 22 pairs that the tracker tags with Terastallization seem to match.
- **Two pairs to watch.** Blossom & Kirlia and Linnea & Aromatisse have an EX pose portrait on Pokebip, but no EX pose in the tracker's list.
- **How complete the pictures are inside.** I compared file names, and opened only samples.

## Sources

- **Pairs and looks**: [the tracker's list][list], DeNA's announcements of [2020][dena-ex], [2024][dena-pose] and [2025][dena-style]
- **Game tables, as copied by Pokebip**: [ReplaceActorKeyword][rak], [TrainerDress][td], [ActorDress][ad], [MonsterEvolution][evo], [release dates][dates]
- **Pictures**: [Pokebip][pkb], [MaNeRz library][mnz], [PoMaTools][pmt], [gamepress][gpr], [pokemaster-tool][psh], [SyncPairsTracker][trk], [ScoutSimulator][sct], [SyncPairEditor][spe], [EXMasters][exm], [Serebii][sereb]
- **Terms**: [DeNA][dena], [GitHub on missing licences][gh-lic], [GitHub Pages limits][gh-pages], [EXMasters][exm-terms], [pokemaster-tool's notice][psh-notice]
- **Recognition**: [the research for ticket #2][rt], [pokemaster-tool's matcher][psh-match], [Escaner-Pokemon-Masters-EX][esc]

[t3]: https://github.com/jrazorx/SyncPairsScanner/issues/3
[t9]: https://github.com/jrazorx/SyncPairsScanner/issues/9
[t10]: https://github.com/jrazorx/SyncPairsScanner/issues/10
[t13]: https://github.com/jrazorx/SyncPairsScanner/issues/13
[rt]: https://github.com/jrazorx/SyncPairsScanner/blob/e11e6ef4e94fc18eccc248cdcdb450a00621ae51/docs/research/recognition-techniques.md
[list]: https://github.com/pomasters/SyncPairsTracker/blob/5a58e93ddaca6dddf4fb71127691c8ea409b2085/js/syncpairs.json
[trk]: https://github.com/pomasters/SyncPairsTracker/tree/5a58e93ddaca6dddf4fb71127691c8ea409b2085/icons
[marks]: https://github.com/pomasters/SyncPairsTracker/tree/5a58e93ddaca6dddf4fb71127691c8ea409b2085/images
[pkb]: https://github.com/Pokebip-com/Pokebip-com.github.io/tree/7034721648798a44d7f84be5b9165d3431e6788a/masters/data/actor
[pkb-trainer]: https://github.com/Pokebip-com/Pokebip-com.github.io/tree/7034721648798a44d7f84be5b9165d3431e6788a/masters/data/actor/Trainer
[pkb-code]: https://github.com/Pokebip-com/Pokebip-com.github.io/blob/7034721648798a44d7f84be5b9165d3431e6788a/masters/js/utils.js#L330-L347
[rak]: https://github.com/Pokebip-com/Pokebip-com.github.io/blob/7034721648798a44d7f84be5b9165d3431e6788a/masters/data/proto/ReplaceActorKeyword.json
[td]: https://github.com/Pokebip-com/Pokebip-com.github.io/blob/7034721648798a44d7f84be5b9165d3431e6788a/masters/data/proto/TrainerDress.json
[ad]: https://github.com/Pokebip-com/Pokebip-com.github.io/blob/7034721648798a44d7f84be5b9165d3431e6788a/masters/data/proto/ActorDress.json
[evo]: https://github.com/Pokebip-com/Pokebip-com.github.io/blob/7034721648798a44d7f84be5b9165d3431e6788a/masters/data/proto/MonsterEvolution.json
[dates]: https://github.com/Pokebip-com/Pokebip-com.github.io/blob/7034721648798a44d7f84be5b9165d3431e6788a/masters/data/custom/version_release_dates.json
[trainers]: https://github.com/Pokebip-com/Pokebip-com.github.io/blob/7034721648798a44d7f84be5b9165d3431e6788a/masters/data/proto/Trainer.json
[hero-hair]: https://github.com/Pokebip-com/Pokebip-com.github.io/blob/7034721648798a44d7f84be5b9165d3431e6788a/masters/data/proto/HeroCustomizeHair.json
[hero-cloth]: https://github.com/Pokebip-com/Pokebip-com.github.io/blob/7034721648798a44d7f84be5b9165d3431e6788a/masters/data/proto/HeroCustomizeCloth.json
[hero-skin]: https://github.com/Pokebip-com/Pokebip-com.github.io/blob/7034721648798a44d7f84be5b9165d3431e6788a/masters/data/proto/HeroSkinColor.json
[charter]: https://www.pokebip.com/page/charte
[pmt]: https://github.com/pomatools/pomatools.github.io/tree/47943a730951580152bae7fa3d223c9ac97f80b1/assets/img
[mnz]: https://github.com/MaNeRz/Pokemon-Masters-EX-Asset-Library/tree/a7fef5f34b9007ff7b8e4ab2dc92f44940fbd668
[bg-bronze]: https://github.com/MaNeRz/Pokemon-Masters-EX-Asset-Library/blob/a7fef5f34b9007ff7b8e4ab2dc92f44940fbd668/UI/Shared/Common/Backgrounds/Unit%20Cell%20BG%20Bronze.png
[bg-silver]: https://github.com/MaNeRz/Pokemon-Masters-EX-Asset-Library/blob/a7fef5f34b9007ff7b8e4ab2dc92f44940fbd668/UI/Shared/Common/Backgrounds/Unit%20Cell%20BG%20Silver.png
[bg-gold]: https://github.com/MaNeRz/Pokemon-Masters-EX-Asset-Library/blob/a7fef5f34b9007ff7b8e4ab2dc92f44940fbd668/UI/Shared/Common/Backgrounds/Unit%20Cell%20BG%20Gold.png
[bg-ex]: https://github.com/MaNeRz/Pokemon-Masters-EX-Asset-Library/blob/a7fef5f34b9007ff7b8e4ab2dc92f44940fbd668/UI/Shared/Common/Backgrounds/Unit%20Cell%20BG%20EX.png
[star]: https://github.com/MaNeRz/Pokemon-Masters-EX-Asset-Library/blob/a7fef5f34b9007ff7b8e4ab2dc92f44940fbd668/UI/Shared/Common/Icons/Icon%20Star%20M.png
[star-ex]: https://github.com/MaNeRz/Pokemon-Masters-EX-Asset-Library/blob/a7fef5f34b9007ff7b8e4ab2dc92f44940fbd668/UI/Shared/Common/Icons/Icon%20Star%20M%20EX.png
[gpr]: https://github.com/gamepress/jsons/tree/28a5fb0f4aacc3133dd7c4a0bddc28dcd439b9a1
[psh]: https://github.com/teasheep/pokemaster-tool/tree/929d66b97ca28ac1d760f4ee6c02fceb7cf8665b/public/reference
[psh-notice]: https://github.com/teasheep/pokemaster-tool/blob/929d66b97ca28ac1d760f4ee6c02fceb7cf8665b/NOTICE
[psh-match]: https://github.com/teasheep/pokemaster-tool/blob/929d66b97ca28ac1d760f4ee6c02fceb7cf8665b/src/lib/server/embed-matcher.ts
[psh-250]: https://github.com/teasheep/pokemaster-tool/blob/929d66b97ca28ac1d760f4ee6c02fceb7cf8665b/src/lib/server/embed-matcher.ts#L163-L166
[psh-grid]: https://github.com/teasheep/pokemaster-tool/blob/929d66b97ca28ac1d760f4ee6c02fceb7cf8665b/src/lib/server/grid-detect.ts
[psh-local]: https://github.com/teasheep/pokemaster-tool/blob/929d66b97ca28ac1d760f4ee6c02fceb7cf8665b/src/app/api/match-grid/route.node.ts#L47-L48
[sct]: https://github.com/pomasters/ScoutSimulator/tree/93438adcf41123ec19637a4fc9f0b8ce90a3c674/icons
[spe]: https://github.com/pomasters/SyncPairEditor/tree/4583ba4802fc522603b3334fb571dc4c62964817/v
[esc]: https://github.com/Jofremou/Escaner-Pokemon-Masters-EX/tree/2a6b8dab420ebc50d7e51f96cfa982ffda4b9ac0
[esc-48]: https://github.com/Jofremou/Escaner-Pokemon-Masters-EX/blob/2a6b8dab420ebc50d7e51f96cfa982ffda4b9ac0/app.js#L833
[esc-icons]: https://github.com/Jofremou/Escaner-Pokemon-Masters-EX/blob/2a6b8dab420ebc50d7e51f96cfa982ffda4b9ac0/app.js#L1223
[exm]: https://exmasters.net/
[exm-terms]: https://exmasters.net/terms
[sereb]: https://www.serebii.net/pokemonmasters/exstar.shtml
[sci]: https://scipocketex.com/
[dena]: https://pokemonmasters-game.com/en-US/terms_of_use
[dena-ex]: https://pokemonmasters-game.com/en-US/announcements/Update_2080_1W_6
[dena-pose]: https://pokemonmasters-game.com/en-US/announcements/Update_6110_1W_4
[dena-style]: https://pokemonmasters-game.com/en-US/announcements/Update_7070_1W_2
[gh-lic]: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
[gh-pages]: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
