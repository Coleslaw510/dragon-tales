import { ISLAND, CELL, CAMERA } from './config.js';

const D = ISLAND.diamond;

export function cellCenter(u, v) {
  return {
    x: D.cx + ((u - v) * CELL.w) / 2,
    y: D.cy + ((u + v) * CELL.h) / 2,
  };
}

// centre of an n×n block whose top-left cell is (u, v)
export function blockCenter(u, v, n = 2) {
  return cellCenter(u + (n - 1) / 2, v + (n - 1) / 2);
}

// does an n×n block fit inside the painted buildable diamond?
export function blockFits(u, v, n = 2) {
  const c = blockCenter(u, v, n);
  const halfW = D.halfW - (n * CELL.w) / 2;
  const halfH = D.halfH - (n * CELL.h) / 2;
  const dx = Math.abs(c.x - D.cx);
  const dy = Math.abs(c.y - D.cy);
  return dx / halfW + dy / halfH <= 0.9;
}

export function blocksOverlap(a, b, n = 2) {
  return a.u < b.u + n && b.u < a.u + n && a.v < b.v + n && b.v < a.v + n;
}

// all cell positions where an n×n block is legal and free
export function freeSpots(buildings, n = 2) {
  const out = [];
  const span = 12;
  for (let u = -span; u <= span; u++) {
    for (let v = -span; v <= span; v++) {
      if (!blockFits(u, v, n)) continue;
      const clash = buildings.some((b) => blocksOverlap({ u, v }, b, n));
      if (!clash) out.push({ u, v });
    }
  }
  return out;
}

// nearest legal block position to a world point
export function nearestFreeSpot(world, buildings, n = 2) {
  const spots = freeSpots(buildings, n);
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
    this.x = D.cx;
    this.y = D.cy;
    this.z = CAMERA.startZ;
    this.vw = 1;
    this.vh = 1;
  }

  resize(w, h) {
    this.vw = w;
    this.vh = h;
    // never show more than the whole island
    const fitZ = Math.min(w / (ISLAND.size * 0.92), h / (ISLAND.size * 0.92));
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
    this.x = Math.min(Math.max(this.x, D.cx - limit), D.cx + limit);
    this.y = Math.min(Math.max(this.y, D.cy - limit), D.cy + limit);
  }
}
