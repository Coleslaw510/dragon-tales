import { ISLAND, CELL, CAMERA } from './config.js';

// buildable diamond in world units, derived from the fractions in config
export const DIAMOND = {
  cx: ISLAND.diamond.cx * ISLAND.size,
  cy: ISLAND.diamond.cy * ISLAND.size,
  halfW: ISLAND.diamond.halfW * ISLAND.size,
  halfH: ISLAND.diamond.halfH * ISLAND.size,
};

export function cellCenter(u, v) {
  return {
    x: DIAMOND.cx + ((u - v) * CELL.w) / 2,
    y: DIAMOND.cy + ((u + v) * CELL.h) / 2,
  };
}

// A building always covers `n` tiles across and half that many down (4 x 2) — the shape
// its painted plaza occupies on the island.
const footH = (n) => n / 2;

// centre of a block whose top-left tile is (u, v)
export function blockCenter(u, v, n = 4) {
  return cellCenter(u + (n - 1) / 2, v + (footH(n) - 1) / 2);
}

// inverse of blockCenter — nearest block origin to a world point
export function worldToBlock(world, n = 4) {
  const p = (2 * (world.x - DIAMOND.cx)) / CELL.w;
  const q = (2 * (world.y - DIAMOND.cy)) / CELL.h;
  return {
    u: Math.round((p + q) / 2 - (n - 1) / 2),
    v: Math.round((q - p) / 2 - (footH(n) - 1) / 2),
  };
}

// does a block sit inside the painted buildable diamond?
export function blockFits(u, v, n = 4) {
  const c = blockCenter(u, v, n);
  const halfW = DIAMOND.halfW - (n * CELL.w) / 2;
  const halfH = DIAMOND.halfH - (footH(n) * CELL.h) / 2;
  const dx = Math.abs(c.x - DIAMOND.cx);
  const dy = Math.abs(c.y - DIAMOND.cy);
  return dx / halfW + dy / halfH <= 0.9;
}

// a single tile inside the diamond, for drawing the ground grid
export function cellFits(u, v) {
  const c = cellCenter(u, v);
  const halfW = DIAMOND.halfW - CELL.w / 2;
  const halfH = DIAMOND.halfH - CELL.h / 2;
  return Math.abs(c.x - DIAMOND.cx) / halfW + Math.abs(c.y - DIAMOND.cy) / halfH <= 0.94;
}

export function blocksOverlap(a, b, n = 4) {
  const m = footH(n);
  return a.u < b.u + n && b.u < a.u + n && a.v < b.v + m && b.v < a.v + m;
}

// every tile position where a block is legal. Computed once per footprint.
const SPOT_CACHE = new Map();
export function allSpots(n = 4) {
  if (SPOT_CACHE.has(n)) return SPOT_CACHE.get(n);
  const out = [];
  const lim = Math.ceil((DIAMOND.halfW / CELL.w + DIAMOND.halfH / CELL.h) * 2) + 6;
  for (let u = -lim; u <= lim; u++) {
    for (let v = -lim; v <= lim; v++) {
      if (blockFits(u, v, n)) out.push({ u, v });
    }
  }
  SPOT_CACHE.set(n, out);
  return out;
}

// every tile inside the buildable diamond, for the ground grid
let CELLS = null;
export function allCells() {
  if (CELLS) return CELLS;
  const out = [];
  const lim = Math.ceil((DIAMOND.halfW / CELL.w + DIAMOND.halfH / CELL.h) * 2) + 6;
  for (let u = -lim; u <= lim; u++) {
    for (let v = -lim; v <= lim; v++) {
      if (cellFits(u, v)) out.push({ u, v });
    }
  }
  CELLS = out;
  return out;
}

export function freeSpots(buildings, n = 4, ignoreId = null) {
  return allSpots(n).filter(
    (s) => !buildings.some((b) => b.id !== ignoreId && blocksOverlap(s, b, n))
  );
}

// nearest legal block to a world point, optionally ignoring one building (for drags)
export function nearestFreeSpot(world, buildings, n = 4, ignoreId = null) {
  const spots = freeSpots(buildings, n, ignoreId);
  let best = null;
  let bestD = Infinity;
  for (const s of spots) {
    const c = blockCenter(s.u, s.v, n);
    const d = (c.x - world.x) ** 2 + (c.y - world.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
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
