# Windows 1.8.2 compatibility

The [official 1.8.2 notes](https://khydra98.itch.io/pokepath/devlog/1858048/patch-notes-182) were published on December 13, 2026 at 14:23 UTC. This was the only release after 1.8.1. The Windows upload at 14:10 UTC has ID 21381654. After the initial browser download failed, the supplied archive's origin matched the itch.io delivery host. The extracted MenuScene reports **1.8.2**.

| Source | Bytes | SHA256 |
| --- | ---: | --- |
| Official Windows ZIP | 253,093,518 | `f604b7258a6d0add5024c024d5d4ea3746781e8533b99c925c1c11f1a22ee4f2` |
| Clean 1.8.2 ASAR | 188,409,986 | `a69e63e5bb93af8269b403aa14995c85f09269074955764b9981b36d22e4cdb9` |
| Clean 1.8.1 ASAR | 188,409,021 | `225f8772c49838bc4fa38596f928dcaad0cefdb52b4db771ef37acff25ef61a4` |

The recovery directory `before_182_20261214` contains the verified installation (8,844 files), both closed save profiles (102 files), feature manifest, prior Windows release, clean 1.8.1 archive and new input ZIP. All 4,208 files in `vanilla_181_baseline_20261209` matched the previous clean archive. The verified new extraction is in `vanilla_182_baseline_20261214`.

## Changes and overlap

Six files changed outside dependencies. Vanilla supplies the new placement rules for Mega Banette and Mega Medicham in pokemonData and adds Lunala, Spectrier and Unown to the first-round Draft pool. Four full-file patches carry forward the other changes.

- MenuScene displays the new version.
- Projectile skips Telepathy swaps for Wobbuffet's Squishy Toy target while retaining swaps for real enemies.
- Tower draws the Moxie defeat counter, includes Grim Neigh's wave bonus for direct critical hits and passengers, and gives Shaymin one to three shots based on Heart Scale.
- Enemy checks Seed Flare as an ability when determining the base healing chance.

The notes omit a Steel Beam change. Clean 1.8.2 references an undefined `main` after a beam hits six distinct enemies. The prior mod used `this.main`, which the beam also lacks. INFINITE resolves the game through the owning tower in the Delta Time replacement and in the standalone Vanilla Bug Fixes path. Recoil applies once per beam and preserves the last heart. The regression check exercises five, six and nine targets and repeated hits.

The Moxie counter and the other documented upstream changes belong to vanilla. No selectable INFINITE feature became redundant. The mod keeps its separate Profile statistics, placement persistence, speed, pause, endless and save tools.

## Content and verification

The species, evolution and reward IDs, ordinary egg pool, items, routes, puzzle conditions, redeem protocol, localized text and assets are unchanged. The regenerated editor data covers 571 species and forms, 286 collectible IDs, 154 ordinary eggs, 215 items and 56 routes. All normal and shiny references resolve. The 287 Unlockables comprise 192 challenge rewards, 84 secret Pokémon, eight secret maps, two hidden items and one welcome gift. No new translation or art was required.

Release checks use the packaged Windows files and isolated copies of both profiles. The local run record stores the tested digest, feature combinations, full roster comparison and reload, language and combat checks, publication and deployment receipts. Live deployment requires a closed game and a fresh verified snapshot. The Windows update does not change macOS support.
