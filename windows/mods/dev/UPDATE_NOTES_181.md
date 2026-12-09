# Windows 1.8.1 compatibility

The official Windows upload is dated December 9, 2026 at 12:21 UTC. The complete [1.8.1 notes](https://khydra98.itch.io/pokepath/devlog/1845368/patch-notes-181), published at 12:39 UTC, are the only release after the verified 1.8.0 baseline. The archive was obtained through the official free itch.io Windows flow. Its extracted MenuScene identifies **1.8.1**; the generic Electron package version was not used.

Official ZIP: 253,091,173 bytes; SHA256 `7fceb842021ce1e829f46f8b7474fc991b54248a95d22e56eddf69f5effb7572`.
Clean ASAR SHA256: `225f8772c49838bc4fa38596f928dcaad0cefdb52b4db771ef37acff25ef61a4`.
Previous clean 1.8.0 ASAR: `74a879e9023b87a7c7f069e459769e2a4a4d9dcf2076ff2bdecabedd9adcc519`.

The complete installation (8,843 files), both closed save profiles (102 files), feature manifest, previous public release and clean baselines were backed up and hash-verified. Recovery directories are `before_181_20261209` and `vanilla_181_baseline_20261209` under the established backup root. A staging helper initially referenced the existing prior baseline directory and stopped without overwriting it; the new baseline was copied to its corrected unique directory and verified.

## Source comparison and rebase

The comparison covers all files outside dependencies: 77 changed paths, of which 64 differ only in line endings. Twelve source/style files contain substantive changes; the remaining substantive path is upstream's development notes. There are no added/removed paths or art changes.

Rebased the actual tower-center range overlay, Speed Mint/Defiant calculations in both tower power paths and stat-panel preview, Mimikyu's Power Herb attack cadence, Christmas-map completion indicator, menu version and contributor credit. Clean vanilla supplies the passenger-hover range fix, Spinda Cocktail restrictions, balance changes, Kartana sound, Route 11-1 tile count and localized achievement/enemy names.

The release notes list Mimikyu power as 340, but the downloaded runtime defines base 20 plus 3.3 per level (350 at level 100). The mod preserves the actual official runtime values rather than applying an unsupported balance correction.

## Content and vanilla overlap

Species/form keys (571), obtainable collection IDs (286), ordinary eggs (154), item definitions (215) and routes (56, including eight secret maps) are unchanged. No species IDs, evolution lines, rewards, redeem protocol or secret conditions changed. All normal/shiny sprite references resolve; official assets were unchanged, so no art replacement was needed. Editor catalogs were regenerated and checked against this runtime.

Unlockables retains 287 entries: 192 challenge rewards, 84 secret Pokemon, eight secret maps, two hidden items and the welcome gift. The newly named boss achievements retain their existing conditions and obtainable 1.8.0 rewards; names alone do not unlock future content. Conditions, progress and names continue to cover ten languages.

The 1.8.1 range, item, map and balance fixes are upstream behavior and are not claimed as INFINITE features. No mod-only feature became redundant in this source comparison. Existing speed, pause, endless, duplicate preservation, gold formatting, extra storage and duplicate-aware live statistics remain independently selectable. Earlier upstream orbital indexing and simulation-time throttling remain intact.

## Verification and delivery

Validation uses isolated copies of the clean runtime, the actual release ZIP and copied userData. Required checks cover all ten feature configurations, strict JavaScript parsing, Python compilation, installer diagnostics, both egg policies, editor restock safety, all Unlockables languages, complete 187-record roster migration/reload, focused 1.8.1 behavior and retained 1.7/1.8 combat and reward regressions. The local run receipt records actual pass/fail outcomes and the exact tested package digest. No unrun check is considered passed.

Live deployment requires a closed game, fresh verified backups, exact feature preservation and a verified public package. Stress-test saves are never deployed. Windows only; no updated macOS compatibility is claimed.
