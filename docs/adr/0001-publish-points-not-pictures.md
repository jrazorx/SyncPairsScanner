# Publish scattered points, never the game's pictures

The scanner has to compare each tile with the game's portraits, but no permission to publish them was found, and GitHub blocks a whole repository after a complaint. So this repository only holds the colours of each portrait at a few scattered points, too few to recognise it, and tiny drawings of the digits, stars and role icons. We never put a portrait, the icon of a pair or a real screenshot in it, not even in a test, a ticket or the README. The only exception is the screenshots that players attach to their own reports.

## Considered options

- **Publish the portraits,** as other fan sites do: 31.8 MB, and the form most likely to be blocked.
- **Load them from another fan site** on each phone: the same weight for the player, and the scanner stops when that site changes.
- **Publish a coarse picture of each portrait:** it can still be recognised, and it does not read the real screenshots any better.
- **Publish a fingerprint of light and dark:** it shows even less, but takes some new pairs for others without a flag.

## Consequences

- Two pictures can differ between the points. So when several pairs fit, the scanner compares them directly, and each update of the data adds points where two pictures look alike.
- Automated tests run on tiles that we draw ourselves. The real screenshots are in a private repository of the owner, which the tests of this repository can only read.
- Players are encouraged to attach their screenshots when they report a misreading, because nothing else shows the cause as well. These pictures are public, and only GitHub's support can delete them. The useful ones are copied to the private repository.
