# Path TD League • Live season

[Standings](https://path-td-league.jayarnold.chatgpt.site/) · [Downloads](https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/latest)

## Starting a ranked campaign

Choose **Records → Online** in Vanilla or **Camp → Leaderboard → Online** in INFINITE. Select **Join → Start ranked** and pick Charmander, Treecko or Froakie. The campaign starts with 50 gold, 14 hearts per route and six tower slots. The live season has its own progress. Previous standings are available from the season selector.

1. Choose a route and teammate. Tap a highlighted tile to deploy. Tap the tower and then a free tile to move it. Recall returns it to the roster.
2. Start a wave. You can still place, move, retarget, recall and upgrade towers. A level purchase uses the gold earned by the time the server receives the order. The quantity selector sets a maximum. The price shown is the next level’s cost.
3. Select battle speed. INFINITE allows up to 10× and Vanilla up to 5×. Select Repeat before starting to farm a wave. Auto continues while the map is open. The server clock keeps running if you close the planner. Reopening Online synchronizes the battle.
4. Defeat resets the route to wave one with 14 hearts. You keep earned gold and levels. Select **Routes** to return to a previously reached wave. New route records through wave 100 earn stars. The extra slots open at 40, 160, 320 and 540 stars.

## Unlocks

- Hatch eggs for new families from the game’s egg pools. The price starts at 10 and caps at 50,000. Search **Bag & shop → Missing** for an acquisition hint.
- **Shop** offers six normal, two luxury and two admin slots. Buying an item advances its pool. Inspect the compatible team members before equipping gear. A second Mega Stone replaces the first.
- Boss achievements use the combat engine’s defeat conditions. Some evolutions and items also unlock teammates. For example, Inkay requires the Inverter at level 30 or above.
- **Routes** includes discoveries, gift codes, wave selection and challenges. Challenges open after earning 540 stars, clearing the route and collecting at least 31 Pokémon. Choose the restrictions and complete the run to earn ribbons. The server grants the route’s rewards at 1, 2, 3 and 5 ribbons. Starting a challenge clears the layout and unequips gear.
- Secret encounters and challenges have their own rewards and stay out of standard standings. The eight secret maps use discoveries, gifts or the Mirage Island chance.

## What the server checks

The server stores ranked progress, levels, inventory and route records. It timestamps orders, advances a deterministic 60 Hz simulation and commits each result once. Neither a save upload nor a client-reported result can award a score. The highest wave wins on each of 48 standard routes. Faster simulated battle time wins ties. Windows and Android share standings within each mode. The Retroid label also covers compatible Android handhelds.

The ranked planner uses sampled combat animation. Network latency affects when a command takes effect. The server processes one change at a time and accepts up to 300 tower orders per wave. Bounded simulations that cannot be verified do not post scores. The system cannot distinguish a person from a bot making legal choices or authenticate the physical device.

## Differences from ordinary play

Ranked uses a separate interface and a fresh campaign. It keeps a single occupant per tile. Shop, inventory, form and route actions happen between waves. Some hidden interactions use discovery prompts in place of clicks in the original scenes. The draft offers and rerolls are server-selected, rewards are claimed automatically, and the gift field accepts the game’s fixed codes. The local tutorial, custom maps, editor, Camp income, and local save imports stay outside ranked play.

Your installation has an anonymous key and a generated alias. The server receives the key, edition, build fingerprint and requested game actions. No local save, artwork or audio is uploaded. Public standings show alias, platform, route, wave, time and date. **Erase → Confirm erase** removes your ranked campaigns and published scores for that edition, including the previous season. Clearing application storage can lose access to your ranked identity. Exporting a normal save does not back up that identity.
