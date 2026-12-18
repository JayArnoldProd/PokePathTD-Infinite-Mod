<img width="1845" height="566" alt="pokeinfinite2" src="https://github.com/user-attachments/assets/7be40fa2-48fb-459d-8e8a-b1d2fd3de027" />

# PokéPath TD INFINITE 1.8.2 • Live ranked play

**[Download INFINITE for Android handhelds (.apk)](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/download/v1.8.2-live.1/Path-INFINITE-1.8.2.apk)** · [All release files](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/latest) · [Live standings](https://path-td-league.jayarnold.chatgpt.site/)

| Platform | INFINITE | Vanilla |
| --- | --- | --- |
| Android 11+ | [INFINITE APK](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/download/v1.8.2-live.1/Path-INFINITE-1.8.2.apk) | [Vanilla APK](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/download/v1.8.2-live.1/Path-Vanilla-1.8.2.apk) |
| Windows | [INFINITE portable ZIP](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/download/v1.8.2-live.1/Path-INFINITE-1.8.2-Windows.zip) | [Vanilla portable ZIP](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/download/v1.8.2-live.1/Path-Vanilla-1.8.2-Windows.zip) |

For Retroid Pocket 5 and compatible Android handhelds, download the APK directly and install it on the device. Use landscape orientation, a current Android System WebView and touch controls for tower placement. Install over an existing matching edition to keep its local data. Export a backup before updating. Hardware support and frame rate vary. These APKs do not run on Linux-only handhelds.

On Windows, extract the portable ZIP to its own folder and launch the included EXE. The [optional mod manager](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/download/v1.8.2-live.1/PokePath-TD-INFINITE-Windows-v1.8.2-live.1.zip) works with the official Windows 1.8.2 game. macOS stays on its older release track.

## Live ranked season

Open **Camp → Leaderboard → Online** in INFINITE or **Records → Online** in Vanilla. Choose one starter. Place, move, recall, retarget and level towers during a wave. The server checks the orders, runs the battle and awards the result. The two modes have separate standings shared across Windows and Android.

The live season starts fresh. Previous standings remain available. Ordinary saves and INFINITE’s offline Camp stay local. Ranked has a dedicated interface, with some secrets handled through Routes. See [rules and differences](league/PLAY.md) and the [Android controls](android/README.md).

## Windows mod manager
Endless waves, optional 10x speed, paused micromanagement, shiny improvements and save tools, rebased onto the new game.

**Windows 1.8.2 compatibility**

- Updated for the official Windows 1.8.2 release.
- Includes vanilla's Mega Banette and Mega Medicham placement fixes, expanded Draft picks and Moxie counter.
- Keeps the upstream fixes for Medicham, Spectrier and Shaymin alongside INFINITE's speed, pause and endless options.
- Fixes a Steel Beam crash when a single beam hits six or more enemies.

**Updating:** Close the game and back up both save profiles and your current installation. Install the official Windows 1.8.2 build, then copy this release's `mods/` folder into it, retaining your `installed_features.json`. The installer needs a **clean 1.8.2** `app.asar.vanilla`; archive the previous version's backup separately. Rerun the installer with your remembered selections. No save reset is needed.

**Egg safety:** Loading the editor does not restock eggs. Ordinary eggs exclude owned evolution lines and secret/challenge rewards. Existing duplicates stay intact, even when new duplicate acquisitions are disabled. Fresh installs default duplicate permission off.

**Collection counts.** Vanilla refreshes owned and shiny counts when you open the Box or Profile and counts collectible items from game data. INFINITE’s Profile counts each evolution line once across duplicate Pokémon and displays uncapped live level totals. MissingNo. counts as a bonus when owned.

---

## 🎮 Features

### ⚡ Speed Options
- **1x / 1.5x / 2x / 3x / 5x / 10x** with the speed feature; otherwise keeps vanilla speeds and the Roses item behavior
- Speed button shows current multiplier text

### 📈 Removed Caps
- **Shiny Level Cap Removed** - Shiny Pokémon can level past 100; ordinary Pokémon retain their level-100 cap
- **Star Bonuses** - Preserves vanilla Moonblast and Amulet Coin scaling; Star Candy retains its current 140-range bonus cap. Ordinary-route stars still come from waves 1–100.
- **Readable Gold Totals** - Localized billion-through-decillion names instead of scientific notation; preserves the underlying gold amount
- **Orbital Speed Scaling** - Extends orbital motion and count scaling beyond level 100 while preserving new weather and ability effects

### 🌊 Endless Mode
- **Continue Button** - After beating wave 100, choose to continue to wave 101+
- **Restart Button** - Go back to wave 1 (original behavior)
- **Auto-Continue Option** - New auto-reset setting: `Off | Restart | Retry | Continue`
- **Checkpoints Every 50 Waves** - Die on wave 175? Retry from 150

### ⚖️ Balanced Endless Scaling
- **Upgrade Costs** - Cost = (previous × 1.02) + 8000 past level 100 (caps at 1 Billion)
- **Enemy HP/Armor** - Scales smoothly with power budget system
- **Enemy Speed Scaling** - Enemies gradually get faster in endless mode
- **Pokemon Stats** - Asymptotic curves prevent stats from breaking

### ✨ Shiny System Improvements
- **Shiny Eggs** - 1 in 30 chance when opening eggs
- **Shiny Starters** - 1 in 30 chance when selecting starter
- **Shiny Sprite Coverage** - Official art plus supplemental sprites for supported earlier evolutions and forms
- **Shiny Reveal** - Special SHINY prompt with sparkle animation
- **Shinies Have No Level Cap** - Can level infinitely unlike regular Pokemon

### 💀 Shiny Enemy Variant
- **1 in 1,000 Shiny Enemies/Bosses**
- **Gameplay Bonus Variant** - +100% HP (x2), +100% armor (x2), 2-heart damage, 1000x gold
- **Profile Tracking** - Shiny enemy defeats are recorded in Profile

### 🔧 Quality of Life
- **Save/Load Button Labels** - Quick labels for the team save/load buttons; saved-team Pokémon/item sprite tooltips are provided by vanilla 1.8.2
- **Attack Type/Shape Sorting** - Sort your box by attack type or attack shape; vanilla 1.8.2 provides its own attack/field indicators and target-mode guards
- **Unlockables Profile Tab** - Track every challenge reward, all 84 secret Pokémon, all 8 secret maps, two hidden items, and the welcome gift with verified unlock conditions
- **Live Profile Updates** - Stats in profile update while the menu is open
- **Built-in Language Support** - Mod-added UI text supports all built-in game languages
- **Tower Placement Persistence** - When you close and open the game, your Tower Placement and Party Remains

### 🐛 Vanilla Bug Fixes
- **Steel Beam** - Charge one heart only once per beam after six distinct hits, without taking the last heart. Also included with Delta Time.
- **Challenge Level Cap Fix** - Challenge mode now no longer levels up your pokemon
- **Projectile Retargeting Fix** - Projectiles no longer retarget enemies outside the Tower's range

### ⚡ Performance Optimizations
- **Delta Time Accuracy** at high speed
- **Squared Distance Checks**
- **Optimized Game Loop**
- **Sub-Step Draw Skipping**
- **Vanilla Optimizations** - Retains simulation-time power throttling and 1.8.0’s orbital collision grid

---

## 💾 Save Editor

The mod includes save editing tools for both platforms.

Features include:
- Unlock All Pokemon
- Max All Levels
- Complete All Stages
- Max Gold
- Reset Egg Shop
- Edit or delete individual Pokemon
- Toggle shiny status
- Item slot editing/manipulation tools
- Set route and wave values

**Always close the game first before editing saves.**

---

## 🔄 Restore Vanilla / Change Features

You can re-run the installer any time to:
- add or remove individual features
- reinstall cleanly
- restore vanilla files

Your save data is kept separate and is not overwritten by the installer.

---

## 📥 Downloads

**Latest + fallback releases:**
- **Windows (latest 1.8.2):** [PokePath-TD-INFINITE-Windows-v1.8.2-live.1.zip](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/download/v1.8.2-live.1/PokePath-TD-INFINITE-Windows-v1.8.2-live.1.zip)
- **Windows (older 1.6.1):** [PokePath-TD-INFINITE-Windows-v1.6.1.zip](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/download/v1.6.1/PokePath-TD-INFINITE-Windows-v1.6.1.zip)
- **Windows (older):** [PokePath-TD-INFINITE-Windows-v1.4.4.zip](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/download/v1.4.4/PokePath-TD-INFINITE-Windows-v1.4.4.zip)
- **macOS ZIP (older 1.4.4):** [PokePath-TD-INFINITE-Mac-v1.4.4.zip](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/download/v1.4.4/PokePath-TD-INFINITE-Mac-v1.4.4.zip)
- **macOS DMG (older 1.4.4):** [PokePath-TD-INFINITE-Mac-v1.4.4.dmg](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/download/v1.4.4/PokePath-TD-INFINITE-Mac-v1.4.4.dmg)

> 💡 **Match your game version.** Windows v1.8.2 targets **PokePath TD 1.8.2**.
> macOS is still on the older **1.4.4** release track for now.

---

## ⚠️ Requirements

- **PokePath TD** ([Download from itch.io](https://khydra98.itch.io/pokepath)) installed at `/Applications/PokePath TD.app`

### Windows
- **Python 3.7+** ([Download Python for Windows](https://www.python.org/downloads/windows/)) (recommended: 3.12 or 3.13)
- **Node.js** ([Download Node.js](https://nodejs.org/en/download))
> **Important:** On Windows, make sure Python is added to PATH during installation.

### macOS
- **Python 3.7+** ([Download Python for macOS](https://www.python.org/downloads/macos/))
- **Node.js 18+** ([Download Node.js](https://nodejs.org/en/download))

---

## 📦 Mod manager installation

### Windows

1. Download **`PokePath-TD-INFINITE-Windows-v1.8.2-live.1.zip`** from the [live release](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/tag/v1.8.2-live.1).
2. Extract it anywhere.
3. Copy the included **`mods`** folder into your game directory:
   ```
   C:\Users\YOUR_NAME\AppData\Local\Programs\pokePathTD_Electron\
   ```
4. Your game folder should look like this:
   ```
   pokePathTD_Electron\
   ├── mods\
   │   ├── PokePath_Mod_Installer.pyw
   │   ├── apply_mods.py
   │   └── ...
   ├── resources\
   └── PokéPath TD.exe
   ```
5. Run `mods\PokePath_Mod_Installer.pyw`
6. Select your features and click **Install Selected**
7. Launch the game

### macOS

1. Download either the **Mac ZIP** or **Mac DMG** from the latest release.
2. Open it and place **`PokePath-TD-INFINITE-Mac`** wherever you want.
3. Double-click **`ModManager.command`**.
4. If macOS blocks it, you will usually see a message like:
   - **`"ModManager.command" can't be opened because it is from an unidentified developer.`**
   - On some macOS versions, the wording may instead say the app was blocked to protect your Mac.
5. Click **OK** on that popup first. This matters, because the **Open Anyway** button usually does **not** appear in Settings until after you dismiss the warning once.
6. Open **System Settings > Privacy & Security**.
7. Scroll down to the **Security** section.
8. Look for a message saying **`"ModManager.command" was blocked from use because it is not from an identified developer.`**
9. Click **Open Anyway**.
10. If macOS asks again, click **Open** to confirm.
11. Choose **Install Mods (GUI)**.
12. Select your features and install.
13. Launch the game.

> For full platform-specific instructions, see:
> - [Windows README](windows/mods/README.md)
> - [macOS README](mac/PokePath-TD-INFINITE-Mac/README.md)

---

## 🐛 Troubleshooting

### Windows
- Make sure **Python** and **Node.js** are installed
- If Python is not detected, reinstall and check **Add Python to PATH**
- If PowerShell blocks scripts, use the provided installer flow or Command Prompt instead

### macOS
- If `.command` files are blocked, try opening them once, click **OK** on the warning, then go to **System Settings > Privacy & Security > Security** and click **Open Anyway**
- The warning often says **`"ModManager.command" can't be opened because it is from an unidentified developer`**, though wording can vary by macOS version
- If the game is installed somewhere else, set the app path manually as described in the Mac README

If something breaks, restore vanilla first, then reinstall the mod fresh.

---

## 📋 Notes

- This repo now includes **both platform builds**:
  - `windows/mods/`
  - `mac/PokePath-TD-INFINITE-Mac/`
- The Windows release intentionally includes a top-level **`mods`** folder so users can drop it directly into the game directory.
- Recommended for Windows: **v1.8.2**.
- Older fallback release: **v1.4.4 (older)**.

---

## 📜 Credits
- **Mod by [Jay Arnold](https://instagram.com/jayarnoldproduces)**
- **PokéPathTD by [Khydra](https://khydra98.itch.io/pokepath)**

### Special Thanks
- **[Tok3n Gamer](https://www.youtube.com/@tok3ngamer)** for playtesting and the installation video
- **Pondomatik** for playtesting

- **Pokémon** — © Nintendo, Game Freak, Creatures Inc.

*This is a fan modification. Not affiliated with Nintendo or the original developers.*
