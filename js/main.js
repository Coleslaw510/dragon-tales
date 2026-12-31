import { BUILDINGS, BUILD_W, CELL, CAMERA } from './config.js';
import { loadAll, IMG } from './assets.js';
import { Game } from './state.js';
import { Camera, blockCenter, freeSpots } from './grid.js';
import { render, buildingSpriteRect, dragonSpot } from './render.js';
import * as UI from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const cam = new Camera();

let game = Game.load() || Game.fresh();
const view = { vw: 0, vh: 0, dpr: 1 };
const popups = [];
let ghost = null;
let lastT = performance.now();
let dpr = 1;

const app = {
  game,
  cam,
  placeType: null,
  setPlaceType(type) {
    app.placeType = type;
    ghost = null;
    if (type) {
      const def = BUILDINGS[type];
      UI.showHint(`Tap a glowing spot · ${def.cost} coins`);
    } else {
      UI.hideHint();
    }
    UI.refreshBuildBar();
  },
};

// ---------------- boot ----------------

async function boot() {
  const fill = document.getElementById('bootFill');
  await loadAll((p) => {
    if (fill) fill.style.width = Math.round(p * 100) + '%';
  });

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));

  UI.initUI(app);
  bindInput();

  // focus the hatchery on first run
  const h = game.hatchery();
  if (h) {
    const c = blockCenter(h.u, h.v, 2);
    cam.x = c.x;
    cam.y = c.y + 30;
  }
  cam.clamp();

  document.getElementById('boot').classList.add('done');
  setTimeout(() => document.getElementById('boot')?.remove(), 600);

  requestAnimationFrame(loop);

  setInterval(() => game.save(), 8000);
  window.addEventListener('pagehide', () => game.save());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) game.save();
  });
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  view.vw = w;
  view.vh = h;
  view.dpr = dpr;
  cam.resize(w, h);
}

// ---------------- loop ----------------

function loop(now) {
  const dt = Math.min(100, now - lastT);
  lastT = now;

  game.tick();

  for (let i = popups.length - 1; i >= 0; i--) {
    popups[i].age += dt;
    if (popups[i].age >= popups[i].ttl) popups.splice(i, 1);
  }

  render(ctx, game, cam, view, now, {
    placeType: app.placeType,
    ghost,
    popups,
  });

  requestAnimationFrame(loop);
}

// ---------------- input ----------------

const pointers = new Map();
let dragging = false;
let pinchDist = 0;
let downAt = 0;

function bindInput() {
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0 });
    downAt = performance.now();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
    dragging = false;
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      // desktop hover → preview ghost
      if (app.placeType && e.pointerType === 'mouse') {
        const w = cam.toWorld(e.clientX, e.clientY);
        ghost = spotAt(w);
      }
      return;
    }
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.moved += Math.abs(dx) + Math.abs(dy);
    p.x = e.clientX;
    p.y = e.clientY;

    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0) {
        const f = d / pinchDist;
        cam.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, f);
      }
      pinchDist = d;
      dragging = true;
      return;
    }

    if (p.moved > 8) {
      dragging = true;
      cam.pan(dx, dy);
      if (app.placeType) ghost = null;
    }
  });

  const end = (e) => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchDist = 0;
    if (!p) return;
    const wasTap = !dragging && p.moved < 10 && pointers.size === 0 && performance.now() - downAt < 600;
    if (wasTap) handleTap(p.sx, p.sy);
    if (pointers.size === 0) dragging = false;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    cam.zoomAt(e.clientX, e.clientY, e.deltaY > 0 ? 0.92 : 1.08);
  }, { passive: false });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

function spotAt(world) {
  const n = BUILDINGS[app.placeType]?.cells || 2;
  const spots = freeSpots(game.s.buildings, n);
  let best = null;
  let bestD = Infinity;
  for (const s of spots) {
    const c = blockCenter(s.u, s.v, n);
    const dx = Math.abs(world.x - c.x) / ((n * CELL.w) / 2);
    const dy = Math.abs(world.y - c.y) / ((n * CELL.h) / 2);
    if (dx + dy <= 1) return s;
    const d = dx + dy;
    if (d < bestD) { bestD = d; best = s; }
  }
  return bestD < 1.6 ? best : null;
}

function handleTap(sx, sy) {
  const world = cam.toWorld(sx, sy);

  if (app.placeType) {
    const spot = spotAt(world);
    if (!spot) {
      UI.showHint('Move closer to the grass');
      return;
    }
    const def = BUILDINGS[app.placeType];
    const r = game.placeBuilding(app.placeType, spot.u, spot.v);
    if (!r.ok) {
      UI.toast(r.reason === 'coins' ? 'Not enough coins' : 'Can\'t build there', 'art/icon_coin.webp');
      return;
    }
    ghost = null;
    popup(world.x, world.y - 40, `-${def.cost}`, '#ffd8a0');
    UI.toast(`${def.name} built`, `art/${def.sprite}.webp`);
    if (game.coins < def.cost) {
      app.setPlaceType(null);
      UI.closeBuildBar();
    }
    return;
  }

  const hit = hitTest(sx, sy);
  if (!hit) {
    if (UI.sheetOpen()) UI.closeSheet();
    return;
  }

  if (hit.kind === 'dragon') {
    UI.openSheet('dragons');
    return;
  }

  const b = hit.building;
  const def = BUILDINGS[b.type];
  if (def.produce && game.isReady(b)) {
    const got = game.collect(b);
    if (got) {
      popup(hit.worldX, hit.worldY - 30, `+${got.amount}`, got.res === 'coins' ? '#ffe6a8' : '#e8ffb0');
      UI.toast(`+${got.amount} ${got.res}`, got.res === 'coins' ? 'art/icon_coin.webp' : 'art/icon_food.webp');
      UI.syncHUD();
    }
    return;
  }
  UI.openBuildingSheet(b);
}

function hitTest(sx, sy) {
  const items = [];

  for (const b of game.s.buildings) {
    const def = BUILDINGS[b.type];
    const r = buildingSpriteRect(b, def);
    const img = IMG[def.sprite];
    const p = cam.toScreen(r.baseX, r.baseY);
    const w = BUILD_W * cam.z;
    const h = ((BUILD_W * img.height) / img.width) * cam.z;
    const left = p.x - w / 2;
    const top = p.y - def.anchorY * h;
    items.push({
      kind: 'building',
      building: b,
      worldX: r.baseX,
      worldY: r.baseY,
      sort: r.baseY,
      x: left + w * 0.06,
      y: top + h * 0.06,
      w: w * 0.88,
      h: h * 0.94,
    });
  }

  for (const d of game.s.dragons) {
    const spot = dragonSpot(game, d, performance.now());
    if (!spot) continue;
    const p = cam.toScreen(spot.x, spot.y);
    const w = 96 * cam.z;
    const h = w * 1.1;
    items.push({
      kind: 'dragon',
      dragon: d,
      worldX: spot.x,
      worldY: spot.y,
      sort: spot.y,
      x: p.x - w / 2,
      y: p.y - h,
      w,
      h,
    });
  }

  items.sort((a, b) => b.sort - a.sort); // topmost first
  for (const it of items) {
    if (sx >= it.x && sx <= it.x + it.w && sy >= it.y && sy <= it.y + it.h) return it;
  }
  return null;
}

function popup(x, y, text, color) {
  popups.push({ x, y, text, color, age: 0, ttl: 1100 });
}

// debug hook (harmless in production, handy for tuning)
window.__dbg = () => ({
  z: cam.z, minZ: cam.minZ, vw: view.vw, vh: view.vh, x: cam.x, y: cam.y,
  buildings: game.s.buildings.map((b) => ({ t: b.type, u: b.u, v: b.v, stored: Math.round(b.stored) })),
  eggs: game.hatchery() ? game.hatchery().eggs.length : 0,
});

boot();
