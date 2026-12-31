import { BUILDINGS, BUILD_W, CELL, CAMERA } from './config.js';
import { loadAll, IMG } from './assets.js';
import { Game } from './state.js';
import { Camera, blockCenter, worldToBlock, freeSpots, nearestFreeSpot } from './grid.js';
import { render, buildingSpriteRect, dragonSpot, DRAGON_W } from './render.js';
import * as UI from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const cam = new Camera();

let game = Game.load() || Game.fresh();
const view = { vw: 0, vh: 0, dpr: 1 };
const popups = [];
let camTween = null; // { x0, y0, x1, y1, t0, dur }
let ghost = null;
let lastT = performance.now();

const HOLD_MS = 300;      // how long to press before a building lifts
const MOVE_SLOP = 10;     // px of movement that cancels a pending hold
const EDGE_PAN = 74;      // px from the screen edge where dragging auto-scrolls
const EDGE_SPEED = 620;   // world units per second at full edge pressure

let hold = null;   // pending long-press
let drag = null;   // active building drag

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

  const h = game.hatchery();
  if (h) {
    const c = blockCenter(h.u, h.v, BUILDINGS.hatchery.cells);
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

  if (camTween) {
    const k = Math.min(1, (now - camTween.t0) / camTween.dur);
    const e = 1 - Math.pow(1 - k, 3);
    cam.x = camTween.x0 + (camTween.x1 - camTween.x0) * e;
    cam.y = camTween.y0 + (camTween.y1 - camTween.y0) * e;
    if (k >= 1) camTween = null;
  }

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
      if (app.placeType && e.pointerType === 'mouse') {
        ghost = spotAt(cam.toWorld(e.clientX, e.clientY));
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
  const c = blockCenter(b.u, b.v, def.cells);
  const w = cam.toWorld(p.x, p.y);
  drag = {
    building: b,
    offX: c.x - w.x,
    offY: c.y - w.y,
    point: { x: p.x, y: p.y },
    x: c.x,
    y: c.y,
    target: { u: b.u, v: b.v },
    ok: true,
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

  const def = BUILDINGS[drag.building.type];
  const snapped = worldToBlock({ x: drag.x, y: drag.y }, def.cells);
  if (game.canMoveAt(drag.building, snapped.u, snapped.v)) {
    drag.target = snapped;
    drag.ok = true;
  } else {
    // magnet to a nearby legal cell so the drop lands somewhere sensible
    const near = nearestFreeSpot(
      { x: drag.x, y: drag.y },
      game.s.buildings,
      def.cells,
      drag.building.id
    );
    const c = near && blockCenter(near.u, near.v, def.cells);
    const d = c ? Math.hypot(c.x - drag.x, c.y - drag.y) : Infinity;
    if (near && d < 45) {
      drag.target = near;
      drag.ok = true;
    } else {
      drag.target = snapped;
      drag.ok = false;
    }
  }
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
  } else if (ok) {
    // dropped back where it started — nothing to do
  }
  drag = null;
  UI.hideHint();
  game.save();
}

// ---------------- taps ----------------

function spotAt(world) {
  const n = BUILDINGS[app.placeType]?.cells || 4;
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
    if (UI.dockOpen()) UI.closeDock();
    return;
  }

  if (hit.kind === 'dragon') {
    UI.openSheet('dragons');
    return;
  }

  const b = hit.building;
  const def = BUILDINGS[b.type];
  // habitats get the bottom bar, not a screen
  if (def.kind === 'habitat') {
    if (UI.sheetOpen()) UI.closeSheet();
    UI.openHabitatDock(b);
    focusClearOfUI(b, dockHeight(), 0);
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
  const ins = sheetInsets();
  focusClearOfUI(b, ins.bottom, ins.right);
}

// Whatever just opened at the bottom or right of the screen would otherwise hide the
// building you tapped, so ease it into the middle of the part that is still visible.
function focusClearOfUI(b, bottomInset, rightInset) {
  const def = BUILDINGS[b.type];
  const c = blockCenter(b.u, b.v, def.cells);
  const targetX = Math.max(80, (window.innerWidth - rightInset) / 2);
  const targetY = Math.max(80, (window.innerHeight - bottomInset) / 2);
  const p = cam.toScreen(c.x, c.y);
  const dx = (p.x - targetX) / cam.z;
  const dy = (p.y - targetY) / cam.z;
  if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
  camTween = {
    x0: cam.x, y0: cam.y, x1: cam.x + dx, y1: cam.y + dy,
    t0: performance.now(), dur: 260,
  };
}

function dockHeight() {
  const d = document.getElementById('habDock');
  return d && !d.classList.contains('hidden') ? d.getBoundingClientRect().height : 0;
}

// a bottom sheet eats height in portrait, a side panel eats width in landscape
function sheetInsets() {
  const s = document.getElementById('sheet');
  if (!s) return { bottom: 0, right: 0 };
  const r = s.getBoundingClientRect();
  if (window.innerWidth > window.innerHeight) return { bottom: 0, right: r.width };
  return { bottom: r.height, right: 0 };
}

function hitTest(sx, sy) {
  const items = [];

  for (const b of game.s.buildings) {
    if (drag && drag.building.id === b.id) continue;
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
    const w = DRAGON_W * cam.z;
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
  coins: game.coins, gems: game.gems, food: game.food,
});
window.__world = { blockCenter };
window.__hit = (x, y) => { const h = hitTest(x, y); return h ? (h.kind === 'building' ? 'b:' + h.building.type : 'dragon') : null; };

boot();
