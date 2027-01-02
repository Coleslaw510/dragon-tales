import {
  BUILDINGS, SPECIES, START, ECON,
  xpForLevel, xpForDragon, dragonStats, START_LAYOUT, SAVE_KEY, LEGACY_SAVE_KEYS,
  BASE_SPECIES, combineSpeciesList, RARITY_META, rarityMult, ELEMENT_UNLOCK_LEVEL,
} from './config.js';
import { blockFits, blockRect, blocksOverlap, footprintOf } from './grid.js';
import { CROP_BY_KEY } from './farm.js';

const now = () => Date.now();
// eggs carry `hatchAt`; `readyAt` is the name the field had before breeding and hatching were
// split, and a save written then is read through here rather than migrated in a hurry
const eggAt = (e) => (e.hatchAt != null ? e.hatchAt : e.readyAt || 0);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export class Game {
  constructor(s) {
    this.s = s;
    this.listeners = new Set();
    // screens that want to shout about a level up (the HUD toast) subscribe here, so the
    // save file never has to know that a toast exists
    this.levelListeners = new Set();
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
      // every species the player has ever had: a dragon on the island, or an egg in a nest
      discovered: [],
      // the mountain's own wait: { species, parents, startedAt, finishAt } or null
      cave: { breeding: null },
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
    if (hatch) g.placeEgg(hatch.id, 'plant', Math.round(SPECIES.plant.hatchMs * 0.6));
    return g;
  }

  // older saves predate the Breeding Mountain; drop one in the first free spot
  ensureBreedingMountain() {
    if (this.s.buildings.some((b) => b.type === 'breeding')) return false;
    const spot = this.nearestFit({ type: 'breeding', id: -1 }, 0, 0);
    if (!spot) return false;
    const b = this.addBuilding('breeding', spot.u, spot.v);
    if (!b) return false;
    b.lastTick = now();
    this.save();
    return true;
  }

  // A save from the old 4 x 2 plot grid can hold buildings that no longer fit on the square
  // 3 x 3 tiles. Slide each one to the nearest legal footprint instead of dropping it.
  refitBuildings() {
    let moved = 0;
    for (const b of this.s.buildings) {
      if (this.canMoveAt(b, b.u, b.v)) continue;
      const spot = this.nearestFit(b, b.u, b.v);
      if (!spot) continue;
      b.u = spot.u;
      b.v = spot.v;
      moved++;
    }
    return moved;
  }

  // ---------- persistence ----------

  static load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      const legacy = raw ? null : LEGACY_SAVE_KEYS.find((k) => localStorage.getItem(k));
      if (!raw && !legacy) return null;
      const s = JSON.parse(raw || localStorage.getItem(legacy));
      if (!s || s.v !== 1 || !Array.isArray(s.buildings)) return null;
      if (!s.flags) s.flags = {};
      if (!s.cave) s.cave = { breeding: null };
      // leveling shipped later: an old save starts at level 1 with a clean bar, and keeps
      // every dragon and habitat it already had — nothing is ever taken away
      if (typeof s.level !== 'number' || !(s.level >= 1)) s.level = 1;
      if (typeof s.xp !== 'number' || !(s.xp >= 0)) s.xp = 0;
      // farms used to make food on their own; a save from then has no plot on them
      for (const b of s.buildings) if (b.crop === undefined) b.crop = null;
      // timers used to be one field on the egg and nothing at the mountain
      for (const b of s.buildings) {
        for (const e of b.eggs || []) if (e.hatchAt == null) e.hatchAt = e.readyAt != null ? e.readyAt : now();
      }
      const g = new Game(s);
      if (legacy) {
        // the ground changed shape under these buildings: fit them, then write the new save
        g.refitBuildings();
      }
      // saves from before the Breeding Mountain existed get one for free
      g.ensureBreedingMountain();
      // the book shipped later than the saves it opens: seed it from what is already here
      g.seedDiscovered();
      if (legacy) g.save();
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

  // does a footprint at (u, v) share a tile with any building other than `ignoreId`?
  overlapsOther(u, v, def, ignoreId = null) {
    const mine = blockRect(u, v, def.footprint);
    return this.s.buildings.some(
      (o) => o.id !== ignoreId && blocksOverlap(mine, blockRect(o.u, o.v, footprintOf(o)))
    );
  }

  addBuilding(type, u, v) {
    const def = BUILDINGS[type];
    if (!def) return null;
    if (!blockFits(u, v, def.footprint)) return null;
    if (this.overlapsOther(u, v, def)) return null;
    const b = {
      id: this.s.nextId++,
      type, u, v,
      stored: 0,
      lastTick: now(),
      eggs: [],
    };
    // a farm is a plot, not a producer: it is either empty, growing something, or ready
    if (def.kind === 'farm') b.crop = null;
    this.s.buildings.push(b);
    return b;
  }

  canPlace(type, u, v) {
    const def = BUILDINGS[type];
    if (!def) return false;
    if (def.unique && this.s.buildings.some((b) => b.type === type)) return false;
    if (this.s.buildings.filter((b) => b.type === type).length >= (def.max || 99)) return false;
    if (!blockFits(u, v, def.footprint)) return false;
    return !this.overlapsOther(u, v, def);
  }

  placeBuilding(type, u, v) {
    const def = BUILDINGS[type];
    if (!this.canPlace(type, u, v)) return { ok: false, reason: 'blocked' };
    if (this.s.coins < def.cost) return { ok: false, reason: 'coins' };
    this.s.coins -= def.cost;
    const b = this.addBuilding(type, u, v);
    this.reassignHomes();
    this.addXp(ECON.xpPerBuilding);
    this.emit();
    return { ok: true, building: b };
  }

  // can this building legally sit at (u,v)? ignores its own current footprint
  canMoveAt(b, u, v) {
    const def = BUILDINGS[b.type];
    if (!def) return false;
    if (!blockFits(u, v, def.footprint)) return false;
    return !this.overlapsOther(u, v, def, b.id);
  }

  // the legal footprint origin nearest (u0, v0), for sliding a building that no longer fits
  nearestFit(b, u0, v0, lim = 16) {
    let best = null;
    let bestD = Infinity;
    for (let du = -lim; du <= lim; du++) {
      for (let dv = -lim; dv <= lim; dv++) {
        const u = u0 + du;
        const v = v0 + dv;
        const d = du * du + dv * dv;
        if (d >= bestD) continue;
        if (!this.canMoveAt(b, u, v)) continue;
        bestD = d;
        best = { u, v };
      }
    }
    return best;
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
      // every dragon adds its level bonus and its rarity bonus: a legendary at the same
      // level earns three times what a common does, which is what rarity is for
      const ds = this.dragonsIn(b.id);
      const mult = ds.reduce(
        (sum, d) => sum + (1 + (d.level - 1) * 0.4) * rarityMult(d.species), 0
      );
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

  // ---------- crops ----------
  //
  // A farm holds at most one crop: { id, startedAt, finishAt }, all absolute timestamps. The
  // three states the UI and the world read are idle (no crop), growing (now < finishAt) and
  // ready (now >= finishAt). Nothing ticks it along, so a crop finishes while the game is shut.

  crop(b) { return b && b.crop ? b.crop : null; }

  cropDef(b) {
    const c = this.crop(b);
    return c ? CROP_BY_KEY[c.id] || null : null;
  }

  cropLeft(b) {
    const c = this.crop(b);
    return c ? Math.max(0, c.finishAt - now()) : 0;
  }

  cropReady(b) {
    const c = this.crop(b);
    return !!c && now() >= c.finishAt;
  }

  // how far along the plot is, 0..1 — the world draws this as a thin bar under the countdown
  cropProgress(b) {
    const c = this.crop(b);
    if (!c) return 0;
    const total = Math.max(1, c.finishAt - c.startedAt);
    return Math.max(0, Math.min(1, (now() - c.startedAt) / total));
  }

  plantCrop(b, cropId) {
    const def = BUILDINGS[b.type];
    const crop = CROP_BY_KEY[cropId];
    if (!def || def.kind !== 'farm' || !crop) return { ok: false, reason: 'bad' };
    if (this.crop(b)) return { ok: false, reason: 'busy' };
    if (this.s.coins < crop.cost) return { ok: false, reason: 'coins' };
    this.s.coins -= crop.cost;
    const t = now();
    b.crop = { id: crop.key, startedAt: t, finishAt: t + crop.growMs };
    this.emit();
    return { ok: true, crop, finishAt: b.crop.finishAt };
  }

  // the only way food comes out of a farm: a crop that has actually finished
  harvestCrop(b) {
    const crop = this.cropDef(b);
    if (!crop || !this.cropReady(b)) return null;
    b.crop = null;
    this.s.food += crop.yield;
    this.s.stats.collected += crop.yield;
    this.addXp(crop.xp);
    this.emit();
    return { crop, food: crop.yield, xp: crop.xp };
  }

  // gems for finishing a crop now, at the same rate as everything else
  speedCropCost(b) {
    return Math.max(1, Math.ceil((this.cropLeft(b) / 1000) * ECON.rushGemPerSecond));
  }

  speedUpCrop(b) {
    const c = this.crop(b);
    if (!c || this.cropReady(b)) return false;
    const cost = this.speedCropCost(b);
    if (this.s.gems < cost) return false;
    this.s.gems -= cost;
    c.finishAt = now();
    this.emit();
    return true;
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
    this.discover(species);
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
    this.addXp(ECON.feedPlayerXp);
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

  // An egg's hatch timer is the species' own `hatchMs`, unless a caller (the starter save, a
  // test) asks for something else. `hatchAt` is an absolute timestamp, so it survives a reload.
  placeEgg(hatchId, species, incubateMs = null, slot = null) {
    const hatch = this.building(hatchId);
    if (!hatch) return null;
    const free = this.freeNests(hatch);
    if (!free.length) return null;
    if (slot == null || !free.includes(slot)) slot = free[0];
    const sp = SPECIES[species];
    const ms = incubateMs == null ? (sp ? sp.hatchMs : 20000) : incubateMs;
    const t = now();
    const egg = { id: this.s.nextId++, species, slot, startAt: t, hatchAt: t + ms };
    hatch.eggs.push(egg);
    this.discover(species);
    this.emit();
    return egg;
  }

  eggLeft(egg) { return Math.max(0, eggAt(egg) - now()); }

  eggReady(egg) { return now() >= eggAt(egg); }

  // Hatching places the dragon where the player said it should live. `homeId` is the habitat
  // picked from the hatchery's habitat picker; without one the first matching habitat with room
  // is used. If nowhere can take it, nothing happens and the egg stays in its nest — an egg is
  // never lost to a full island.
  hatchEgg(hatchId, eggId, homeId = null) {
    const hatch = this.building(hatchId);
    if (!hatch) return null;
    const i = hatch.eggs.findIndex((e) => e.id === eggId);
    if (i < 0) return null;
    const egg = hatch.eggs[i];
    if (!this.eggReady(egg)) return null;
    const home = homeId != null ? this.building(homeId) : null;
    if (home && !this.canHouse(home, egg.species)) return null;
    const target = home ? home.id : this.findHome(egg.species);
    if (!target) return null;
    hatch.eggs.splice(i, 1);
    const d = this.addDragon(egg.species, target);
    this.s.stats.hatched++;
    const meta = RARITY_META[SPECIES[egg.species].rarity];
    this.addXp(meta ? meta.hatchXp : ECON.xpPerHatch);
    this.emit();
    return d;
  }

  rushCost(egg) {
    const left = this.eggLeft(egg) / 1000;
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
    egg.hatchAt = now();
    delete egg.readyAt;
    this.emit();
    return true;
  }

  // ---------- where a dragon can live ----------

  // every habitat that could take this species, in island order. A full one is still listed —
  // the hatchery shows it with its count and a disabled Place, so the player can see why.
  habitatsFor(species) {
    const els = SPECIES[species].elements;
    return this.s.buildings
      .filter((b) => {
        const def = BUILDINGS[b.type];
        return def.kind === 'habitat' && els.includes(def.element);
      })
      .map((b) => {
        const def = BUILDINGS[b.type];
        const used = this.dragonsIn(b.id).length;
        return { b, def, used, cap: def.capacity, space: def.capacity - used };
      });
  }

  canHouse(home, species) {
    const def = BUILDINGS[home.type];
    return !!def
      && def.kind === 'habitat'
      && SPECIES[species].elements.includes(def.element)
      && this.dragonsIn(home.id).length < def.capacity;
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

  // The Dragon Book counts a species as unlocked once it has ever been here — a dragon that
  // hatched, a dragon that was sold later, or an egg still incubating all count. Selling the
  // last one does not take the page back out of the book.
  discover(species) {
    if (!Array.isArray(this.s.discovered)) this.s.discovered = [];
    if (!SPECIES[species] || this.s.discovered.includes(species)) return false;
    this.s.discovered.push(species);
    return true;
  }

  // A save written before the book existed has no `discovered` list: fill it from what is
  // already standing on the island and incubating in the hatchery.
  seedDiscovered() {
    let added = 0;
    for (const k of this.ownedSpecies()) if (this.discover(k)) added++;
    return added;
  }

  isDiscovered(species) {
    return Array.isArray(this.s.discovered) && this.s.discovered.includes(species);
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

  // ---------- breeding at the mountain ----------
  //
  // The mountain is its own wait, not a shortcut into a nest. Breeding resolves the species
  // straight away — nothing is rolled — and parks it here with two absolute timestamps, so the
  // countdown is honest whether the game is open, closed, or reloaded halfway through. When it
  // is done the egg sits at the mountain until the player sends it to a nest, and only then
  // does that species' (shorter) hatch timer start.

  breeding() { return (this.s.cave && this.s.cave.breeding) || null; }

  breedingReady() {
    const b = this.breeding();
    return !!b && now() >= b.finishAt;
  }

  breedingLeft() {
    const b = this.breeding();
    return b ? Math.max(0, b.finishAt - now()) : 0;
  }

  rushBreedCost() {
    return Math.max(1, Math.ceil((this.breedingLeft() / 1000) * ECON.rushGemPerSecond));
  }

  rushBreed() {
    const b = this.breeding();
    if (!b || this.breedingReady()) return false;
    const cost = this.rushBreedCost();
    if (this.s.gems < cost) return false;
    this.s.gems -= cost;
    b.finishAt = now();
    this.emit();
    return true;
  }

  // move the finished egg into a free nest, which starts the hatch timer
  sendToHatchery() {
    const b = this.breeding();
    if (!b) return { ok: false, reason: 'none' };
    if (!this.breedingReady()) return { ok: false, reason: 'wait' };
    const hatch = this.hatchery();
    if (!hatch) return { ok: false, reason: 'no-hatchery' };
    if (!this.freeNests(hatch).length) return { ok: false, reason: 'full' };
    const egg = this.placeEgg(hatch.id, b.species, SPECIES[b.species].hatchMs);
    if (!egg) return { ok: false, reason: 'full' };
    this.s.cave.breeding = null;
    this.emit();
    return { ok: true, egg, species: b.species, hatchId: hatch.id };
  }

  breed(aId, bId) {
    if (aId === bId) return { ok: false, reason: 'same' };
    const a = this.dragon(aId);
    const b = this.dragon(bId);
    if (!a || !b) return { ok: false, reason: 'missing' };
    if (!this.hatchery()) return { ok: false, reason: 'no-hatchery' };
    if (this.breeding()) return { ok: false, reason: 'busy' };
    const species = this.breedResult(a, b);
    if (!species) return { ok: false, reason: 'no-combo' };
    const sp = SPECIES[species];
    const t = now();
    if (!this.s.cave) this.s.cave = { breeding: null };
    this.s.cave.breeding = {
      species,
      parents: [a.id, b.id],
      rarity: sp.rarity,
      startedAt: t,
      finishAt: t + sp.breedMs,
    };
    this.emit();
    return { ok: true, species, finishAt: t + sp.breedMs, ms: sp.breedMs };
  }

  // ---------- player progression ----------

  // Player xp. A single harvest can cross two levels, so this loops rather than checking
  // once; each level pays a small purse and any element that opens at that exact level is
  // reported back so the HUD can say so. Returns { ups, level, unlocked }.
  addXp(n) {
    n = Math.max(0, Math.round(n || 0));
    if (!n) return { ups: 0, level: this.s.level, unlocked: [] };
    this.s.xp += n;
    let ups = 0;
    const unlocked = [];
    while (this.s.xp >= xpForLevel(this.s.level)) {
      this.s.xp -= xpForLevel(this.s.level);
      this.s.level++;
      this.s.gems += ECON.gemsPerLevel;
      this.s.coins += ECON.coinsPerLevel;
      ups++;
      // an element opens when its unlock level is exactly the level just reached
      for (const [el, lvl] of Object.entries(ELEMENT_UNLOCK_LEVEL)) {
        if (lvl === this.s.level) unlocked.push(el);
      }
    }
    if (ups) {
      const info = { ups, level: this.s.level, unlocked };
      for (const fn of this.levelListeners) fn(info);
    }
    return { ups, level: this.s.level, unlocked };
  }

  // what the next level is worth, and which elements are still to come — the level sheet
  nextUnlocks() {
    const out = [];
    for (const [el, lvl] of Object.entries(ELEMENT_UNLOCK_LEVEL)) {
      if (lvl > this.s.level) out.push({ element: el, level: lvl });
    }
    return out.sort((a, b) => a.level - b.level);
  }

  onLevelUp(fn) { this.levelListeners.add(fn); return () => this.levelListeners.delete(fn); }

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
