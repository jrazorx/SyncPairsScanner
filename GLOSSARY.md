# SyncPairsScanner

Reads a player's Pokémon Masters EX sync pairs from screenshots of the game, and produces a tracker save to import on SyncPairsTracker.

## Language

### Sync pairs

**Sync pair**:
A trainer and Pokémon combination, as listed on SyncPairsTracker. "Pair" is an accepted short form.
_Avoid_: Duo, unit

**Box**:
All the sync pairs one player owns.
_Avoid_: Collection, roster, inventory

**Move level**:
How far a sync pair's moves have been leveled, from 1/5 to 5/5.
_Avoid_: Sync level, level (alone)

**Superawakening level**:
The level some sync pairs gain after move level 5/5, from 1 to 5. Written 6/5 to 10/5, because it continues the move level.
_Avoid_: Sync level, awakening

**Stars**:
A sync pair's current star count, from its base rarity up to 6★, where 6★ is shown as EX.
_Avoid_: Rarity (that is only the starting count), potential

**Role**:
A sync pair's part in battle, such as Strike, Support or Tech, shown as an icon on its tile. It never changes.
_Avoid_: EX Role (that is the second role, which has to be unlocked)

**EX Role**:
The second role an EX sync pair can unlock, shown as R.
_Avoid_: Role EX, R

**Energy cap**:
The most energy a sync pair can spend on its sync grid, from 60 to 70. Written +2E to +10E when it is above 60.
_Avoid_: Grid expansion (a filter on SyncPairsTracker, about something else), grid level

**Look**:
How a sync pair's trainer appears in the game, depending on the outfit and pose the player picked.
_Avoid_: Skin, style, costume

### Scanning

**Upgrades screen**:
The game's screen that lists the whole box as tiles, with one tab per kind of upgrade. The scanner reads two of its tabs: EX Role and Sync Grid.
_Avoid_: Enhance screen, list screen

**Screenshot**:
A whole picture of the Upgrades screen, taken by the player and given to the scanner.
_Avoid_: Capture, photo

**Set-aside picture**:
A picture the player gave that the scanner cannot use, such as a cropped one or another tab. It is shown with the reason, and never stops the scan.
_Avoid_: Rejected, invalid, error

**Scan**:
All the screenshots a player gives for one tracker save, in any order and in one or several picks, with the readings they produce.
_Avoid_: Session, upload, import

**Complete scan**:
A scan that accounts for every sync pair the game counts: each one has a tile whose pair is sure, or was settled by the player.
_Avoid_: Full scan, finished scan

**Last scan**:
The scan that stays on the player's device, with their answers and the baseline they gave, until they start a new one.
_Avoid_: Saved scan (a save is what SyncPairsTracker imports), history

**Tile**:
The square that shows one sync pair on the Upgrades screen. Not one of the tiles of a sync grid, which the scanner never reads.
_Avoid_: Icon, card, cell

**Reference icon**:
SyncPairsTracker's own picture of a sync pair at a given star count.
_Avoid_: Icon (alone), template, sprite

**Reference image**:
A picture of one trainer or one Pokémon, in one look, that the reference points are taken from.
_Avoid_: Reference icon (that one shows the whole pair), template, sprite

**Reference points**:
The colours of a reference image at a few scattered places, too few to recognise the picture. The scanner compares tiles with them.
_Avoid_: Mosaic, thumbnail, fingerprint

**Reference data**:
Everything the scanner knows about the sync pairs before it reads a screenshot: their names, their reference points, what their tiles can show, and what SyncPairsTracker accepts for them.
_Avoid_: Database, pair list (that one is SyncPairsTracker's)

**Reading**:
What the scanner understood from one tile: which sync pair it shows, and the progress that is visible on it.
_Avoid_: Detection, match, result

**Doubtful reading**:
A reading the scanner is not sure of, that another reading contradicts, or that shows something impossible in the game. The player is asked to check it.
_Avoid_: Error, low confidence

**Misreading**:
A reading that is wrong: the tile shows another sync pair, or another progress. It can be doubtful or not.
_Avoid_: Error, bug, doubtful reading (that one is often right)

**Report**:
What a player sends so that the scanner can be corrected, with their screenshots: a misreading, a reading that is right but doubtful, or a screenshot that could not be read.
_Avoid_: Feedback, follow-up list (that one is for the player)

**Missing pair**:
A sync pair that the game counts, but that no screenshot shows whole. The scanner knows how many there are and where in the list, not which ones.
_Avoid_: Unseen pair (that one is known by its name), not owned

**Unknown pair**:
A sync pair that the reference data does not have yet, often because it just came out in the game. The scanner sees its tile but cannot name it.
_Avoid_: New pair (a pair of the box that is not in the baseline), missing pair, unseen pair

### Tracking

**Tracker save**:
A copy of one player's SyncPairsTracker state: which sync pairs they own and how far each has progressed.
_Avoid_: Export, JSON, backup

**Baseline**:
The tracker save the player already had before the scan. Regressions are measured from it, and it gives what no screenshot shows.
_Avoid_: Previous save, old JSON

**Unseen pair**:
A sync pair of the baseline that no screenshot shows. It may be one of the missing pairs, so only a complete scan proves that it is not in the box.
_Avoid_: Missing pair (only the number of those is known), lost pair

**Regression**:
A sync pair whose move level, superawakening level, stars, EX Role or energy cap is lower than in the baseline, or that is in the baseline when a complete scan proves that it is not in the box.
_Avoid_: Downgrade, loss

**Follow-up list**:
What the player still has to complete on SyncPairsTracker after the import, because the tracker save could not hold it or the scanner was not sure. It is a text that the player keeps.
_Avoid_: To-do list, report, warnings
