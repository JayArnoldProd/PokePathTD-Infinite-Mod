# Windows 1.8.0 compatibility

The official Windows upload appeared December 7, 2026 at 10:43 UTC. The [1.8 announcement](https://khydra98.itch.io/pokepath/devlog/1839506/patch-18-important-announcement) followed at 11:01 UTC. There were no intervening releases after 1.7.3. The official page retains several older Windows downloads; the daily detector rejected that ambiguous listing, so the current labeled download was obtained through the official free download flow and verified from its MenuScene runtime.

Official archive SHA256: `5e09205255f7a6151b5094bcbfa5dd15aceac9306bd12313bbd780dd441a1b65`.
Clean 1.8.0 ASAR SHA256: `74a879e9023b87a7c7f069e459769e2a4a4d9dcf2076ff2bdecabedd9adcc519`.
Prior clean 1.7.3 ASAR SHA256: `53db10d6abb66294c121ca5d6b300dfc7818ce3c4ced36ded4156f3bbf7207dc`.

The source/data/style/asset comparison covers 321 changed paths outside dependencies. Full installation and both closed profiles, feature selections, the previous release ZIP and clean baselines were archived and hash-verified before work. Backup directories are `before_180_20261207` and `vanilla_180_baseline_20261207` under the established local backup root.

## New content and unlockables

There are 571 species/form keys, 286 obtainable collection IDs, 154 ordinary eggs, 215 item definitions and 56 routes (48 normal and eight secret). No prior species key or ID was removed. The 54 new forms include boss rewards, the new ordinary evolution lines, and Mega forms. Official normal/shiny assets take precedence over supplemental art.

Profile includes 287 Unlockables: 192 challenge rewards, 84 secret Pokémon, eight secret maps, two hidden items and the welcome gift. New boss rewards use achievements 31–47, with Latias paired with Latios. Existing Virizion and Landorus requirements use their current achievement descriptions. Cresselia requires 100 applied status effects, Solgaleo no poison, Regidrago a hit above 500,000 damage, and Reshiram no rain. Conditions and achievement progress remain localized from canonical game data.

The Christmas map uses `CHRISTMAS_2026`; its Glastrier reward remains tied to beating that map. Four Paradox entries now show the official offline codes. MissingNo. retains its concealed entry. None of these secrets enters the ordinary egg pool. Route parsing now accepts the holiday map’s backtick-quoted localized names.

## Rebase and vanilla overlap

The rebase retains new attacks, status effects, Mega/item interactions, Suicune clones, platforms/passengers, draft resets, weather and healing fixes. Route labels derive from route metadata, avoiding holiday-map ID offset errors. Player-healing state resets on both ordinary and endless wave paths. Both victory choices now grant earned secret boss rewards before saving, including Glastrier; choosing Continue no longer skips the reward.

Vanilla 1.8 adds orbital enemy spatial indexing. That implementation remains upstream behavior; INFINITE retains its separate bounded attack catch-up, squared-distance searches, orbital scaling, cached Snow Cloak candidates and substep draw skipping. No claim is made that upstream copied mod code. Vanilla also supplies its updated search filters, shape indicators, combat fixes and simulation-time power throttling. Mod sorting, live uncapped Profile statistics, distinct evolution-line counts and extra storage remain separate features.

All testing uses isolated runtime copies and copied userData. Stress-test saves are never deployed. Publication requires the documented package, selection-matrix, migration and review gates; the local run receipt records their actual outcomes and package digest.
