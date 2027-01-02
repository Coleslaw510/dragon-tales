import { BUILDINGS, CELL, CAMERA } from './config.js';
import { loadAll, IMG } from './assets.js';
import { Game } from './state.js';
import { Camera, blockCenter, blockCorners, worldToBlock, footprintOf, freeSpots } from './grid.js';
import { render, buildingSpriteRect, buildingWidth } from './render.js';
import { dragonAtPoint, pokeDragon } from './dragonanim.js';
import * as UI from './ui.js';
import { initCave, openCave, closeCave, caveOpen, caveDebug } from './cave.js';
import { initShop, openShop, closeShop, shopOpen } from './shop.js';
import { openBook, closeBook, bookOpen } from './book.js';
import { initFarm, openFarm, closeFarm, farmOpen } from './farm.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const cam = new Camera();

let game = Game.load() || Game.fresh();
const view = { vw: 0, vh: 0, dpr: 1 };
const popups = [];
let ghost = null;
let lastT = performance.now();

const HOLD_MS = 300;      // how long to press before a building lifts
const MOVE_SLOP = 10;     // px of movement that cancels a pending hold
const EDGE_PAN = 74;      // px from the screen edge where dragging auto-scrolls
const EDGE_SPEED = 620;   // world units per second at full edge pressure

let hold = null;   // pending long-press
let lastPoke = null; // last dragon the player tapped (handy for tests)
let drag = null;   // active building drag

const app = {
  game,
  cam,
  placeType: null,
  toast: (text, icon) => UI.toast(text, icon),
  // floating "+25" over a building, for rewards the sheet hands out rather than a world tap
  popupAt: (b, text, color) => {
    const r = buildingSpriteRect(b, BUILDINGS[b.type]);
    popup(r.baseX, r.baseY - 30, text, color);
  },
  openHatchery: (b) => UI.openBuildingSheet(b),
  setPlaceType(type) {
    app.placeType = type;
    ghost = null;
    if (type) {
      const def = BUILDINGS[type];
      UI.showHint(`Tap a spot on the grass · ${def.cost} coins`, { cancel: true });
    } else {
      UI.hideHint();
    }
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
  initShop(app);
  initCave(app);
  initFarm(app);
  bindInput();

  const h = game.hatchery();
  if (h) {
    const c = blockCenter(h.u, h.v, BUILDINGS.hatchery.footprint);
    cam.x = c.x;
    cam.y = c.y + 30;
  }
  // a phone on its side has little height, so start pulled back
  if (window.innerWidth > window.innerHeight) {
    cam.z = Math.min(CAMERA.maxZ, Math.max(cam.minZ, CAMERA.landscapeZ));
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

  if (!game.s.flags.holdTip) {
    setTimeout(() => {
      UI.toast('Press and hold a building to move it');
      game.s.flags.holdTip = true;
    }, 1800);
  }
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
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

  if (drag) edgePan(dt);

  render(ctx, game, cam, view, now, {
    mode: app.placeType ? { kind: 'place', type: app.placeType } : drag ? { kind: 'move', building: drag.building } : null,
    ghost,
    drag,
    popups,
  });

  requestAnimationFrame(loop);
}

// keep the island scrolling when you drag a building toward the screen edge
function edgePan(dt) {
  if (!drag) return;
  const p = drag.point;
  let dx = 0;
  let dy = 0;
  if (p.x < EDGE_PAN) dx = (EDGE_PAN - p.x) / EDGE_PAN;
  else if (p.x > view.vw - EDGE_PAN) dx = -(p.x - (view.vw - EDGE_PAN)) / EDGE_PAN;
  if (p.y < EDGE_PAN) dy = (EDGE_PAN - p.y) / EDGE_PAN;
  else if (p.y > view.vh - EDGE_PAN) dy = -(p.y - (view.vh - EDGE_PAN)) / EDGE_PAN;
  if (!dx && !dy) return;
  const step = (EDGE_SPEED * dt) / 1000; // world units
  // cam.x/cam.y are the world point under the screen centre, so pushing the pointer to the
  // right edge must increase cam.x (reveal land to the right), the opposite of a finger drag.
  cam.x -= dx * step;
  cam.y -= dy * step;
  cam.clamp();
  updateDrag();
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
      cancelHold();
    }
    dragging = false;

    if (pointers.size === 1 && !app.placeType) {
      const hit = hitTest(e.clientX, e.clientY);
      if (hit && hit.kind === 'building') {
        hold = {
          id: hit.building.id,
          pid: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          timer: setTimeout(() => beginDrag(), HOLD_MS),
        };
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      // hovering with a mouse shows the same tile the finger would snap to
      if (app.placeType && e.pointerType === 'mouse') {
        const f = BUILDINGS[app.placeType].footprint;
        ghost = worldToBlock(cam.toWorld(e.clientX, e.clientY), f);
      }
      return;
    }
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.moved += Math.abs(dx) + Math.abs(dy);
    p.x = e.clientX;
    p.y = e.clientY;

    // any real movement before the hold fires means this is a pan, not a lift
    if (hold && (Math.abs(p.x - hold.x) > MOVE_SLOP || Math.abs(p.y - hold.y) > MOVE_SLOP)) {
      cancelHold();
    }

    // a building in the air owns the finger: the map never pans under it. Only the edge-pan
    // in the frame loop scrolls the island, so the drop stays exactly where the finger is.
    if (drag) {
      drag.point = { x: e.clientX, y: e.clientY };
      updateDrag();
      return;
    }

    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0) cam.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinchDist);
      pinchDist = d;
      dragging = true;
      return;
    }

    if (p.moved > MOVE_SLOP) {
      dragging = true;
      cam.pan(dx, dy);
      if (app.placeType) ghost = null;
    }
  });

  const end = (e) => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchDist = 0;

    if (drag) {
      finishDrag();
      cancelHold();
      dragging = false;
      return;
    }
    cancelHold();
    if (!p) return;

    const wasTap = !dragging && p.moved < MOVE_SLOP && pointers.size === 0 && performance.now() - downAt < 600;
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

function cancelHold() {
  if (hold) {
    clearTimeout(hold.timer);
    hold = null;
  }
}

// ---------------- building drag ----------------

function beginDrag() {
  if (!hold) return;
  const b = game.building(hold.id);
  const p = pointers.get(hold.pid);
  hold = null;
  if (!b || !p) return;

  const def = BUILDINGS[b.type];
  const c = blockCenter(b.u, b.v, def.footprint);
  const w = cam.toWorld(p.x, p.y);
  drag = {
    building: b,
    footprint: def.footprint,
    offX: c.x - w.x,
    offY: c.y - w.y,
    point: { x: p.x, y: p.y },
    x: c.x,
    y: c.y,
    target: { u: b.u, v: b.v },
    ok: game.canMoveAt(b, b.u, b.v),
  };
  dragging = true;
  ghost = null;
  drag.hintText = '';
  updateDrag();
  if (navigator.vibrate) navigator.vibrate(12);
}

function updateDrag() {
  if (!drag) return;
  const w = cam.toWorld(drag.point.x, drag.point.y);
  drag.x = w.x + drag.offX;
  drag.y = w.y + drag.offY;

  // the tile under the finger, exactly — no magnet, so a blocked tile stays red where it is
  const snapped = worldToBlock({ x: drag.x, y: drag.y }, drag.footprint);
  drag.target = snapped;
  drag.ok = game.canMoveAt(drag.building, snapped.u, snapped.v);
  const text = drag.ok ? 'Drop to move · drag to the edge to scroll' : 'No room here — release to cancel';
  if (text !== drag.hintText) {
    drag.hintText = text;
    UI.showHint(text);
  }
}

function finishDrag() {
  if (!drag) return;
  const { building, target, ok } = drag;
  const moved = target.u !== building.u || target.v !== building.v;
  if (ok && moved) {
    game.moveBuilding(building, target.u, target.v);
  } else if (!ok) {
    // dropped on a blocked or out-of-bounds tile: the building never left its own tiles, so
    // it is already back where it started
    UI.toast('No room there — building put back');
  }
  drag = null;
  UI.hideHint();
  game.save();
}

// ---------------- taps ----------------

function handleTap(sx, sy) {
  const world = cam.toWorld(sx, sy);

  // tapping a dragon makes it do a happy little jump, but the tap still belongs to the
  // habitat behind it — the dragon never swallows a press meant for the building
  const poked = dragonAtPoint(sx, sy);
  if (poked != null) {
    lastPoke = poked;
    pokeDragon(poked, performance.now());
  }

  if (app.placeType) {
    const def = BUILDINGS[app.placeType];
    // the tile under the finger, exactly — the same snap the drag uses
    const spot = worldToBlock(world, def.footprint);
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
    }
    return;
  }

  const hit = hitTest(sx, sy);
  if (!hit) {
    if (UI.sheetOpen()) UI.closeSheet();
    if (UI.dockOpen()) UI.closeDock();
    if (shopOpen()) closeShop();
    if (farmOpen()) closeFarm();
    return;
  }

  const b = hit.building;
  const def = BUILDINGS[b.type];
  // habitats get the bottom bar, not a screen
  if (def.kind === 'habitat') {
    if (UI.sheetOpen()) UI.closeSheet();
    UI.openHabitatDock(b);
    return;
  }
  // A farm is three taps, one per state: an empty plot opens the seed menu, a growing one shows
  // its countdown, and a finished crop comes off the plot on the tap itself — no sheet between.
  if (def.kind === 'farm') {
    if (game.cropReady(b)) {
      const got = game.harvestCrop(b);
      if (got) {
        popup(hit.worldX, hit.worldY - 30, `+${got.food}`, '#e8ffb0');
        UI.toast(`+${got.food} food · ${got.xp} xp`, 'art/icon_food.webp');
        UI.syncHUD();
      }
      return;
    }
    if (!game.crop(b)) {
      openFarm(b);
      return;
    }
    UI.openBuildingSheet(b);
    return;
  }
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
    if (drag && drag.building.id === b.id) continue;
    const def = BUILDINGS[b.type];
    const r = buildingSpriteRect(b, def);
    const img = IMG[def.sprite];
    const p = cam.toScreen(r.baseX, r.baseY);
    const bw = buildingWidth(def);
    const w = bw * cam.z;
    const h = ((bw * img.height) / img.width) * cam.z;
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

  items.sort((a, b) => b.sort - a.sort);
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
  z: cam.z, minZ: cam.minZ, vw: view.vw, vh: view.vh, x: cam.x, y: cam.y, cam,
  buildings: game.s.buildings.map((b) => ({ t: b.type, u: b.u, v: b.v, stored: Math.round(b.stored) })),
  eggs: game.hatchery() ? game.hatchery().eggs.length : 0,
  dragging: !!drag,
  ghost,
  drag: drag ? { t: drag.building.type, target: drag.target, ok: drag.ok } : null,
  poked: lastPoke,
  popups: popups.length,
  coins: game.coins, gems: game.gems, food: game.food,
});
window.__game = game;
window.__ui = UI;
window.__cave = { open: openCave, close: closeCave, isOpen: caveOpen, debug: caveDebug };
window.__shop = { open: openShop, close: closeShop, isOpen: shopOpen };
window.__farm = { open: openFarm, close: closeFarm, isOpen: farmOpen };
window.__book = { open: openBook, close: closeBook, isOpen: bookOpen };
window.__world = {
  // scripts pass either a footprint or a plain tile count, which means a square plot
  blockCenter: (u, v, f) => blockCenter(u, v, typeof f === 'number' ? { w: f, h: f } : f),
  blockCorners,
  footprintOf,
  // the middle of a building's own plot, for scripts that need to point the camera at one
  // (works on real buildings and on __dbg().buildings records, which call the type `t`)
  centerOf: (b) => blockCenter(b.u, b.v, footprintOf(b.type || b.t)),
  // plots a given building type could go on right now, and the world -> screen projection
  freeSpots: (type) => freeSpots(game.s.buildings, footprintOf(type)),
  toScreen: (wx, wy) => cam.toScreen(wx, wy),
};
window.__place = { cancel: () => app.setPlaceType(null), type: () => app.placeType };
window.__hit = (x, y) => { const h = hitTest(x, y); return h ? 'b:' + h.building.type : null; };

boot();
