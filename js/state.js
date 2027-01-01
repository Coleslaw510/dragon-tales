import {
  BUILDINGS, SPECIES, START, ECON, HATCH_MS,
  xpForLevel, xpForDragon, dragonStats, START_LAYOUT, SAVE_KEY,
  BASE_SPECIES, combineSpeciesList,
} from './config.js';
import { blockCenter, blockFits, blocksOverlap } from './grid.js';

const now = () => Date.now();
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export class Game {
  constructor(s) {
    this.s = s;
    this.listeners = new Set();
  }

  static fresh() {
    const s = {
      v: 1,
      savedAt: now(),
      coins: START.coins,
      gems: START.gems,
      food: START.food,
      level: 1,
      xp: 0,
      nextId: 1,
      buildings: [],
      dragons: [],
      stats: { hatched: 0, collected: 0 },
      flags: {},
    };
    const g = new Game(s);
    for (const p of START_LAYOUT) {
      const b = g.addBuilding(p.type, p.u, p.v);
      if (b) b.lastTick = now();
    }
    // three starter dragons — plant, water and fire — so the very first pairing has a
    // combination to make (plant + fire is the Campfire Dragon)
    const plantHome = s.buildings.find((b) => b.type === 'habitat_plant');
    const waterHome = s.buildings.find((b) => b.type === 'habitat_water');
    const fireHome = s.buildings.find((b) => b.type === 'habitat_fire');
    if (plantHome) g.addDragon('plant', plantHome.id);
    if (waterHome) g.addDragon('water', waterHome.id);
    if (fireHome) g.addDragon('fire', fireHome.id);
    // one egg already incubating so the hatchery has something to do
    const hatch = s.buildings.find((b) => b.type === 'hatchery');
    if (hatch) g.placeEgg(hatch.id, 'plant', Math.round(HATCH_MS * 0.6));
    return g;
  }

  // older saves predate the Breeding Mountain; drop one in the first free spot
  ensureBreedingMountain() {
    if (this.s.buildings.some((b) => b.type === 'breeding')) return false;
    const spots = [[5, -1], [5, -3], [-6, -3], [6, 1], [0, -5], [-3, 4], [3, 3], [-8, -1]];
    for (const [u, v] of spots) {
      if (!this.canPlace('breeding', u, v)) continue;
      const b = this.addBuilding('breeding', u, v);
      if (b) {
        b.lastTick = now();
        this.save();
        return true;
      }
    }
    return false;
  }

  // ---------- persistence ----------

  static load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || s.v !== 1 || !Array.isArray(s.buildings)) return null;
      if (!s.flags) s.flags = {};
      const g = new Game(s);
      // saves from before the Breeding Mountain existed get one for free
      g.ensureBreedingMountain();
      return g;
    } catch (e) {
      console.warn('save unreadable, starting fresh', e);
      return null;
    }
  }

  save() {
    this.s.savedAt = now();
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.s));
      return true;
    } catch (e) {
      console.warn('save failed', e);
      return false;
    }
  }

  reset() {
    localStorage.removeItem(SAVE_KEY);
    location.reload();
  }

  // ---------- lookups ----------

  get coins() { return this.s.coins; }
  get gems() { return this.s.gems; }
  get food() { return this.s.food; }
  get level() { return this.s.level; }

  building(id) { return this.s.buildings.find((b) => b.id === id); }
  dragon(id) { return this.s.dragons.find((d) => d.id === id); }
  hatchery() { return this.s.buildings.find((b) => b.type === 'hatchery'); }
  dragonsIn(buildingId) { return this.s.dragons.filter((d) => d.homeId === buildingId); }
  def(b) { return BUILDINGS[b.type]; }

  xpToNext() { return xpForLevel(this.s.level); }
  xpProgress() { return Math.min(1, this.s.xp / this.xpToNext()); }

  // ---------- buildings ----------

  addBuilding(type, u, v) {
    const def = BUILDINGS[type];
    if (!def) return null;
    if (!blockFits(u, v, def.cells)) return null;
    if (this.s.buildings.some((b) => blocksOverlap({ u, v }, b, def.cells))) return null;
    const b = {
      id: this.s.nextId++,
      type, u, v,
      stored: 0,
      lastTick: now(),
      eggs: [],
    };
    this.s.buildings.push(b);
    return b;
  }

  canPlace(type, u, v) {
    const def = BUILDINGS[type];
    if (!def) return false;
    if (def.unique && this.s.buildings.some((b) => b.type === type)) return false;
    if (this.s.buildings.filter((b) => b.type === type).length >= (def.max || 99)) return false;
    if (!blockFits(u, v, def.cells)) return false;
    return !this.s.buildings.some((b) => blocksOverlap({ u, v }, b, def.cells));
  }

  placeBuilding(type, u, v) {
    const def = BUILDINGS[type];
    if (!this.canPlace(type, u, v)) return { ok: false, reason: 'blocked' };
    if (this.s.coins < def.cost) return { ok: false, reason: 'coins' };
    this.s.coins -= def.cost;
    const b = this.addBuilding(type, u, v);
    this.reassignHomes();
    this.emit();
    return { ok: true, building: b };
  }

  // can this building legally sit at (u,v)? ignores its own current footprint
  canMoveAt(b, u, v) {
    const def = BUILDINGS[b.type];
    if (!blockFits(u, v, def.cells)) return false;
    return !this.s.buildings.some(
      (o) => o.id !== b.id && blocksOverlap({ u, v }, o, def.cells)
    );
  }

  moveBuilding(b, u, v) {
    if (!this.canMoveAt(b, u, v)) return false;
    if (b.u === u && b.v === v) return true;
    b.u = u;
    b.v = v;
    this.emit();
    return true;
  }

  // move any dragon with nowhere to live into a matching habitat that has room
  reassignHomes() {
    for (const d of this.s.dragons) {
      const home = this.building(d.homeId);
      // a dragon may live in any habitat that shares one of its elements
      if (home && SPECIES[d.species].elements.includes(BUILDINGS[home.type].element)) continue;
      d.homeId = this.findHome(d.species);
    }
  }

  buildingRate(b) {
    const def = BUILDINGS[b.type];
    if (!def.produce) return 0;
    if (def.kind === 'habitat') {
      const ds = this.dragonsIn(b.id);
      const mult = ds.reduce((sum, d) => sum + (1 + (d.level - 1) * 0.4), 0);
      return def.produce.rate * mult;
    }
    return def.produce.rate;
  }

  buildingCap(b) {
    const def = BUILDINGS[b.type];
    if (!def.produce) return 0;
    if (def.kind === 'habitat') return def.produce.cap * Math.max(1, this.dragonsIn(b.id).length);
    return def.produce.cap;
  }

  // accrue stored resources for every producing building
  tick(t = now()) {
    for (const b of this.s.buildings) {
      const def = BUILDINGS[b.type];
      if (!def.produce) continue;
      const dt = Math.max(0, (t - b.lastTick) / 1000);
      b.lastTick = t;
      const rate = this.buildingRate(b);
      if (rate <= 0) { b.stored = 0; continue; }
      b.stored = Math.min(this.buildingCap(b), b.stored + rate * dt);
    }
  }

  isReady(b) {
    const def = BUILDINGS[b.type];
    if (!def.produce) return false;
    return this.buildingRate(b) > 0 && b.stored >= this.buildingCap(b) * 0.18;
  }

  collect(b) {
    const def = BUILDINGS[b.type];
    if (!def.produce) return null;
    const amount = Math.floor(b.stored);
    if (amount <= 0) return null;
    b.stored -= amount;
    if (def.produce.res === 'coins') {
      this.s.coins += amount;
      this.addXp(amount * ECON.xpPerCoin);
    } else {
      this.s.food += amount;
      this.addXp(amount * ECON.xpPerFood);
    }
    this.s.stats.collected += amount;
    this.emit();
    return { res: def.produce.res, amount };
  }

  // ---------- dragons ----------

  addDragon(species, homeId) {
    if (!homeId) homeId = this.findHome(species);
    const d = {
      id: this.s.nextId++,
      species,
      level: 1,
      xp: 0,
      homeId: homeId || null,
      bornAt: now(),
    };
    this.s.dragons.push(d);
    return d;
  }

  findHome(species) {
    const els = SPECIES[species].elements;
    const options = this.s.buildings.filter((b) => {
      const def = BUILDINGS[b.type];
      return (
        def.kind === 'habitat' &&
        els.includes(def.element) &&
        this.dragonsIn(b.id).length < def.capacity
      );
    });
    return options.length ? options[0].id : null;
  }

  dragonXpToNext(d) { return xpForDragon(d.level); }

  dragonStats(d) { return dragonStats(d.species, d.level); }

  // Selling a dragon pays back coins — roughly what it took to level it — and frees its
  // slot in the habitat. Refuse if it is the only dragon, so nobody can soft-lock.
  sellDragon(d) {
    if (this.s.dragons.length <= 1) return { ok: false, reason: 'last' };
    const refund = Math.round(80 + 45 * (d.level - 1));
    this.s.dragons = this.s.dragons.filter((x) => x.id !== d.id);
    this.s.coins += refund;
    this.emit();
    return { ok: true, refund };
  }

  feed(d) {
    if (this.s.food < ECON.feedCost) return { ok: false, reason: 'food' };
    this.s.food -= ECON.feedCost;
    d.xp += ECON.feedXp;
    let leveled = 0;
    while (d.xp >= this.dragonXpToNext(d)) {
      d.xp -= this.dragonXpToNext(d);
      d.level++;
      leveled++;
    }
    this.addXp(6);
    this.emit();
    return { ok: true, leveled };
  }

  // ---------- eggs ----------

  freeNests(hatch) {
    const used = new Set(hatch.eggs.map((e) => e.slot));
    const out = [];
    for (let i = 0; i < 3; i++) if (!used.has(i)) out.push(i);
    return out;
  }

  placeEgg(hatchId, species, incubateMs = HATCH_MS, slot = null) {
    const hatch = this.building(hatchId);
    if (!hatch) return null;
    const free = this.freeNests(hatch);
    if (!free.length) return null;
    if (slot == null || !free.includes(slot)) slot = free[0];
    const t = now();
    const egg = { id: this.s.nextId++, species, slot, startAt: t, readyAt: t + incubateMs };
    hatch.eggs.push(egg);
    this.emit();
    return egg;
  }

  eggReady(egg) { return now() >= egg.readyAt; }

  hatchEgg(hatchId, eggId) {
    const hatch = this.building(hatchId);
    if (!hatch) return null;
    const i = hatch.eggs.findIndex((e) => e.id === eggId);
    if (i < 0) return null;
    const egg = hatch.eggs[i];
    if (!this.eggReady(egg)) return null;
    hatch.eggs.splice(i, 1);
    const d = this.addDragon(egg.species, this.findHome(egg.species));
    this.s.stats.hatched++;
    this.addXp(ECON.xpPerHatch);
    this.emit();
    return d;
  }

  rushCost(egg) {
    const left = Math.max(0, (egg.readyAt - now()) / 1000);
    return Math.max(1, Math.ceil(left * ECON.rushGemPerSecond));
  }

  rushEgg(hatchId, eggId) {
    const hatch = this.building(hatchId);
    if (!hatch) return false;
    const egg = hatch.eggs.find((e) => e.id === eggId);
    if (!egg) return false;
    const cost = this.rushCost(egg);
    if (this.s.gems < cost) return false;
    this.s.gems -= cost;
    egg.readyAt = now();
    this.emit();
    return true;
  }

  // every base dragon is for sale as an egg: the player always knows which dragon they get
  buyEgg(hatchId, species = null) {
    if (this.s.coins < ECON.buyEggCost) return { ok: false, reason: 'coins' };
    const hatch = this.building(hatchId);
    if (!hatch || !this.freeNests(hatch).length) return { ok: false, reason: 'full' };
    if (!species || !BASE_SPECIES.includes(species)) species = BASE_SPECIES[0];
    this.s.coins -= ECON.buyEggCost;
    const egg = this.placeEgg(hatchId, species);
    return { ok: true, egg, species };
  }

  // the combination the pair breeds into, or null when no dragon joins those elements yet
  // A pair can carry more than one dragon (ice cube and slushie are both ice + water), so
  // nothing is rolled here either: the pair gives the first of them you do not own yet.
  // That makes the second dragon on a pair reachable, and once you own both you get the
  // first one again — still the same answer every time you look at that pair.
  breedResult(a, b) {
    const list = combineSpeciesList(a.species, b.species);
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    const owned = this.ownedSpecies();
    return list.find((k) => !owned.has(k)) || list[0];
  }

  // every species the player already has: dragons on the island plus eggs in the nests
  ownedSpecies() {
    const out = new Set(this.s.dragons.map((d) => d.species));
    for (const b of this.s.buildings) for (const e of b.eggs || []) out.add(e.species);
    return out;
  }

  // What a pair lays. The pair decides it — nothing is rolled — so this is the whole truth
  // before you commit. Breeding never returns a base dragon: the egg is always the
  // combination of both parents' elements, and a pair with no combination lays nothing.
  breedingOutcomes(a, b) {
    const win = this.breedResult(a, b);
    if (!win) return [];
    const els = SPECIES[win].elements;
    return [{ species: win, yours: true, note: els.map(cap).join(' + ') }];
  }

  breed(aId, bId) {
    if (aId === bId) return { ok: false, reason: 'same' };
    const a = this.dragon(aId);
    const b = this.dragon(bId);
    if (!a || !b) return { ok: false, reason: 'missing' };
    const hatch = this.hatchery();
    if (!hatch) return { ok: false, reason: 'no-hatchery' };
    if (!this.freeNests(hatch).length) return { ok: false, reason: 'full' };
    const species = this.breedResult(a, b);
    if (!species) return { ok: false, reason: 'no-combo' };
    const egg = this.placeEgg(hatch.id, species, HATCH_MS);
    this.s.lastEgg = egg.id;
    this.emit();
    return { ok: true, egg, species };
  }

  // ---------- player progression ----------

  addXp(n) {
    this.s.xp += n;
    let ups = 0;
    while (this.s.xp >= xpForLevel(this.s.level)) {
      this.s.xp -= xpForLevel(this.s.level);
      this.s.level++;
      this.s.gems += ECON.gemsPerLevel;
      ups++;
    }
    return ups;
  }

  // ---------- events ----------

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(this); }
}

export function formatNum(n) {
  n = Math.floor(n);
  if (n >= 1e6) return (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(n % 1e3 === 0 ? 0 : 1) + 'k';
  return n.toLocaleString('en-US');
}

export function formatTime(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}h ${m % 60}m`;
  }
  return m > 0 ? `${m}:${String(r).padStart(2, '0')}` : `${r}s`;
}
