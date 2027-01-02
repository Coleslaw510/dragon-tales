# Dragon Tales

A calm, scrollable dragon-island builder in the spirit of Dragon City — with honest timers, no ads,
no in-app purchases, and a UI that gets out of the way.

**Alpha 1.21.0** · playable in any modern mobile browser, designed for iPhone first.

---

## Play

Open the GitHub Pages link on your phone and add it to your home screen — it runs fullscreen with
no browser chrome:

```
https://coleslaw510.github.io/dragon-tales/
```

On iPhone: Share → **Add to Home Screen**. It then launches like an app, saves locally, and works
offline after the first load.

---

## What's in this build

- **A big scrollable island.** Four times the buildable land of the first alpha, in one painted
  scene. Drag to pan, pinch to zoom; buildings sit on the island's own isometric tile grid.
- **Move anything, anytime.** Press and hold a building and it lifts under your finger — drag it
  anywhere legal and let go to drop it. Drag to the screen edge and the island scrolls with you.
  The plot under your finger is the plot you get: an exact block highlight sits under the sprite,
  green where it fits and red where it doesn't, with no magnetic snapping to somewhere nearby. The
  map itself stops panning while you hold a building, so the ground stays still under your hand.
  No "move" menu, no confirmation, no cost. Placing a new building from the Shop works the same
  way, and the pill at the bottom carries a small ✕ to back out.
- **Eleven buildings.** Hatchery, Breeding Mountain, Farm, and one habitat per element — Plant,
  Water, Fire, Earth, Electric, Ice, Metal and Air. Habitats and eggs are named after the element
  they carry, not after the dragon inside, so the shop reads as a plain list of the eight bases.
  Every habitat covers the same 3 x 3 square plot (the Hatchery and Breeding Mountain match it,
  the Farm is 2 x 2), so the grid reads evenly however you lay the island out — Clash of Clans
  rather than Dragon City's overlapping diamonds: one building per block, exact corners, no
  interleaving. Tapping
  a habitat opens a bar along the bottom with the dragons living there and a collect button — the
  island stays in view, no full-screen panel. Tap a portrait for the dragon's card; the dragons
  walking around the island are decoration and never swallow a tap meant for the habitat behind
  them. Build more from the Shop. Every building faces down and to the right; buildings
  are drawn mirrored in code (`def.flip`), so the painted art is untouched and no side is invented.
- **One shop, and it stays shut.** Every purchase in the game happens in one place: the Shop
  button in the bottom-right corner. Six categories, three across and two down — Eggs, Habitats
  and Buildings on top, Decorations, Resources and Specials underneath. Open a category and its
  items are a row you scroll left to right, each on its own card with the price and a green Buy
  button; the back arrow returns to the categories, the painted red X closes the shop. There is
  nothing on the island that sells you anything, and nothing opens on its own. Decorations,
  Resources and Specials are honestly empty for now rather than hidden — they say so when opened.
  Eggs and Habitats carry an element ribbon above the shelf: the eight painted banners, four
  across and two down, no words on them. Tap one and the shelf narrows to that element; tap the
  lit banner again and it is back to everything, so there is no "All" tab to hunt for. The dragon
  book wears the same ribbon, and a combination dragon answers to either of its elements.
- **A Dragon Book that fills itself in.** The Book button beside the Shop opens the painted
  spread: every dragon in the game, `3 / 29` on a recessed track, and a grid of cards. A dragon you
  have met — placed on the island, sitting in a hatchery nest, bought or hatched — shows its
  portrait, its name and a green tick; the rest are locked cards with a black silhouette, their
  element banners and `???`, so you can see what a gap belongs to without being told the name. All
  / Owned / Missing filters the shelf, and the eight element banners filter it again — a
  combination answers to either of its elements. Tap a card for its stats, or for a locked one the
  elements it needs and one line telling you how to get it. Discovery is remembered in the save, so
  the book survives a reload; dragons already on an island from an older build are seeded into it
  on load rather than showing up as strangers.
- **Gaps, for the people building the dragon list.** A small Gaps toggle flips the spread to an
  8 x 8 element-pair matrix — Fire, Earth, Water, Plant, Air, Metal, Ice, Electric on both axes.
  Each cell counts the dragons that fit that pair, with the eight bases down the diagonal, and an
  empty pair is hatched in red rather than shown as a zero you have to squint at. Tap any
  filled cell and the right-hand page lists those dragons by name; tap one to open its card. It is
  a developer's view of what is missing from the game, and it opens as cards again next time so it
  never becomes the default screen.
- **Twenty-nine dragons, all animated.** Eight base dragons — Plant, Water, Fire, Earth, Electric,
  Ice, Metal and Air — plus twenty-one combinations you can only breed: Campfire (fire + plant),
  Cactus (earth + plant), Toaster (metal + fire), Ice Cube (ice + water), Snowman (ice + earth),
  Popcorn (fire + air), Lava Lamp (fire + water), Slushie (water + ice), Rubber Ducky (water +
  air), Dandelion (plant + air), Terrarium (earth + plant), Mud (earth + water), Lawnmower (metal +
  plant), Sparkplug, Battery and Pinball (all metal + electric), Thundercloud and Neon (both air +
  electric), Submarine and Blender (both water + metal) and Snow Globe (ice + metal). Each is drawn
  from one painted sprite
  and brought to life with transforms only: a breathing idle
  with a slow sway, a hopping waddle across the plot with squash on take-off and landing, a lean
  into the direction of travel, and a soft shadow that stays on the floor and shrinks as the
  dragon leaves it. Tap a dragon and it does a happy little jump — the tap still goes through to
  the habitat behind it. Two dragons in one habitat take a near lane and a far one so they never
  walk through each other. They make the habitat produce coins faster as they level up.
- **Elements are sets, not labels.** A dragon belongs to one or two elements. Combinations have no
  habitat of their own — they live in any habitat that shares one of their elements, so the Ice
  Cube Dragon is at home in either a Water or an Ice habitat.
- **Elements are painted, not spelled.** Each of the eight elements has its own little banner —
  a flame, a mountain, a droplet, a leaf, a swirl, a gear, a snowflake, a bolt — and that banner
  is what a dragon's elements look like on the dragon card, in the breeding list and in the
  outcomes panel. A two-element dragon shows two banners side by side, so you can read a dragon
  at a glance without reading a word.
- **Feeding.** Spend food to level a dragon. Higher level = more coins per second.
- **Farm plots grow crops, they do not print food.** The Farm used to hand out free food forever,
  which made the food economy pointless. It is now a plot with three honest states: **idle**,
  **growing**, **ready**. Tap an idle plot and the painted **Food Farm** window opens — six seeds
  laid into its six carved recesses, each with its crop art, name, grow time, gold price and food
  reward (Dewberry 25 coins → 10 food in 15s, Sunwheat 100 → 35 in 1m, Firepepper 350 → 110 in 5m,
  Starfruit 1,000 → 280 in 15m, Cloudmelon 3,000 → 750 in 1h, Crystal Apple 10,000 → 2,200 in 4h).
  Coins go in when you plant, food comes out when the crop is done, and nothing in between is free.
  A seed you cannot afford is greyed rather than hidden — tap it and the menu tells you how short
  you are. Those numbers are deliberately short for the alpha and live in the `CROPS` table at the
  top of `js/farm.js`; that is the one place to scale them up.
- **A growing plot is a countdown, a ready plot is a glowing crop.** While a crop grows, a small
  pill above the barn shows that crop's own icon beside a live countdown, with a thin progress fill
  under it; tap the plot and the sheet shows the same timer and a **Finish now** button priced in
  gems off the remaining seconds, at the same rate as eggs and breeding. When the crop is ready it
  sits above the barn bobbing on a warm halo, and tapping the farm harvests it on the spot —
  floating `+10`, a toast with the xp, and a save — without opening a panel. Each plot stores
  `{ id, startedAt, finishAt }` in the save, so a crop planted before bed is still growing at
  breakfast.
- **Breeding at the mountain, as a scene.** Tapping the Breeding Mountain opens the cave itself:
  your two parents stand on the stone circles, a heart fills as you pick them, and **Breed** starts
  the mountain's own wait. No separate menu, no locked slots.
- **Breeding combines, it never rolls.** The egg is the union of both parents' elements, so a fire
  dragon and a metal dragon always lay a Toaster Dragon. The pair decides it, nothing is rolled,
  and breeding never produces a base dragon — those come from eggs. A pair whose elements no
  dragon joins yet simply says so, and waits: the cave names the missing combination instead of
  offering a bad bet.
- **Two dragons on one pair is not a gamble.** Ice Cube and Slushie are both ice + water, Cactus
  and Terrarium both earth + plant. The pair gives the first of them you do not own yet, so the
  second dragon on a pair is reachable, and once you own both you get the first one back. Still
  no rolling: the mountain shows the same answer every time you look at that pair.
- **Possible outcomes, before you commit.** The blue button shows the exact egg the pair will lay,
  with both of its elements on the card, and tapping it opens that dragon's stats. The Breed
  button carries the result too, so you never have to open a panel to know.
- **Breeding and hatching are two waits, not one.** The mountain keeps the egg while it forms —
  the parents stay on the stone circles, the egg grows in the cave mouth, and a countdown runs both
  there and over the mountain on the island. Tap **Send to Hatchery** when it is done and it moves
  into a nest, which is when the second, shorter timer starts. Both are absolute timestamps in the
  save, so closing the game — or the tab — does not pause either one; a breeding finished overnight
  is waiting for you with an egg over the mountain.
- **Levels that mean something.** Player xp comes from collecting, harvesting, feeding, hatching
  and putting a building down. The curve is deliberately quick at the start — 100 xp for level 2,
  then `100 × level^1.45`, so about a minute of play for the first level and a session for the
  tenth. Every level pays 250 coins and 2 gems, and the level-up toast names anything it just
  opened.
- **Elements open as you level.** Fire and earth from the first minute, then water at 3, plant at
  5, air at 7, metal at 9, ice at 12, electric at 15 (`ELEMENT_UNLOCK_LEVEL` in `js/config.js`).
  The Shop keeps a locked element on the shelf — greyed, stamped with the level it needs, with its
  Buy button dead — so you can see what is coming instead of staring at a shelf that looks empty.
  Nothing you already own is ever gated: habitats and dragons on your island stay exactly where
  they are, whatever your level does.
- **Rarity decides the two timers, the coins and the badge.** Every dragon has a rarity — common,
  uncommon, rare, epic, legendary — and each rarity carries its own `breedMs` and `hatchMs`. The eight bases are common (15s to breed,
  20s to hatch), seven of the combinations uncommon, eleven of them rare, and Lava Lamp,
  Thundercloud and Neon epic.
  Those numbers are short on purpose while the game is an alpha: they all live in one table at the
  top of `js/config.js`, so scaling them up for release is a single edit, and a species can still
  override its own pair inline.
- **Rarity also pays.** `RARITY_META` gives each tier a colour, a hatch xp reward and a coin
  multiplier — 1.0 common, 1.3 uncommon, 1.7 rare, 2.2 epic, 3.0 legendary — which scales what a
  dragon adds to its habitat every second. A legendary at the same level earns three times what a
  common does, so a rare hatch is worth more than a new picture. The same table draws the rarity
  pill you see on the dragon card, on every unlocked Dragon Book card, and on each possible
  outcome in the breeding cave, so a rarity always looks the same wherever it appears.
- **A habitat picker, not a guess.** Hatching used to drop a dragon into whatever habitat happened
  to have room. Now a ready egg opens a small list of every habitat that takes one of its elements,
  each with its occupancy (`1 / 4`) and a **Place** button — full ones are shown, greyed, and say
  so. If nothing has room the egg stays in its nest and the sheet offers **Go to Shop** (to build
  the habitat it needs) and **Keep in Hatchery**. An egg is never lost to a full island.
- **Three nests, one timer each.** Every base dragon is sold as an egg in the Shop's Eggs category;
  the ones your island cannot house yet are locked and name the habitat they need, so nothing
  hatches homeless and you always know what you are buying.
- **Progress.** XP from collecting, feeding and hatching. Level ups pay out gems.
- **Plays in landscape or portrait.** Turn the phone and the layout re-flows: in landscape the
  bottom sheet becomes a right-hand panel, the shop and settings buttons stay in the bottom right,
  and the dragon card splits into portrait-on-the-left, stats-on-the-right. Tapping anything never
  moves the camera — the island stays exactly where you left it.
- **Saves.** Everything persists in `localStorage`, including offline accrual — close the tab and
  your crops keep growing.
- **Settings → Reload latest version.** Web apps get cached aggressively, especially when added to
  the home screen. This clears caches and service workers, re-fetches every app file, and restarts
  on a fresh URL so you actually get the new build. The game also checks `version.json` on launch
  and tells you when a newer version is live.
- **Self-healing updates.** `index.html` asks the server what version it is running before the game
  boots. If the deployed build is newer than the cached document, it navigates to a cache-busting
  URL so the fresh copy is fetched — no button pressing. A 20-second guard makes a bad
  `version.json` unable to trap you in a reload loop.

## Design rules this build is held to

| Dragon City does | Dragon Tales does |
| --- | --- |
| Dozens of buttons, most of them selling something | Two corner buttons, one shop, and panels that only open when you tap something |
| Timers measured in hours, skippable with cash | Short timers, visible at a glance, no "watch an ad to skip" |
| Breeding is a random pull | Breeding is arithmetic: the egg is both parents' elements combined |
| Gems are bought | Gems are only ever earned — there is no store in this build |
| Popups on launch | Nothing opens unless you ask |

If a feature can't be built without breaking one of those, it doesn't go in.

---

## Run it locally

It's plain static files — no build step, no dependencies, no server logic.

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

Or open `index.html` directly. (A local server is better — ES modules and `localStorage` are happier
with a real origin.)

### Phone testing without deploying

```bash
python3 -m http.server 8080 --bind 0.0.0.0
# then browse to http://<your-computer-ip>:8080 from the phone on the same wifi
```

---

## Project layout

```
index.html              markup + HUD shell
css/base.css            tokens, page reset, canvas, boot screen
css/hud.css             HUD, sheets, dragon card, toasts, habitat dock, landscape reflow
css/shop.css            the shop window, categories, element ribbon, card strips
css/cave.css            the Breeding Mountain scene and its panels
css/book.css            the Dragon Book spread, its cards and the element-pair matrix
js/config.js            EVERY tunable number — balance, prices, timers, grid size
js/state.js             game state, economy, save/load
js/grid.js              isometric grid math + camera (pan/zoom/clamp)
js/render.js            canvas renderer, depth sorting, sprites
js/dragonanim.js         dragon motion: breathing, hop-and-waddle walk, lean, squash, tap bounce
js/assets.js            MANIFEST: static art + dragon/egg/portrait entries derived from SPECIES
js/ui.js                HUD sync, bottom sheets, build bar
js/shop.js              the shop window, categories, element ribbon
js/cave.js              the Breeding Mountain scene and its panels
js/book.js              the Dragon Book: discovery grid, filters, element-pair gaps matrix
js/main.js              boot, input (tap/pan/pinch), main loop
version.json            deployed build id, compared against config.APP_VERSION
art/                    game sprites (webp, alpha)
art/rig/                the same dragons, detached into posable parts
icons/                  home-screen icons
docs/ART-BRIEF.md       the art spec / Gemini prompt sheet
```

### Shipping an update

Bump `APP_VERSION` in `js/config.js` and the `version` in `version.json` to the same value. Anyone
still running the old copy gets a "Version x.y.z is available" toast on next launch and can fix it
from Settings without deleting the home-screen shortcut.

### Tuning the game

Everything you'd want to tweak lives in `js/config.js`:

- `ISLAND.size` — the whole island's scale. Doubling it gives 4x the buildable area while buildings
  keep their size, so the island holds far more plots
- `CELL` — one tile of the island's painted diamond pattern (46 x 34). Change it and the ground
  grid stops matching the art, so it's really only for a repainted island
- `footprint` on a building — `{ w, h }` in whole tiles; 3 x 3 for every habitat, the Hatchery and
  the Breeding Mountain, 2 x 2 for the Farm. Placement, dragging and the green/red highlight all
  read this, so a new shape needs nothing else
- `BUILD_W` — how big buildings look relative to the island. It went 190 → 162 when the plots
  became 3 x 3, so a sprite still fills its own block instead of hanging over the neighbours
- `ISLAND.diamond` — the buildable area, measured off the painted island
- `ECON` — feed cost, egg price, xp rates, gems per level
- `BUILDINGS` — costs, production rates, capacities, nest positions, `artScale` and `flip`
- `START_LAYOUT` — the plots a fresh save starts with: six buildings in a 2 x 3 village with one
  empty tile between every plot. Old saves are re-fitted onto the first free plots on load, and a
  missing Breeding Mountain is added
- `HATCH_MS` — incubation time (currently 45s, deliberately short for testing)
- `SAVE_KEY` — bump this to reset everyone's save after a layout change. v4 is the square-grid
  save; v3 saves are still read once, re-fitted to legal plots, and written back as v4

No balance number is hardcoded anywhere else.

### Adding a dragon

One entry in `SPECIES` plus three WebPs named after its key:

```
art/dragon_<key>.webp         the hero sprite, whole and transparent
art/egg_<key>.webp            the egg
art/ui/portrait_<key>.webp    the round portrait used in habitat rows and the book
```

Nothing else needs editing. The asset manifest, the shop card, the habitat portrait, the dragon
book and the breeding picker all build their paths from the key, so a new species is one
`config.js` block and a file drop. The only number you supply is `bounds` — the sprite's content
box measured from its alpha (`w`, `h`, `cx`, `bottom`), which the animator scales and pivots
around so every dragon reads the same size on screen. Skip it and the dragon still draws, on a
placeholder box, until you measure the real one.

Give the entry a `rarity` — `common`, `uncommon`, `rare`, `epic` or `legendary` — and it inherits
that row of the `RARITY` table for its breeding and hatching times. Add `breedMs` / `hatchMs` to
the entry itself to override them for one dragon.

---

## Roadmap

**Next up**

- Shop and menu UI (art in progress)
- Sell buildings (moving them is done — hold and drag; selling dragons is in)
- Habitat levels and upgrades, so habitats have something to spend coins on
- More species and elements — a new dragon is one entry in `SPECIES` plus three WebPs, so the
  only hand-measured number is its content box
- Blink, eat and sleep poses for the rigged dragons (walk, idle, flap and turn are in)

**Before an .ipa**

- Wrap with Capacitor (`npx cap add ios`) — the project is already a self-contained static bundle,
  which is exactly what Capacitor wants
- Replace `localStorage` with a native store so saves survive app deletion
- Splash screen, app icon set, and a title screen

**Deliberately not planned**

- Ads, energy gates, loot boxes, or paid timers

---

## Art

All sprites were generated for this project and are stored as alpha WebP. The island is cut out of
its painted sky so it can float over a live gradient; buildings and dragons are drawn from a matched
3/4 camera angle so they sit on the island correctly. Buildings are painted facing down-left and
mirrored horizontally at draw time so the island reads as facing down-right; art that already faces
down-right (the Breeding Mountain) sets `flip: false` and is drawn as painted. Nest and dragon
stand positions are stored in unmirrored art coordinates and mirrored with the sprite.

The breeding cave is its own art set in `art/ui/`: the cave scene, a title plate, the two button
plates, the heart meter, the swap medallion and the timer pill. The buttons are drawn with
`border-image`, so one painted plate stretches to any width without redrawing the bevels, and the
plate art keeps its carved corners at any size.

See [docs/ART-BRIEF.md](docs/ART-BRIEF.md) for the style and camera conventions used.

## License

MIT — see [LICENSE](LICENSE).
