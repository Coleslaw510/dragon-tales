// All tunable numbers live here. Nothing else in the codebase hardcodes balance.

// --- world geometry (island texture is 1024 world units across) ---
export const ISLAND = {
  size: 1024,
  // buildable diamond measured off the painted island, in world units relative to island centre
  diamond: { cx: 0, cy: -36, halfW: 324, halfH: 268 },
};

// isometric cell. ratio matches the 3/4 angle the buildings are painted at
export const CELL = { w: 88, h: 33 };

export const BUILD_W = 190; // on-screen width of a building sprite, world units

export const CAMERA = { minZ: 0.44, maxZ: 1.7, startZ: 0.82 };

export const START = { coins: 600, gems: 25, food: 150 };

// --- economy ---
export const ECON = {
  feedCost: 12,          // food per feed
  feedXp: 45,            // dragon xp per feed
  buyEggCost: 260,       // coins
  rushGemPerSecond: 0.05, // 1 gem per 20s remaining
  xpPerCoin: 0.04,       // player xp per coin collected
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

export const SPECIES = {
  plant: {
    key: 'plant',
    name: 'Sprout Dragon',
    short: 'Sprout',
    sprite: 'dragon_plant',
    egg: 'egg_plant',
    element: 'plant',
    tag: 'plant',
  },
  water: {
    key: 'water',
    name: 'Tide Dragon',
    short: 'Tide',
    sprite: 'dragon_water',
    egg: 'egg_water',
    element: 'water',
    tag: 'water',
  },
};

export const BUILDINGS = {
  hatchery: {
    key: 'hatchery',
    name: 'Hatchery',
    kind: 'hatchery',
    sprite: 'building_hatchery',
    cells: 2,
    anchorY: 0.76,
    cost: 0,
    unique: true,
    max: 1,
    desc: 'Nests where eggs wait to hatch. Tap a nest to welcome a new dragon.',
    nests: [
      { x: 0.486, y: 0.800 },
      { x: 0.671, y: 0.720 },
      { x: 0.821, y: 0.655 },
    ],
  },
  farm: {
    key: 'farm',
    name: 'Farm',
    kind: 'farm',
    sprite: 'building_farm',
    cells: 2,
    anchorY: 0.78,
    cost: 180,
    max: 4,
    produce: { res: 'food', rate: 1.1, cap: 90 },
    desc: 'Grows dragon food. Tap to harvest.',
  },
  habitat_plant: {
    key: 'habitat_plant',
    name: 'Grove Habitat',
    kind: 'habitat',
    sprite: 'habitat_plant',
    cells: 2,
    anchorY: 0.53,
    standY: 0.62,
    cost: 240,
    max: 4,
    element: 'plant',
    capacity: 2,
    produce: { res: 'coins', rate: 2.2, cap: 220 },
    desc: 'Leafy home for plant dragons. Produces coins.',
  },
  habitat_water: {
    key: 'habitat_water',
    name: 'Tide Habitat',
    kind: 'habitat',
    sprite: 'habitat_water',
    cells: 2,
    anchorY: 0.53,
    standY: 0.60,
    cost: 240,
    max: 4,
    element: 'water',
    capacity: 2,
    produce: { res: 'coins', rate: 2.2, cap: 220 },
    desc: 'A spring-fed pool for water dragons. Produces coins.',
  },
};

export const HATCH_MS = 45 * 1000;      // egg incubation
export const BREED_MS = 20 * 1000;      // how long two dragons are busy

// initial island layout, in grid cells (u, v) — the block's top-left cell
export const START_LAYOUT = [
  { type: 'hatchery', u: -1, v: -1 },
  { type: 'farm', u: 2, v: -1 },
  { type: 'habitat_plant', u: -3, v: 0 },
  { type: 'habitat_water', u: 1, v: 2 },
];

export const SAVE_KEY = 'dragontales.save.v1';
