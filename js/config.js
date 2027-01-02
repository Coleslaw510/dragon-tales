// All tunable numbers live here. Nothing else in the codebase hardcodes balance.

// Shown in Settings and compared against version.json to warn about a stale cached copy.
// Bump APP_VERSION whenever you want existing installs to notice an update.
export const APP_VERSION = '1.19.0';
export const BUILD_DATE = '2027-01-01';

// --- world geometry ---
// The island sprite is drawn at `size` world units. Raising `size` makes the island
// bigger without changing building size, so it holds more plots: 2x size = 4x area.
export const ISLAND = {
  size: 2048,
  // buildable diamond, as fractions of `size` (measured off the painted island)
  diamond: { cx: 0, cy: -0.0352, halfW: 0.3164, halfH: 0.2617 },
};

// One painted tile of the island's diamond pattern, measured off art/island.webp
// (autocorrelation of the grass texture: 46 x 34 px at 1:1). Keeping the cell at the
// painted tile size makes the grid read as squares lying on the ground.
export const CELL = { w: 46, h: 34 };

// on-screen width of a building sprite, world units. A 3 x 3 plot is 138 wide, so the art
// overhangs its tiles by a hair and neighbours never collide.
export const BUILD_W = 162;

// Landscape has much less height, so it starts pulled back to keep the island readable.
export const CAMERA = { minZ: 0.19, maxZ: 1.1, startZ: 0.82, landscapeZ: 0.7 };

export const START = { coins: 600, gems: 25, food: 150 };

// --- economy ---
export const ECON = {
  feedCost: 12,           // food per feed
  feedXp: 45,             // dragon xp per feed
  buyEggCost: 260,        // coins
  rushGemPerSecond: 0.05, // 1 gem per 20s remaining
  xpPerCoin: 0.04,        // player xp per coin collected
  xpPerFood: 0.06,
  xpPerHatch: 40,          // fallback only — RARITY_META.hatchXp is what actually pays
  xpPerBuilding: 20,       // player xp for putting a habitat or building down
  feedPlayerXp: 8,         // player xp per feed, on top of the dragon's own
  gemsPerLevel: 2,         // level ups are paid in coins and gems, never asked for money
  coinsPerLevel: 250,
};

// --- rarity, and the two timers every dragon carries ---
// Breeding and hatching are two separate waits: the mountain takes `breedMs` to make the egg,
// then the hatchery takes `hatchMs` to hatch it. Both are plain milliseconds and both are
// written into the save as absolute timestamps, so they keep running while the game is closed.
//
// These numbers are deliberately short for the alpha — the whole loop is testable in about a
// minute. Scale them up for release by editing this one table: nothing else in the game
// assumes a timer is small, and a species can still override its own pair inline
// (`breedMs: 4 * 60_000`) if a particular dragon should be the exception.
export const RARITY = {
  common:    { breedMs: 15 * 1000, hatchMs: 20 * 1000 },
  uncommon:  { breedMs: 30 * 1000, hatchMs: 40 * 1000 },
  rare:      { breedMs: 60 * 1000, hatchMs: 60 * 1000 },
  epic:      { breedMs: 90 * 1000, hatchMs: 90 * 1000 },
  legendary: { breedMs: 150 * 1000, hatchMs: 120 * 1000 },
};

// What a rarity *looks* like and what it pays. `mult` scales the coins a dragon adds to its
// habitat every second, so a legendary earns three times what a common does at the same level —
// the reason to chase one beyond the collection. `hatchXp` is the player xp for hatching it.
export const RARITY_META = {
  common:    { label: 'Common',    color: '#6f8f4e', mult: 1.0, hatchXp: 40 },
  uncommon:  { label: 'Uncommon',  color: '#2f86c9', mult: 1.3, hatchXp: 70 },
  rare:      { label: 'Rare',      color: '#7d55c7', mult: 1.7, hatchXp: 120 },
  epic:      { label: 'Epic',      color: '#d1801f', mult: 2.2, hatchXp: 200 },
  legendary: { label: 'Legendary', color: '#c43f38', mult: 3.0, hatchXp: 320 },
};

// A rarity pill, used on the dragon card, the book and the cave's result list. Lives here
// beside the table it reads so all three screens say the same word in the same colour.
export function rarityTag(rarity) {
  const m = RARITY_META[rarity] || RARITY_META.common;
  return `<span class="rarity r-${rarity || 'common'}" style="--rar:${m.color}">${m.label}</span>`;
}

export function rarityMult(species) {
  const sp = SPECIES[species];
  const m = sp && RARITY_META[sp.rarity];
  return m ? m.mult : 1;
}

// --- elements and when they open ---
// The eight elements in the order the ribbon shows them. Fire and earth are there from the
// first minute; the rest arrive as the player levels, which is what makes a level mean
// something. Nothing already on the island is ever taken away — this only gates the shop.
export const ELEMENTS = ['fire', 'earth', 'water', 'plant', 'air', 'metal', 'ice', 'electric'];

export const ELEMENT_UNLOCK_LEVEL = {
  fire: 1, earth: 1, water: 3, plant: 5, air: 7, metal: 9, ice: 12, electric: 15,
};

export function unlockLevelFor(element) {
  return ELEMENT_UNLOCK_LEVEL[element] || 1;
}

// the elements a player at `level` may buy for
export function elementsAtLevel(level) {
  return ELEMENTS.filter((e) => unlockLevelFor(e) <= level);
}

// --- crops ---
// A farm is no longer a tap-for-food button. You buy a seed, the plot grows it on its own
// clock, and you harvest when it is done — the same three states as the hatchery: idle,
// growing, ready. Every timer is an absolute timestamp in the save, so a crop finishes while
// the game is closed.
//
// The grow times are short on purpose while the game is in alpha. Scale them up here; nothing
// else assumes a crop is quick. Cost and yield are tuned so a tier pays back roughly 2x its
// seed price, with the slower ones paying better per minute.
export const CROPS = [
  { key: 'dewberry',   name: 'Dewberry',   cost: 50,   yield: 25,   xp: 10,  growMs: 15 * 1000 },
  { key: 'sunwheat',   name: 'Sunwheat',   cost: 250,  yield: 140,  xp: 40,  growMs: 60 * 1000 },
  { key: 'firepepper', name: 'Firepepper', cost: 1000, yield: 600,  xp: 120, growMs: 300 * 1000 },
  { key: 'starfruit',  name: 'Starfruit',  cost: 3500, yield: 2200, xp: 350, growMs: 900 * 1000 },
];

export const CROP_BY_KEY = Object.fromEntries(CROPS.map((c) => [c.key, c]));

// player level curve
// Player xp needed to get from `level` to the next one. Deliberately quick at the start —
// the first level is 100 xp, about a minute of collecting — and it grows smoothly from there
// so early progress feels good and later levels still take a session.
export function xpForLevel(level) {
  return Math.round(100 * Math.pow(level, 1.45));
}

// dragon level curve
export function xpForDragon(level) {
  return Math.round(90 * Math.pow(level, 1.35));
}

// Flavour stats for the dragon screen. There is no battle system yet, so these are
// deterministic level-scaled numbers rather than combat values.
export function dragonStats(species, level) {
  const b = SPECIES[species].base;
  const k = level - 1;
  return {
    hp: Math.round(b.hp * (1 + 0.14 * k)),
    dmg: Math.round(b.dmg * (1 + 0.12 * k)),
    spd: Math.round(b.spd * (1 + 0.035 * k)),
  };
}

// Every dragon is a set of elements. A base dragon has exactly one element and is the only
// kind sold in the hatchery; anything with two elements is a combination and can only be
// obtained by breeding. `element` (singular) is gone on purpose: a dragon can now belong to
// more than one habitat type.
//
// `bounds` is the dragon's content box, measured from the alpha of its hero sprite: w and h
// are the painted size in px of the source image, cx is the horizontal centre of that box and
// bottom is where its feet sit. Whole-sprite animation scales and pivots around those numbers,
// so a new dragon needs its own measured box — everything else about its art is derived from
// the key below.
export const SPECIES = {
  plant: {
    key: 'plant',
    name: 'Plant Dragon',
    short: 'Plant',
    elements: ['plant'],
    bounds: { w: 470, h: 540, cx: 245, bottom: 550 },
    base: { hp: 980, dmg: 205, spd: 74 },
    rarity: 'common',
  },
  water: {
    key: 'water',
    name: 'Water Dragon',
    short: 'Water',
    elements: ['water'],
    bounds: { w: 479, h: 539, cx: 249, bottom: 549 },
    base: { hp: 1040, dmg: 190, spd: 88 },
    rarity: 'common',
  },
  fire: {
    key: 'fire',
    name: 'Fire Dragon',
    short: 'Fire',
    elements: ['fire'],
    bounds: { w: 500, h: 524, cx: 250, bottom: 524 },
    base: { hp: 1020, dmg: 230, spd: 80 },
    rarity: 'common',
  },
  earth: {
    key: 'earth',
    name: 'Earth Dragon',
    short: 'Earth',
    elements: ['earth'],
    bounds: { w: 500, h: 508, cx: 250, bottom: 508 },
    base: { hp: 1180, dmg: 180, spd: 62 },
    rarity: 'common',
  },
  electric: {
    key: 'electric',
    name: 'Electric Dragon',
    short: 'Electric',
    elements: ['electric'],
    bounds: { w: 500, h: 531, cx: 250, bottom: 531 },
    base: { hp: 940, dmg: 225, spd: 92 },
    rarity: 'common',
  },
  ice: {
    key: 'ice',
    name: 'Ice Dragon',
    short: 'Ice',
    elements: ['ice'],
    bounds: { w: 500, h: 533, cx: 250, bottom: 533 },
    base: { hp: 1120, dmg: 195, spd: 70 },
    rarity: 'common',
  },
  metal: {
    key: 'metal',
    name: 'Metal Dragon',
    short: 'Metal',
    elements: ['metal'],
    bounds: { w: 500, h: 505, cx: 250, bottom: 505 },
    base: { hp: 1240, dmg: 210, spd: 56 },
    rarity: 'common',
  },
  air: {
    key: 'air',
    name: 'Air Dragon',
    short: 'Air',
    elements: ['air'],
    bounds: { w: 500, h: 526, cx: 250, bottom: 526 },
    base: { hp: 900, dmg: 200, spd: 100 },
    rarity: 'common',
  },

  // ---- combinations: breeding only, no habitat of their own ----
  campfire: {
    key: 'campfire',
    name: 'Campfire Dragon',
    short: 'Campfire',
    elements: ['fire', 'plant'],
    bounds: { w: 500, h: 515, cx: 250, bottom: 515 },
    hybrid: true,
    base: { hp: 1090, dmg: 240, spd: 76 },
    rarity: 'uncommon',
  },
  cactus: {
    key: 'cactus',
    name: 'Cactus Dragon',
    short: 'Cactus',
    elements: ['earth', 'plant'],
    bounds: { w: 500, h: 578, cx: 250, bottom: 578 },
    hybrid: true,
    base: { hp: 1180, dmg: 200, spd: 64 },
    rarity: 'uncommon',
  },
  toaster: {
    key: 'toaster',
    name: 'Toaster Dragon',
    short: 'Toaster',
    elements: ['metal', 'fire'],
    bounds: { w: 500, h: 473, cx: 250, bottom: 473 },
    hybrid: true,
    base: { hp: 1230, dmg: 235, spd: 62 },
    rarity: 'rare',
  },
  icecube: {
    key: 'icecube',
    name: 'Ice Cube Dragon',
    short: 'Ice Cube',
    elements: ['ice', 'water'],
    bounds: { w: 500, h: 439, cx: 250, bottom: 439 },
    hybrid: true,
    base: { hp: 1130, dmg: 200, spd: 76 },
    rarity: 'rare',
  },
  snowman: {
    key: 'snowman',
    name: 'Snowman Dragon',
    short: 'Snowman',
    elements: ['ice', 'earth'],
    bounds: { w: 500, h: 494, cx: 250, bottom: 494 },
    hybrid: true,
    base: { hp: 1240, dmg: 190, spd: 60 },
    rarity: 'rare',
  },
  popcorn: {
    key: 'popcorn',
    name: 'Popcorn Dragon',
    short: 'Popcorn',
    elements: ['fire', 'air'],
    bounds: { w: 500, h: 527, cx: 250, bottom: 527 },
    hybrid: true,
    base: { hp: 1020, dmg: 225, spd: 92 },
    rarity: 'rare',
  },
  lavalamp: {
    key: 'lavalamp',
    name: 'Lava Lamp Dragon',
    short: 'Lava Lamp',
    elements: ['fire', 'water'],
    bounds: { w: 491, h: 668, cx: 254, bottom: 677 },
    hybrid: true,
    base: { hp: 1120, dmg: 210, spd: 78 },
    rarity: 'epic',
  },
  slushie: {
    key: 'slushie',
    name: 'Slushie Dragon',
    short: 'Slushie',
    elements: ['water', 'ice'],
    bounds: { w: 500, h: 547, cx: 250, bottom: 547 },
    hybrid: true,
    base: { hp: 1150, dmg: 195, spd: 74 },
    rarity: 'rare',
  },
  ducky: {
    key: 'ducky',
    name: 'Rubber Ducky Dragon',
    short: 'Ducky',
    elements: ['water', 'air'],
    bounds: { w: 500, h: 524, cx: 250, bottom: 524 },
    hybrid: true,
    base: { hp: 980, dmg: 200, spd: 96 },
    rarity: 'uncommon',
  },
  dandelion: {
    key: 'dandelion',
    name: 'Dandelion Dragon',
    short: 'Dandelion',
    elements: ['plant', 'air'],
    bounds: { w: 500, h: 486, cx: 250, bottom: 487 },
    hybrid: true,
    base: { hp: 960, dmg: 190, spd: 98 },
    rarity: 'uncommon',
  },
  terrarium: {
    key: 'terrarium',
    name: 'Terrarium Dragon',
    short: 'Terrarium',
    elements: ['earth', 'plant'],
    bounds: { w: 500, h: 577, cx: 250, bottom: 577 },
    hybrid: true,
    base: { hp: 1240, dmg: 185, spd: 58 },
    rarity: 'rare',
  },

  // ---- batch three ----
  mud: {
    key: 'mud',
    name: 'Mud Dragon',
    short: 'Mud',
    elements: ['earth', 'water'],
    bounds: { w: 500, h: 522, cx: 250, bottom: 522 },
    hybrid: true,
    base: { hp: 1150, dmg: 205, spd: 66 },
    rarity: 'uncommon',
  },
  sparkplug: {
    key: 'sparkplug',
    name: 'Sparkplug Dragon',
    short: 'Sparkplug',
    elements: ['metal', 'electric'],
    bounds: { w: 500, h: 651, cx: 250, bottom: 651 },
    hybrid: true,
    base: { hp: 1180, dmg: 245, spd: 72 },
    rarity: 'rare',
  },
  battery: {
    key: 'battery',
    name: 'Battery Dragon',
    short: 'Battery',
    elements: ['metal', 'electric'],
    bounds: { w: 500, h: 491, cx: 250, bottom: 491 },
    hybrid: true,
    base: { hp: 1260, dmg: 220, spd: 60 },
    rarity: 'rare',
  },
  lawnmower: {
    key: 'lawnmower',
    name: 'Lawnmower Dragon',
    short: 'Lawnmower',
    elements: ['metal', 'plant'],
    bounds: { w: 500, h: 468, cx: 250, bottom: 468 },
    hybrid: true,
    base: { hp: 1120, dmg: 250, spd: 70 },
    rarity: 'uncommon',
  },
  thundercloud: {
    key: 'thundercloud',
    name: 'Thundercloud Dragon',
    short: 'Thundercloud',
    elements: ['air', 'electric'],
    bounds: { w: 500, h: 433, cx: 250, bottom: 433 },
    hybrid: true,
    base: { hp: 1240, dmg: 265, spd: 96 },
    rarity: 'epic',
  },
  submarine: {
    key: 'submarine',
    name: 'Submarine Dragon',
    short: 'Submarine',
    elements: ['water', 'metal'],
    bounds: { w: 500, h: 392, cx: 250, bottom: 392 },
    hybrid: true,
    base: { hp: 1300, dmg: 215, spd: 68 },
    rarity: 'rare',
  },

  // ---- batch four ----
  pinball: {
    key: 'pinball',
    name: 'Pinball Dragon',
    short: 'Pinball',
    elements: ['metal', 'electric'],
    bounds: { w: 500, h: 391, cx: 250, bottom: 391 },
    hybrid: true,
    base: { hp: 1200, dmg: 240, spd: 84 },
    rarity: 'rare',
  },
  blender: {
    key: 'blender',
    name: 'Blender Dragon',
    short: 'Blender',
    elements: ['water', 'metal'],
    bounds: { w: 500, h: 576, cx: 250, bottom: 576 },
    hybrid: true,
    base: { hp: 1270, dmg: 200, spd: 74 },
    rarity: 'uncommon',
  },
  snowglobe: {
    key: 'snowglobe',
    name: 'Snow Globe Dragon',
    short: 'Snow Globe',
    elements: ['ice', 'metal'],
    bounds: { w: 500, h: 414, cx: 250, bottom: 414 },
    hybrid: true,
    base: { hp: 1340, dmg: 195, spd: 56 },
    rarity: 'rare',
  },
  neon: {
    key: 'neon',
    name: 'Neon Dragon',
    short: 'Neon',
    elements: ['air', 'electric'],
    bounds: { w: 500, h: 462, cx: 250, bottom: 462 },
    hybrid: true,
    base: { hp: 1230, dmg: 270, spd: 102 },
    rarity: 'epic',
  },
};

// A species' three pieces of art are named after its key, so adding a dragon is one entry
// above plus the files themselves: art/dragon_<key>.webp, art/egg_<key>.webp and
// art/ui/portrait_<key>.webp. assets.js builds its manifest from these keys.
const PLACEHOLDER_BOUNDS = { w: 500, h: 530, cx: 250, bottom: 530 };
for (const [key, sp] of Object.entries(SPECIES)) {
  sp.sprite = `dragon_${key}`;
  sp.egg = `egg_${key}`;
  sp.portrait = `portrait_${key}`;
  // a dragon added before its alpha has been measured still draws, just a little off
  if (!sp.bounds) sp.bounds = { ...PLACEHOLDER_BOUNDS };
  // every dragon ends up carrying its own two timers, read off the rarity table above —
  // a new species only has to say `rarity: 'rare'` to get sensible numbers
  if (!sp.rarity) sp.rarity = 'common';
  const r = RARITY[sp.rarity] || RARITY.common;
  if (sp.breedMs == null) sp.breedMs = r.breedMs;
  if (sp.hatchMs == null) sp.hatchMs = r.hatchMs;
}

// the eight sold in the hatchery, in the order they are listed
export const BASE_SPECIES = Object.keys(SPECIES).filter((k) => !SPECIES[k].hybrid);

// every species whose elements are exactly this set, in the order they are listed above.
// Two dragons can share one pair (ice cube and slushie are both ice + water), so this is a
// list, not a single answer.
export function speciesListForElements(els) {
  const want = [...els].sort().join('+');
  return Object.keys(SPECIES).filter((k) => [...SPECIES[k].elements].sort().join('+') === want);
}

// the species whose elements are exactly this set, if one exists
export function speciesForElements(els) {
  return speciesListForElements(els)[0] || null;
}

// every combination a pair of species can breed into: the union of their elements, never a
// base dragon. Usually one dragon, occasionally two or more.
export function combineSpeciesList(a, b) {
  const union = [...new Set([...SPECIES[a].elements, ...SPECIES[b].elements])];
  if (union.length < 2) return []; // a single element would be a base dragon
  const exact = speciesListForElements(union);
  if (exact.length) return exact;
  // once dragons carry three or more elements, fall back to the first combination that
  // fits inside the union, so a wide pair still produces something real
  for (const k of Object.keys(SPECIES)) {
    const sp = SPECIES[k];
    if (!sp.hybrid || sp.elements.length !== 2) continue;
    if (sp.elements.every((e) => union.includes(e))) return [k];
  }
  return [];
}

// the first combination a pair breeds into, for callers that only need one answer
export function combineSpecies(a, b) {
  return combineSpeciesList(a, b)[0] || null;
}

export const BUILDINGS = {
  hatchery: {
    key: 'hatchery',
    name: 'Hatchery',
    kind: 'hatchery',
    sprite: 'building_hatchery',
    footprint: { w: 3, h: 3 }, // tiles on the ground, a square plot
    anchorY: 0.76,
    cost: 0,
    unique: true,
    max: 1,
    desc: 'Nests where eggs wait to hatch. Tap a nest to welcome a new dragon.',
    // measured on the art: the three woven baskets on the porch
    nests: [
      { x: 0.372, y: 0.788 },
      { x: 0.632, y: 0.735 },
      { x: 0.775, y: 0.658 },
    ],
  },
  farm: {
    key: 'farm',
    name: 'Farm',
    kind: 'farm',
    sprite: 'building_farm',
    footprint: { w: 2, h: 2 }, // tiles on the ground, a square plot
    anchorY: 0.78,
    cost: 180,
    max: 8,
    desc: 'Plant a crop, wait for it to grow, then harvest the food.',
  },
  breeding: {
    key: 'breeding',
    name: 'Breeding Mountain',
    kind: 'breeding',
    sprite: 'building_breeding',
    artScale: 1.22, // a landmark, so it reads bigger than a habitat
    flip: false, // this art already faces down-right, so it is not mirrored
    footprint: { w: 3, h: 3 }, // tiles on the ground, a square plot
    anchorY: 0.85,
    cost: 0,
    unique: true,
    max: 1,
    desc: 'Pair two dragons here and they lay an egg in the hatchery.',
  },
  habitat_plant: {
    key: 'habitat_plant',
    name: 'Plant Habitat',
    kind: 'habitat',
    sprite: 'habitat_plant',
    footprint: { w: 3, h: 3 }, // tiles on the ground, a square plot
    anchorY: 0.53,
    standY: 0.675,
    cost: 240,
    max: 8,
    element: 'plant',
    capacity: 2,
    produce: { res: 'coins', rate: 2.2, cap: 220 },
    desc: 'Leafy home for plant dragons. Produces coins.',
  },
  habitat_water: {
    key: 'habitat_water',
    name: 'Water Habitat',
    kind: 'habitat',
    sprite: 'habitat_water',
    footprint: { w: 3, h: 3 }, // tiles on the ground, a square plot
    anchorY: 0.53,
    standY: 0.665,
    cost: 240,
    max: 8,
    element: 'water',
    capacity: 2,
    produce: { res: 'coins', rate: 2.2, cap: 220 },
    desc: 'A spring-fed pool for water dragons. Produces coins.',
  },
  habitat_fire: {
    key: 'habitat_fire',
    name: 'Fire Habitat',
    kind: 'habitat',
    sprite: 'habitat_fire',
    artScale: 0.963, // fire art fills the full 700px, plant leaves margins
    footprint: { w: 3, h: 3 }, // tiles on the ground, a square plot
    anchorY: 0.53,
    standY: 0.675,
    cost: 240,
    max: 8,
    element: 'fire',
    capacity: 2,
    produce: { res: 'coins', rate: 2.2, cap: 220 },
    desc: 'A lava-warmed hollow for fire dragons. Produces coins.',
  },
  habitat_earth: {
    key: 'habitat_earth',
    name: 'Earth Habitat',
    kind: 'habitat',
    sprite: 'habitat_earth',
    artScale: 0.963, // earth art fills the full 700px, plant leaves margins
    footprint: { w: 3, h: 3 }, // tiles on the ground, a square plot
    anchorY: 0.53,
    standY: 0.675,
    cost: 240,
    max: 8,
    element: 'earth',
    capacity: 2,
    produce: { res: 'coins', rate: 2.2, cap: 220 },
    desc: 'A sandy den for earth dragons. Produces coins.',
  },
  habitat_electric: {
    key: 'habitat_electric',
    name: 'Electric Habitat',
    kind: 'habitat',
    sprite: 'habitat_electric',
    flip: false, // painted facing down-right, so it is not mirrored
    // The four new habitats were painted taller than the first batch, so each one gets an
    // anchorY that keeps the front edge of its base ring on the same line as the others,
    // and a standY 0.145 below that, where the dragons' feet belong.
    footprint: { w: 3, h: 3 }, // tiles on the ground, a square plot
    anchorY: 0.578,
    standY: 0.723,
    cost: 240,
    max: 8,
    element: 'electric',
    capacity: 2,
    produce: { res: 'coins', rate: 2.2, cap: 220 },
    desc: 'A lightning-wired ruin for electric dragons. Produces coins.',
  },
  habitat_ice: {
    key: 'habitat_ice',
    name: 'Ice Habitat',
    kind: 'habitat',
    sprite: 'habitat_ice',
    flip: false, // painted facing down-right, so it is not mirrored
    footprint: { w: 3, h: 3 }, // tiles on the ground, a square plot
    anchorY: 0.533,
    standY: 0.678,
    cost: 240,
    max: 8,
    element: 'ice',
    capacity: 2,
    produce: { res: 'coins', rate: 2.2, cap: 220 },
    desc: 'A frozen hollow for ice dragons. Produces coins.',
  },
  habitat_metal: {
    key: 'habitat_metal',
    name: 'Metal Habitat',
    kind: 'habitat',
    sprite: 'habitat_metal',
    flip: false, // painted facing down-right, so it is not mirrored
    footprint: { w: 3, h: 3 }, // tiles on the ground, a square plot
    anchorY: 0.622,
    standY: 0.767,
    cost: 240,
    max: 8,
    element: 'metal',
    capacity: 2,
    produce: { res: 'coins', rate: 2.2, cap: 220 },
    desc: 'A riveted forge yard for metal dragons. Produces coins.',
  },
  habitat_air: {
    key: 'habitat_air',
    name: 'Air Habitat',
    kind: 'habitat',
    sprite: 'habitat_air',
    flip: false, // painted facing down-right, so it is not mirrored
    footprint: { w: 3, h: 3 }, // tiles on the ground, a square plot
    anchorY: 0.621,
    standY: 0.766,
    cost: 240,
    max: 8,
    element: 'air',
    capacity: 2,
    produce: { res: 'coins', rate: 2.2, cap: 220 },
    desc: 'A windmill courtyard for air dragons. Produces coins.',
  },
};


// initial island layout, in tiles (u, v) — the block's top-left tile. Two rows of two, one
// row of two, with exactly one empty tile between every pair of neighbours.
export const START_LAYOUT = [
  { type: 'hatchery', u: -2, v: -4 },
  { type: 'breeding', u: 2, v: -4 },
  { type: 'habitat_plant', u: -2, v: 0 },
  { type: 'habitat_water', u: 2, v: 0 },
  { type: 'habitat_fire', u: -2, v: 4 },
  { type: 'farm', u: 2, v: 4 },
];

// v4: the island moved from 4 x 2 plots on a diamond lattice to square 3 x 3 tiles, so old
// saves are re-fitted on load instead of being read as-is (see Game.load).
export const SAVE_KEY = 'dragontales.save.v4';
export const LEGACY_SAVE_KEYS = ['dragontales.save.v3'];
