# INFINITE 1.8.2 for Retroid Pocket 5

The game runs in a native Android activity with hardware-accelerated Android System WebView. JavaScript runs the simulation and canvas rendering. The package name is `dev.local.pathinfinite` and the launcher name is **INFINITE**. It uses its own save. Use touch for placement, Start for waves and pause, R1 for speed, L1 for ranges and B for Escape.

Open **INFINITE** in landscape on Android 11 or newer. Use the game menu to import a copy of a text save or export a backup. Export before uninstalling. Internet access supports opt-in community scores. Ordinary play works offline.

## Endless progression on Android

- The Android build uses a 60 Hz simulation with up to 20 substeps of catch-up. At 10× it normally simulates ten steps per displayed frame. A slow device can lose game speed when the catch-up limit is reached.
- Levels beyond 100 approach their speed, critical chance and range limits on logarithmic curves. Power growth switches from linear to logarithmic beyond level 5,000. Tower upgrades preview the same formulas.
- Single-target attacks approach 20 per tower per game second. Bombardment attacks approach 10. Area attacks approach 5 pulses and trade additional frequency for direct damage when more than 24 targets are in range. At 600 targets, an area tower can pulse about 2.6 times per real second at 10×. Separate orbital, aura and stream mechanics remain.
- A shot worth 205 base damage at the original 3,000 attacks per simulated second becomes 30,750 base damage at 20. Both yield 615,000 theoretical direct damage per simulated second. Fewer attacks mean fewer on-hit status rolls. Overkill, target changes and armor can affect actual damage. Empty lanes no longer accumulate volleys of missed shots.
- The existing ten team slots stay intact. Ordinary waves approach 600 enemies and five pixels of spawn spacing. Deferred enemies start at the distance remaining after their wait. Larger boss waves use a queue to preserve all bosses and escorts.
- When crowded, the renderer merges overlapping visual effects, limits damage labels to 32 occupied screen cells and draws area pulses once per visible frame.

## Trail camp and daily supplies

Clear a standard wave to unlock rewards. Tap **Camp** beneath the portrait between waves. The button turns gold when you have something to collect or spend. Close the app or send it to the background to earn offline gold. Opening Camp during combat pauses play. Claims are available between standard waves. No background service or network is required.

Each supply day gives gold and embers. The next day unlocks at local midnight. Skipping days preserves the next supply in the seven-day cycle. Spend 1 through 10 embers per upgrade, 55 in total. At rank ten you can trade five more for an hour of gold. A full cycle gives 13 embers, so you can reach rank ten on claim 31 if you save them for upgrades.

The base hourly rate is the smaller of your best recorded wave income per hour and a training budget. The budget uses the standard mid-cost upgrade price multiplied by 0.5 plus your highest level divided by 5,000. The level input for this calculation tops out at 100,000. The camp starts at 10% of the base. It scales using the logarithms of your best level and cleared wave, with separate gains for each upgrade. At level 100,000 and wave 1,000, rank ten reaches 200% and stores 24 hours. The hourly maximum is 41 billion gold, equal to 984 late upgrades per full day before daily supplies. Ten times game speed never multiplies time away.

The bank and supplies travel with your Android save. Time comes from the device clock. A backwards clock change does not pay the same interval again. Claims are local and cannot be independently verified. Restoring an old save can restore old rewards. The game tracks a small timestamp every 15 seconds in case Android stops the process unexpectedly.

## Leaderboards

Tap **Camp → Leaderboard** for INFINITE or **Records** for Vanilla. Each route keeps ten local bests. **Online** reads the [shared Windows and Retroid standings](https://path-td-league.jayarnold.chatgpt.site/). Choose **Join → Start ranked** to create a separate server campaign. Choose a starter. Hatch eggs, defeat bosses and complete route challenges. Use **Bag & shop** to manage held items and see upcoming rewards. Place, move, upgrade and recall towers during combat. The server timestamps each order and verifies the result. Your local save and Camp rewards stay separate. **Erase** permanently removes both seasons of ranked progress and scores for your edition. See the [player guide](../league/PLAY.md).

Build with `--vanilla` and a pristine 1.8.2 extraction for the separate `dev.local.pathvanilla` APK. It excludes the INFINITE patches and Camp. See `windows/build_league.py` for the matching portable Windows builds.

## Local build

Use a private extraction of the full Windows 1.8.2 mod selection with index.html, styles.css and src. Enable the full gameplay selection including Endless, Speed, Delta Time and duplicates. Leave the Windows leaderboard out of this input because the Android package provides its own. The packager checks patch locations and stops on incompatible input.

Use JDK 17, Android SDK platform 35 and build-tools 35.0.0. Set ANDROID_HOME for a nonstandard SDK path. From the repository root with javac and keytool on PATH, run

```powershell
python -X utf8 android/build.py context/forecast_182/android_base release_build/retroid/PokePath-INFINITE-Retroid-Pocket-5-1.8.2.apk
```

The first build creates a PKCS12 key and password under `~/.android/path-infinite-local/`. Keep them private and backed up for future updates. Each build verifies the APK with apksigner.

## Repeating the device test

The test build runs an automatic benchmark on synthetic data. Its package ID is `dev.local.pathinfinite.test`. It cannot access the playable app's save. Target your intended Pocket 5 by setting ANDROID_SERIAL if several devices are connected.

```powershell
node android/check_crowd.mjs
node android/check_progression.mjs
node android/check_camp.mjs
python -X utf8 android/build.py context/forecast_182/android_base context/forecast_182/infinite-test.apk --test --seconds 90
adb install -r -t context/forecast_182/infinite-test.apk
adb shell am start -S -n dev.local.pathinfinite.test/dev.local.pathinfinite.MainActivity
adb logcat -s InfiniteTest:I
```

Wait for TEST complete. Press Ctrl+C to exit logcat. Remove only the disposable benchmark with `adb uninstall dev.local.pathinfinite.test`.

The fixture puts ten itemless single-target towers on a closed lane with 600 moving enemies. Each base enemy has one trillion HP and ten billion armor. A 50 ms game-time cooldown is followed by the maximum input rate of 0.01 ms with damage conversion enabled. The test checks shots against actual simulated time. It also reports animation callback intervals, impacts, total simulated seconds per real second and worst one-second FPS. Measure the display separately using SurfaceFlinger presentation timestamps. Add `--sweep --seconds 15` for an uncapped comparison at 30, 35, 40, 45 and 50 attacks per tower per game second.

At high density the renderer simplifies health bars and merges overlapping bars, repeated hit labels and near-identical sprites. It also reuses projectile images and limits repeated sound effects. Weather, passives, area attacks, status effects and extended play can change performance substantially.
