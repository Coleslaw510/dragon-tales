import { ISLAND, CELL, CAMERA, BUILDINGS } from './config.js';

// buildable diamond in world units, derived from the fractions in config
export const DIAMOND = {
  cx: ISLAND.diamond.cx * ISLAND.size,
  cy: ISLAND.diamond.cy * ISLAND.size,
  halfW: ISLAND.diamond.halfW * ISLAND.size,
  halfH: ISLAND.diamond.halfH * ISLAND.size,
};

// The ground is one isometric lattice of square tiles: a tile is CELL.w wide and CELL.h tall
// on screen, and a building covers a w x h rectangle of them. Nothing is stretched or halved.
export function cellCenter(u, v) {
  return {
    x: DIAMOND.cx + ((u - v) * CELL.w) / 2,
    y: DIAMOND.cy + ((u + v) * CELL.h) / 2,
  };
}

// the footprint of a building record, or of a building type key
export function footprintOf(x) {
  return typeof x === 'string' ? BUILDINGS[x].footprint : BUILDINGS[x.type].footprint;
}

// centre of a footprint whose top-left tile is (u, v)
export function blockCenter(u, v, f) {
  return cellCenter(u + (f.w - 1) / 2, v + (f.h - 1) / 2);
}

// inverse of blockCenter — the footprint origin nearest a world point
export function worldToBlock(world, f) {
  const p = (2 * (world.x - DIAMOND.cx)) / CELL.w;
  const q = (2 * (world.y - DIAMOND.cy)) / CELL.h;
  return {
    u: Math.round((p + q) / 2 - (f.w - 1) / 2),
    v: Math.round((q - p) / 2 - (f.h - 1) / 2),
  };
}

// does a footprint sit inside the painted buildable diamond?
export function blockFits(u, v, f) {
  const c = blockCenter(u, v, f);
  const halfW = DIAMOND.halfW - (f.w * CELL.w) / 2;
  const halfH = DIAMOND.halfH - (f.h * CELL.h) / 2;
  const dx = Math.abs(c.x - DIAMOND.cx);
  const dy = Math.abs(c.y - DIAMOND.cy);
  return dx / halfW + dy / halfH <= 0.9;
}

// a footprint as a rectangle of tiles, for overlap tests
export function blockRect(u, v, f) {
  return { u, v, w: f.w, h: f.h };
}

// two tile rectangles share at least one tile
export function blocksOverlap(a, b) {
  return a.u < b.u + b.w && b.u < a.u + a.w && a.v < b.v + b.h && b.v < a.v + a.h;
}

// a lattice point: the corner where tiles (u, v), (u-1, v), (u, v-1) and (u-1, v-1) meet
export function cornerPoint(i, j) {
  return cellCenter(i - 0.5, j - 0.5);
}

// the exact four world-space corners of a footprint, in ring order:
// (u, v), (u + w, v), (u + w, v + h), (u, v + h)
export function blockCorners(u, v, w, h) {
  return [cornerPoint(u, v), cornerPoint(u + w, v), cornerPoint(u + w, v + h), cornerPoint(u, v + h)];
}

// a single tile inside the diamond, for drawing the ground grid
export function cellFits(u, v) {
  const c = cellCenter(u, v);
  const halfW = DIAMOND.halfW - CELL.w / 2;
  const halfH = DIAMOND.halfH - CELL.h / 2;
  return Math.abs(c.x - DIAMOND.cx) / halfW + Math.abs(c.y - DIAMOND.cy) / halfH <= 0.94;
}

function gridLimit() {
  return Math.ceil((DIAMOND.halfW / CELL.w + DIAMOND.halfH / CELL.h) * 2) + 6;
}

// every tile origin where a footprint of this shape is legal. Computed once per shape.
const SPOT_CACHE = new Map();
export function allSpots(f) {
  const key = `${f.w}x${f.h}`;
  if (SPOT_CACHE.has(key)) return SPOT_CACHE.get(key);
  const out = [];
  const lim = gridLimit();
  for (let u = -lim; u <= lim; u++) {
    for (let v = -lim; v <= lim; v++) {
      if (blockFits(u, v, f)) out.push({ u, v });
    }
  }
  SPOT_CACHE.set(key, out);
  return out;
}

// every tile inside the buildable diamond, for the ground grid
let CELLS = null;
export function allCells() {
  if (CELLS) return CELLS;
  const out = [];
  const lim = gridLimit();
  for (let u = -lim; u <= lim; u++) {
    for (let v = -lim; v <= lim; v++) {
      if (cellFits(u, v)) out.push({ u, v });
    }
  }
  CELLS = out;
  return out;
}

export function freeSpots(buildings, f, ignoreId = null) {
  return allSpots(f).filter((s) => {
    const mine = blockRect(s.u, s.v, f);
    return !buildings.some(
      (b) => b.id !== ignoreId && blocksOverlap(mine, blockRect(b.u, b.v, footprintOf(b)))
    );
  });
}

export class Camera {
  constructor() {
    this.x = DIAMOND.cx;
    this.y = DIAMOND.cy;
    this.z = CAMERA.startZ;
    this.vw = 1;
    this.vh = 1;
  }

  resize(w, h) {
    this.vw = w;
    this.vh = h;
    // never zoom out further than roughly the whole island
    const fitZ = Math.min(w, h) / (ISLAND.size * 0.92);
    this.minZ = Math.max(CAMERA.minZ, Math.min(fitZ, CAMERA.maxZ));
    this.z = Math.min(Math.max(this.z, this.minZ), CAMERA.maxZ);
    this.clamp();
  }

  toScreen(wx, wy) {
    return {
      x: (wx - this.x) * this.z + this.vw / 2,
      y: (wy - this.y) * this.z + this.vh / 2,
    };
  }

  toWorld(sx, sy) {
    return {
      x: (sx - this.vw / 2) / this.z + this.x,
      y: (sy - this.vh / 2) / this.z + this.y,
    };
  }

  pan(dxScreen, dyScreen) {
    this.x -= dxScreen / this.z;
    this.y -= dyScreen / this.z;
    this.clamp();
  }

  zoomAt(sx, sy, factor) {
    const before = this.toWorld(sx, sy);
    this.z = Math.min(Math.max(this.z * factor, this.minZ), CAMERA.maxZ);
    const after = this.toWorld(sx, sy);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
    this.clamp();
  }

  clamp() {
    const limit = ISLAND.size * 0.62;
    this.x = Math.min(Math.max(this.x, DIAMOND.cx - limit), DIAMOND.cx + limit);
    this.y = Math.min(Math.max(this.y, DIAMOND.cy - limit), DIAMOND.cy + limit);
  }
}
