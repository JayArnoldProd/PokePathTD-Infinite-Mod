# Path TD League

See [how to play](PLAY.md) and [the public standings](https://path-td-league.jayarnold.chatgpt.site/). Use the two matching 1.8.2 clients for each category. The older desktop mod-manager version of INFINITE uses different balance and keeps its scores local.

## Source and builds

The `site/` directory holds the page, route handler, database schema, migrations, combat engines and favicon from the published Sites project. The working Sites checkout is separate in `context/online-boards-182`. Its revision `1df68e34d18f5eb8b5de9bb773da805344f9b122` is archived with the framework and dependency lock in `release_build/live/Leaderboard-Source.zip`. Use the native Sites project for deployment. Keep signing material, game files and saves out of the site.

Build both packages from private local game files with the [Android prerequisites](../android/README.md). In PowerShell from the repository root, set the following variables to your input directories.

- `$clean` holds the unmodified 1.8.2 Windows installation.
- `$stock` holds its extracted app including main.js and src.
- `$infinite` holds the matching full gameplay mod extraction without the Windows leaderboard.

```powershell
$out = 'release_build/live'
python -X utf8 android/build.py $stock "$out/Path-Vanilla-1.8.2.apk" --vanilla
python -X utf8 android/build.py $infinite "$out/Path-INFINITE-1.8.2.apk"
python -X utf8 windows/build_league.py $clean $stock $out
Copy-Item league/PLAY.md $out
Get-ChildItem -LiteralPath $out -File | Where-Object { $_.Extension -in '.zip','.apk' } |
    Sort-Object Name | ForEach-Object { (Get-FileHash -LiteralPath $_.FullName).Hash.ToLower() + '  ' + $_.Name } |
    Set-Content "$out/SHA256SUMS.txt" -Encoding ascii
```

## Combat verification

The Worker reconstructs each campaign from D1. The opening request contains the installation credential, approved edition and build, route, revision, speed, repeat flag and initial placements. Order requests carry one player decision. The server calculates its tick from elapsed server time and the current speed, then replays the command history from the initial wave. Completing the wave requires the server clock to reach its last tick. The server chooses levels, prices, waves, starting hearts and random seed. It reserves one revision before simulation and atomically commits the result and any score. No finish or direct-submit request can award a score. A client can automate legal strategies or mislabel hardware. A fingerprint alone cannot authenticate a device.

The combat build starts with the previously validated 1.8.2 packages under `release_build/ranked`. Run `python league/combat/generate.py` using the Sites checkout's esbuild dependency. This produces two headless bundles in `context/forecast_182/referee`. The generator extracts the update loop, map and enemy logic, combatants, targeting, spawn queues and progression, omits browser rendering and packs wave references. The headless host uses a seeded generator, a fixed 60 Hz clock and normalized 24-pixel geometry. Values in the campaign come from the server. Only items owned in ranked play can be used. Camp income and free-form team imports are excluded.

Copy the two generated .mjs files to the Sites checkout under `app/api/league/runtime`. Refresh the build allowlist with `python league/signatures.py $out "$site/app/api/league/builds.json" --manager $manager`, using a clean leaderboard-only installation for `$manager`. Derive route IDs and thresholds with `node league/rules.mjs $stock "$site/app/api/league/rules.json"`. Publish the schema migrations and server together. Preserve a copy of the deployed source and update the snapshot under `league/site`. Simulation work is bounded at 36,000 ticks or 2.4 million enemy updates. Over-budget or failed simulations cannot award a result.

## Campaign and future updates

The 1.8.2 collection comes from the original family list, egg pools, evolution and item definitions. The server uses the game's item controller and tile checks. The live season uses a separate database owner namespace and score marker 3. The previous season retains marker 2. Each new acquisition appends a permanent index. Server progress never comes from a client save. The database stores a revision-guarded JSON campaign, including a pending wave when present.

Star thresholds, the egg pools, shop queue, route challenge rewards and boss achievements come from the game. Bonus encounters and challenges stay off the standings. See [the player guide](PLAY.md) for the limits of this mode.

When adding a game version, preserve or explicitly migrate family indices and existing reward thresholds. Compare the route list and IDs with the prior version. Update the client and server route filters and bonus encounters together. Recheck alternate forms, held item restrictions, excluded items, class adapters, tick boundaries and the roster counts in the tests. Copy both generated combat bundles to the Site runtime with the matching TypeScript declarations, refresh the client signatures, and exercise a restored campaign before publishing.

## Tests

- Run `node league/check_collection.mjs` after generation to exercise every form and each held item in both modes. This checks coverage and successful simulation. It does not prove every combination produces exactly the same outcome as local play.
- Run `node league/check_campaign.mjs` and `node league/check_endgame.mjs` with the Sites checkout installed to test unlocks, Ditto, Mega Stones, inventory, and score isolation. The latter uses an in-memory SQLite database.
- Run `node league/check_client.mjs` for deterministic behavior on the published combat bundles.
- Run `python league/check_packages.py` to check artifact digests and gameplay parity.
- Run `node league/check_service.mjs` and then `python league/check_play.py` against a migrated local Sites preview on port 18735. They test forged outcomes, illegal plans, defeats, retries, upgrades and visual playback. The Python test requires Playwright Chromium. The tests never post scores on the public site.
