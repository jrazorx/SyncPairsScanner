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

**Tile**:
The square that shows one sync pair on the Upgrades screen. Not one of the tiles of a sync grid, which the scanner never reads.
_Avoid_: Icon, card, cell

**Reference icon**:
SyncPairsTracker's own picture of a sync pair at a given star count.
_Avoid_: Icon (alone), template, sprite

**Reference image**:
A picture of one trainer or one Pokémon, in one look, that the scanner compares tiles with.
_Avoid_: Reference icon (that one shows the whole pair), template, sprite

**Reading**:
What the scanner understood from one tile: which sync pair it shows, and the progress that is visible on it.
_Avoid_: Detection, match, result

**Doubtful reading**:
A reading the scanner is not sure of, or that another reading contradicts, and that the player is asked to check.
_Avoid_: Error, low confidence

### Tracking

**Tracker save**:
A copy of one player's SyncPairsTracker state: which sync pairs they own and how far each has progressed.
_Avoid_: Export, JSON, backup

**Baseline**:
The tracker save the player already had before the scan: the point regressions are measured from.
_Avoid_: Previous save, old JSON

**Regression**:
A sync pair whose move level, superawakening level, stars, EX Role or energy cap is lower than in the baseline.
_Avoid_: Downgrade, loss
