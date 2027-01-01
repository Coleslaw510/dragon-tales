// All tunable numbers live here. Nothing else in the codebase hardcodes balance.

// Shown in Settings and compared against version.json to warn about a stale cached copy.
// Bump APP_VERSION whenever you want existing installs to notice an update.
export const APP_VERSION = '1.12.0';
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
  xpPerHatch: 40,
  gemsPerLevel: 4,
};

// player level curve
export function xpForLevel(level) {
  return Math.round(160 * Math.pow(level, 1.55));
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
export const SPECIES = {
  plant: {
    key: 'plant',
    name: 'Sprout Dragon',
    short: 'Sprout',
    sprite: 'dragon_plant',
    egg: 'egg_plant',
    elements: ['plant'],
    portrait: 'portrait_plant',
    base: { hp: 980, dmg: 205, spd: 74 },
  },
  water: {
    key: 'water',
    name: 'Tide Dragon',
    short: 'Tide',
    sprite: 'dragon_water',
    egg: 'egg_water',
    elements: ['water'],
    portrait: 'portrait_water',
    base: { hp: 1040, dmg: 190, spd: 88 },
  },
  fire: {
    key: 'fire',
    name: 'Ember Dragon',
    short: 'Ember',
    sprite: 'dragon_fire',
    egg: 'egg_fire',
    elements: ['fire'],
    portrait: 'portrait_fire',
    base: { hp: 1020, dmg: 230, spd: 80 },
  },
  earth: {
    key: 'earth',
    name: 'Stone Dragon',
    short: 'Stone',
    sprite: 'dragon_earth',
    egg: 'egg_earth',
    elements: ['earth'],
    portrait: 'portrait_earth',
    base: { hp: 1180, dmg: 180, spd: 62 },
  },
  electric: {
    key: 'electric',
    name: 'Volt Dragon',
    short: 'Volt',
    sprite: 'dragon_electric',
    egg: 'egg_electric',
    elements: ['electric'],
    portrait: 'portrait_electric',
    base: { hp: 940, dmg: 225, spd: 92 },
  },
  ice: {
    key: 'ice',
    name: 'Frost Dragon',
    short: 'Frost',
    sprite: 'dragon_ice',
    egg: 'egg_ice',
    elements: ['ice'],
    portrait: 'portrait_ice',
    base: { hp: 1120, dmg: 195, spd: 70 },
  },
  metal: {
    key: 'metal',
    name: 'Steel Dragon',
    short: 'Steel',
    sprite: 'dragon_metal',
    egg: 'egg_metal',
    elements: ['metal'],
    portrait: 'portrait_metal',
    base: { hp: 1240, dmg: 210, spd: 56 },
  },
  air: {
    key: 'air',
    name: 'Gale Dragon',
    short: 'Gale',
    sprite: 'dragon_air',
    egg: 'egg_air',
    elements: ['air'],
    portrait: 'portrait_air',
    base: { hp: 900, dmg: 200, spd: 100 },
  },

  // ---- combinations: breeding only, no habitat of their own ----
  campfire: {
    key: 'campfire',
    name: 'Campfire Dragon',
    short: 'Campfire',
    sprite: 'dragon_campfire',
    egg: 'egg_campfire',
    elements: ['fire', 'plant'],
    portrait: 'portrait_campfire',
    hybrid: true,
    base: { hp: 1090, dmg: 240, spd: 76 },
  },
  cactus: {
    key: 'cactus',
    name: 'Cactus Dragon',
    short: 'Cactus',
    sprite: 'dragon_cactus',
    egg: 'egg_cactus',
    elements: ['earth', 'plant'],
    portrait: 'portrait_cactus',
    hybrid: true,
    base: { hp: 1180, dmg: 200, spd: 64 },
  },
  toaster: {
    key: 'toaster',
    name: 'Toaster Dragon',
    short: 'Toaster',
    sprite: 'dragon_toaster',
    egg: 'egg_toaster',
    elements: ['metal', 'fire'],
    portrait: 'portrait_toaster',
    hybrid: true,
    base: { hp: 1230, dmg: 235, spd: 62 },
  },
  icecube: {
    key: 'icecube',
    name: 'Ice Cube Dragon',
    short: 'Ice Cube',
    sprite: 'dragon_icecube',
    egg: 'egg_icecube',
    elements: ['ice', 'water'],
    portrait: 'portrait_icecube',
    hybrid: true,
    base: { hp: 1130, dmg: 200, spd: 76 },
  },
  snowman: {
    key: 'snowman',
    name: 'Snowman Dragon',
    short: 'Snowman',
    sprite: 'dragon_snowman',
    egg: 'egg_snowman',
    elements: ['ice', 'earth'],
    portrait: 'portrait_snowman',
    hybrid: true,
    base: { hp: 1240, dmg: 190, spd: 60 },
  },
  popcorn: {
    key: 'popcorn',
    name: 'Popcorn Dragon',
    short: 'Popcorn',
    sprite: 'dragon_popcorn',
    egg: 'egg_popcorn',
    elements: ['fire', 'air'],
    portrait: 'portrait_popcorn',
    hybrid: true,
    base: { hp: 1020, dmg: 225, spd: 92 },
  },
  lavalamp: {
    key: 'lavalamp',
    name: 'Lava Lamp Dragon',
    short: 'Lava Lamp',
    sprite: 'dragon_lavalamp',
    egg: 'egg_lavalamp',
    elements: ['fire', 'water'],
    portrait: 'portrait_lavalamp',
    hybrid: true,
    base: { hp: 1120, dmg: 210, spd: 78 },
  },
  slushie: {
    key: 'slushie',
    name: 'Slushie Dragon',
    short: 'Slushie',
    sprite: 'dragon_slushie',
    egg: 'egg_slushie',
    elements: ['water', 'ice'],
    portrait: 'portrait_slushie',
    hybrid: true,
    base: { hp: 1150, dmg: 195, spd: 74 },
  },
  ducky: {
    key: 'ducky',
    name: 'Rubber Ducky Dragon',
    short: 'Ducky',
    sprite: 'dragon_ducky',
    egg: 'egg_ducky',
    elements: ['water', 'air'],
    portrait: 'portrait_ducky',
    hybrid: true,
    base: { hp: 980, dmg: 200, spd: 96 },
  },
  dandelion: {
    key: 'dandelion',
    name: 'Dandelion Dragon',
    short: 'Dandelion',
    sprite: 'dragon_dandelion',
    egg: 'egg_dandelion',
    elements: ['plant', 'air'],
    portrait: 'portrait_dandelion',
    hybrid: true,
    base: { hp: 960, dmg: 190, spd: 98 },
  },
  terrarium: {
    key: 'terrarium',
    name: 'Terrarium Dragon',
    short: 'Terrarium',
    sprite: 'dragon_terrarium',
    egg: 'egg_terrarium',
    elements: ['earth', 'plant'],
    portrait: 'portrait_terrarium',
    hybrid: true,
    base: { hp: 1240, dmg: 185, spd: 58 },
  },
};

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
    produce: { res: 'food', rate: 1.1, cap: 90 },
    desc: 'Grows dragon food. Tap to harvest.',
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

export const HATCH_MS = 45 * 1000;      // egg incubation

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
