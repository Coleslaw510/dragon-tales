import { ISLAND, CELL, BUILD_W, BUILDINGS, SPECIES } from './config.js';
import { DIAMOND, blockCenter, blockCorners, allCells, cellCenter } from './grid.js';
import { IMG } from './assets.js';
import { drawDragon, drawDragonShadow, dragonUnit, resetDragonHits } from './dragonanim.js';

const SKY_TOP = '#4ea4d3';
const SKY_MID = '#8ecbe8';
const SKY_BOTTOM = '#d3ecf5';
export const DRAGON_W = 74;
const EGG_W = 30;

const CLOUDS = Array.from({ length: 8 }, (_, i) => ({
  x: (i * 317) % 1600,
  y: 40 + ((i * 211) % 520),
  s: 0.55 + ((i * 53) % 70) / 70,
  drift: 0.18 + (i % 3) * 0.06,
}));

export function spriteSize(img, worldW) {
  return { w: worldW, h: (worldW * img.height) / img.width };
}

// habitats are painted with slightly different base-ring widths, so each building can carry
// an art scale that makes them all read as the same plot on the grid
export function buildingWidth(def) {
  return BUILD_W * (def.artScale || 1);
}

export function buildingSpriteRect(b, def) {
  const img = IMG[def.sprite];
  const c = blockCenter(b.u, b.v, def.footprint);
  const size = spriteSize(img, buildingWidth(def));
  return {
    x: c.x - size.w / 2,
    y: c.y - def.anchorY * size.h,
    w: size.w,
    h: size.h,
    baseX: c.x,
    baseY: c.y,
  };
}

// rect for a building rendered at an arbitrary world base position (drag ghost)
export function spriteRectAt(type, baseX, baseY) {
  const def = BUILDINGS[type];
  const img = IMG[def.sprite];
  const size = spriteSize(img, buildingWidth(def));
  return { x: baseX - size.w / 2, y: baseY - def.anchorY * size.h, w: size.w, h: size.h };
}

// The island reads best with every building facing down-right. Most of the art was painted
// facing down-left, so those sprites are mirrored on their own vertical axis at draw time —
// the same front-facing art, no hidden side ever exposed. Art that already faces down-right
// (the Breeding Mountain) sets flip: false and is drawn as painted. Nest anchors follow.
export function nestWorldPos(b, def, nest) {
  const r = buildingSpriteRect(b, def);
  const nx = def.flip === false ? nest.x : 1 - nest.x;
  return {
    x: r.x + nx * r.w,
    y: r.y + nest.y * r.h,
  };
}

// draw a building sprite, mirrored, anchored at its base
export function drawBuildingSprite(ctx, def, wx, wy, cam) {
  const img = IMG[def.sprite];
  if (!img) return;
  const w = buildingWidth(def) * cam.z;
  const h = (w * img.height) / img.width;
  const p = cam.toScreen(wx, wy);
  const flip = def.flip !== false;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -w / 2, -def.anchorY * h, w, h);
  ctx.restore();
}

// `mate` is the dragon's index within its habitat (0 for the first one) and `mates` the
// number of dragons living there. Those decide the lane and the standing depth, so a
// lone dragon stays centred and a pair splits into a near and a far one.
export function dragonSpot(game, d, t, mate = 0, mates = 1) {
  const b = game.building(d.homeId) || game.hatchery() || game.s.buildings[0];
  if (!b) return null;
  const def = BUILDINGS[b.type];
  const r = buildingSpriteRect(b, def);
  const standY = def.standY ?? 0.62;
  const h = (d.id * 2654435761) >>> 0;
  const paired = mates > 1;
  const slot = !paired ? 0 : mate % 2 === 0 ? -1 : 1;
  const back = slot < 0; // the first dragon of a pair takes the back row

  // pace back and forth across the plot: walk one way, pause, walk back, pause
  const WALK = 3.1; // seconds to cross
  const PAUSE = 1.0;
  const CYCLE = (WALK + PAUSE) * 2;
  // mates walk out of phase so a shared habitat never looks choreographed
  const seed = (mate * 0.37 + ((h % 1000) / 1000) * 0.22) * CYCLE;
  const u = ((t / 1000 + seed) % CYCLE + CYCLE) % CYCLE;
  // each dragon keeps its own lane, and the lane is wider than the pacing span,
  // so two dragons in one habitat never walk through each other
  const span = r.w * (paired ? 0.05 : 0.09);

  let off;
  let facing;
  let walk;
  let hop;
  let turn = 0;
  if (u < WALK) {
    const p = u / WALK;
    off = -span + 2 * span * smooth(p);
    facing = 1; walk = 1;
    // four little hops per crossing, feet down at each end
    hop = (p * 4) % 1;
  } else if (u < WALK + PAUSE) {
    // stand at the far end, then turn on the spot: the flip happens mid-pause under a
    // quick squash, so it reads as a turn instead of a snap
    const p = (u - WALK) / PAUSE;
    off = span; walk = 0; hop = 0;
    facing = p < 0.5 ? 1 : -1;
    turn = Math.max(0, 1 - Math.abs(p - 0.5) / 0.14);
  } else if (u < WALK * 2 + PAUSE) {
    const p = (u - WALK - PAUSE) / WALK;
    off = span - 2 * span * smooth(p);
    facing = -1; walk = 1;
    hop = (p * 4) % 1;
  } else {
    const p = (u - WALK * 2 - PAUSE) / PAUSE;
    off = -span; walk = 0; hop = 0;
    facing = p < 0.5 ? -1 : 1;
    turn = Math.max(0, 1 - Math.abs(p - 0.5) / 0.14);
  }

  return {
    x: r.x + r.w * (0.5 + slot * 0.15) + off,
    // a pair shares the plot as a back row and a front row: the back one stands higher
    // up the plot and slightly smaller, so the two never read as one blob
    y: r.y + r.h * (standY + (paired ? (back ? 0.0 : 0.06) : 0)),
    scale: paired ? (back ? 0.78 : 0.84) : 1,
    facing,
    walk,
    hop,
    turn,
  };
}

// ease the ends of each crossing so the turn does not snap
function smooth(p) {
  const x = Math.max(0, Math.min(1, p));
  return x * x * (3 - 2 * x);
}

function drawSprite(ctx, img, wx, wy, worldW, anchorY, cam) {
  const w = worldW * cam.z;
  const h = (w * img.height) / img.width;
  const p = cam.toScreen(wx, wy);
  ctx.drawImage(img, p.x - w / 2, p.y - anchorY * h, w, h);
  return { x: p.x - w / 2, y: p.y - anchorY * h, w, h };
}

function drawSky(ctx, cam, vw, vh, t) {
  const g = ctx.createLinearGradient(0, 0, 0, vh);
  g.addColorStop(0, SKY_TOP);
  g.addColorStop(0.55, SKY_MID);
  g.addColorStop(1, SKY_BOTTOM);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, vw, vh);

  const span = vw + 600;
  for (const c of CLOUDS) {
    const px = (((c.x - cam.x * cam.z * c.drift - t * 0.004) % span) + span) % span - 300;
    const py = c.y - cam.y * cam.z * 0.08;
    const r = 120 * c.s;
    const grd = ctx.createRadialGradient(px, py, 0, px, py, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0.28)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const grd2 = ctx.createRadialGradient(px + r * 0.6, py + r * 0.1, 0, px + r * 0.6, py + r * 0.1, r * 0.6);
    grd2.addColorStop(0, 'rgba(255,255,255,0.4)');
    grd2.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grd2;
    ctx.beginPath();
    ctx.ellipse(px + r * 0.6, py + r * 0.1, r * 0.6, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawIsland(ctx, cam) {
  const p = cam.toScreen(0, 0);
  const s = ISLAND.size * cam.z;
  ctx.drawImage(IMG.island, p.x - s / 2, p.y - s / 2, s, s);
}

// the exact outline of a footprint, from its four tile corners
function footprintPath(ctx, cam, u, v, f) {
  const pts = blockCorners(u, v, f.w, f.h).map((c) => cam.toScreen(c.x, c.y));
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  return pts;
}

// one footprint highlight: green when the drop is legal, red when it is not
function fillFootprint(ctx, cam, u, v, f, ok) {
  footprintPath(ctx, cam, u, v, f);
  ctx.fillStyle = ok ? 'rgba(120,230,90,0.26)' : 'rgba(230,70,60,0.28)';
  ctx.fill();
}

// the same outline, drawn again over the sprite: the painted plaza under a habitat hides the
// tint, so the block edge is what actually tells the player where the drop lands
function strokeFootprint(ctx, cam, u, v, f, ok) {
  footprintPath(ctx, cam, u, v, f);
  ctx.strokeStyle = ok ? 'rgba(205,255,180,0.95)' : 'rgba(255,160,150,0.95)';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

// mode: { kind:'place', type } | { kind:'move', building }
function drawBuildMode(ctx, cam) {
  // the edge of the buildable ground, so the player can see where the grass stops
  const top = cam.toScreen(DIAMOND.cx, DIAMOND.cy - DIAMOND.halfH);
  const right = cam.toScreen(DIAMOND.cx + DIAMOND.halfW, DIAMOND.cy);
  const bottom = cam.toScreen(DIAMOND.cx, DIAMOND.cy + DIAMOND.halfH);
  const left = cam.toScreen(DIAMOND.cx - DIAMOND.halfW, DIAMOND.cy);
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(right.x, right.y);
  ctx.lineTo(bottom.x, bottom.y);
  ctx.lineTo(left.x, left.y);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // the tile grid: one diamond per tile inside the diamond, batched into a single stroke
  const tl = cam.toWorld(0, 0);
  const br = cam.toWorld(cam.vw, cam.vh);
  const mx = CELL.w;
  const my = CELL.h;
  ctx.beginPath();
  for (const t of allCells()) {
    const c = cellCenter(t.u, t.v);
    if (c.x < tl.x - mx || c.x > br.x + mx || c.y < tl.y - my || c.y > br.y + my) continue;
    const top = cam.toScreen(c.x, c.y - CELL.h / 2);
    const right = cam.toScreen(c.x + CELL.w / 2, c.y);
    const bottom = cam.toScreen(c.x, c.y + CELL.h / 2);
    const left = cam.toScreen(c.x - CELL.w / 2, c.y);
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(left.x, left.y);
    ctx.closePath();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBubble(ctx, cam, x, y, img, scale = 1) {
  const p = cam.toScreen(x, y);
  const r = 17 * scale * Math.min(1.4, cam.z * 1.5);
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.shadowColor = 'rgba(40,25,10,0.35)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.fill();
  ctx.restore();
  const is = r * 1.45;
  ctx.drawImage(img, p.x - is / 2, p.y - is / 2, is, is);
}

// A small dark pill with a countdown in it, and an optional thin progress bar along the
// bottom. Used by the mountain while it breeds and by a farm while it grows — both read their
// remaining time straight off the save, so this is always the truth, not a local stopwatch.
function drawTimerChip(ctx, cam, x, y, text, progress = null, icon = null) {
  const p = cam.toScreen(x, y);
  const k = Math.min(1.4, Math.max(0.8, cam.z * 1.5));
  const fs = Math.round(12 * k);
  ctx.save();
  ctx.font = `800 ${fs}px ui-rounded, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const iconW = icon ? fs * 1.25 : 0;
  const w = ctx.measureText(text).width + fs * 1.5 + (icon ? iconW + fs * 0.25 : 0);
  const h = fs * 1.7;
  roundRect(ctx, p.x - w / 2, p.y - h / 2, w, h, h / 2);
  ctx.fillStyle = 'rgba(38,24,12,0.82)';
  ctx.shadowColor = 'rgba(30,18,8,0.35)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  if (progress != null) {
    const pad = fs * 0.45;
    const bw = (w - pad * 2) * Math.max(0, Math.min(1, progress));
    ctx.save();
    roundRect(ctx, p.x - w / 2, p.y - h / 2, w, h, h / 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,196,96,0.30)';
    ctx.fillRect(p.x - w / 2, p.y + h / 2 - fs * 0.30, bw, fs * 0.30);
    ctx.restore();
  }
  ctx.fillStyle = '#ffe6ae';
  const shift = icon ? iconW / 2 + fs * 0.12 : 0;
  if (icon) ctx.drawImage(icon, p.x - w / 2 + fs * 0.35, p.y - iconW / 2, iconW, iconW);
  ctx.fillText(text, p.x + shift, p.y + 0.5);
  ctx.restore();
}

function fmtLeft(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// The mountain's own wait: a countdown while it works, the finished egg once it is done.
function drawBreedBubble(ctx, cam, x, y, game, t) {
  const br = game.breeding();
  if (!br) return;
  const left = br.finishAt - Date.now();
  if (left <= 0) {
    const bob = Math.sin(t * 0.004 + 1) * 4;
    drawBubble(ctx, cam, x, y + bob / cam.z, IMG[SPECIES[br.species].egg], 0.95);
    return;
  }
  const total = Math.max(1, br.finishAt - br.startedAt);
  drawTimerChip(ctx, cam, x, y, fmtLeft(left), 1 - left / total);
}

// A farm in its three states: nothing while the plot is empty, the crop's own icon beside a
// countdown while it grows, and that icon glowing and bobbing once there is something to
// harvest. The crop icon is what tells you which seed is in the ground from across the island.
function drawCropBubble(ctx, cam, x, y, game, b, t) {
  const crop = game.crop(b);
  if (!crop) return;
  const icon = IMG['crop_' + crop.id] || IMG.icon_food;
  if (game.cropReady(b)) {
    const bob = Math.sin(t * 0.004 + b.id) * 4;
    drawReadyCrop(ctx, cam, x, y + bob / cam.z, icon);
    return;
  }
  drawTimerChip(ctx, cam, x, y, fmtLeft(game.cropLeft(b)), game.cropProgress(b), icon);
}

// A finished crop, lit from behind: no white disc, because the crop itself is the thing the
// player is looking for.
function drawReadyCrop(ctx, cam, x, y, img) {
  const p = cam.toScreen(x, y);
  const k = Math.min(1.4, Math.max(0.8, cam.z * 1.5));
  const r = 16 * k;
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.15, p.x, p.y, r * 2.0);
  glow.addColorStop(0, 'rgba(255, 241, 186, 0.9)');
  glow.addColorStop(0.55, 'rgba(255, 224, 138, 0.34)');
  glow.addColorStop(1, 'rgba(255, 224, 138, 0)');
  ctx.save();
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2.0, 0, Math.PI * 2);
  ctx.fill();
  const s = r * 1.85;
  ctx.drawImage(img, p.x - s / 2, p.y - s / 2, s, s);
  ctx.restore();
}

function drawGroundShadow(ctx, cam, x, y, worldW) {
  const p = cam.toScreen(x, y);
  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = '#1d2f10';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, worldW * cam.z * 0.4, worldW * cam.z * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function render(ctx, game, cam, view, t, extras) {
  const { mode, ghost, drag, popups } = extras || {};
  const { vw, vh } = view;
  const dpr = view.dpr || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  drawSky(ctx, cam, vw, vh, t);
  drawIsland(ctx, cam);

  if (mode) drawBuildMode(ctx, cam);

  const draggingId = drag ? drag.building.id : null;
  const items = [];

  for (const b of game.s.buildings) {
    if (b.id === draggingId) continue;
    const def = BUILDINGS[b.type];
    const r = buildingSpriteRect(b, def);
    items.push({
      y: r.baseY,
      draw: () => {
        drawBuildingSprite(ctx, def, r.baseX, r.baseY, cam);
        if (def.kind === 'hatchery') {
          for (const egg of b.eggs) {
            const nest = def.nests[egg.slot] || def.nests[0];
            const np = nestWorldPos(b, def, nest);
            const ready = game.eggReady(egg);
            const wob = ready ? Math.sin(t * 0.006 + egg.slot) * 2 : 0;
            drawSprite(ctx, IMG[SPECIES[egg.species].egg], np.x + wob, np.y, EGG_W, 1, cam);
          }
        }
        if (game.isReady(b) && !mode) {
          const icon = def.produce.res === 'coins' ? IMG.icon_coin : IMG.icon_food;
          const bob = Math.sin(t * 0.0035 + b.id) * 4;
          drawBubble(ctx, cam, r.baseX, r.y - 6 + bob / cam.z, icon, 0.95);
        }
        const readyEgg = def.kind === 'hatchery' && b.eggs.find((e) => game.eggReady(e));
        if (readyEgg && !mode) {
          const bob = Math.sin(t * 0.004 + 2) * 4;
          drawBubble(ctx, cam, r.baseX, r.y - 6 + bob / cam.z, IMG[SPECIES[readyEgg.species].egg], 0.95);
        }
        // the mountain shows its own wait: a countdown while it works, the egg when it is done.
        // The art carries a lot of empty sky above the peak, so this hangs off the rock itself
        // rather than the top of the sprite box.
        if (def.kind === 'breeding' && !mode) {
          drawBreedBubble(ctx, cam, r.baseX, r.y + r.h * 0.16, game, t);
        }
        if (def.kind === 'farm' && !mode) {
          drawCropBubble(ctx, cam, r.baseX, r.y + r.h * 0.06, game, b, t);
        }
      },
    });
  }

  resetDragonHits();
  const mates = new Map();
  for (const d of game.s.dragons) mates.set(d.homeId, (mates.get(d.homeId) || 0) + 1);
  const seen = new Map();
  for (const d of game.s.dragons) {
    const mate = seen.get(d.homeId) || 0;
    seen.set(d.homeId, mate + 1);
    const spot = dragonSpot(game, d, t, mate, mates.get(d.homeId) || 1);
    if (!spot) continue;
    const unit = dragonUnit(cam.z) * (spot.scale || 1);
    const pose = { ...spot, id: d.id };
    items.push({
      y: spot.y,
      draw: () => {
        const p = cam.toScreen(spot.x, spot.y);
        drawDragonShadow(ctx, p.x, p.y, unit, pose, t);
        drawDragon(ctx, d.species, p.x, p.y, unit, t, pose);
      },
    });
  }

  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // ---- placement ghost ----
  if (mode && mode.kind === 'place' && ghost) {
    const def = BUILDINGS[mode.type];
    const c = blockCenter(ghost.u, ghost.v, def.footprint);
    const ok = game.canPlace(mode.type, ghost.u, ghost.v);
    fillFootprint(ctx, cam, ghost.u, ghost.v, def.footprint, ok);
    ctx.save();
    ctx.globalAlpha = 0.66;
    drawBuildingSprite(ctx, def, c.x, c.y, cam);
    ctx.restore();
    strokeFootprint(ctx, cam, ghost.u, ghost.v, def.footprint, ok);
  }

  // ---- building being dragged: drawn last so it floats above everything ----
  if (drag) {
    const def = BUILDINGS[drag.building.type];
    const target = blockCenter(drag.target.u, drag.target.v, def.footprint);
    // the exact tiles it will land on, green or red
    fillFootprint(ctx, cam, drag.target.u, drag.target.v, def.footprint, drag.ok);
    // shadow on the ground where it would land
    drawGroundShadow(ctx, cam, target.x, target.y, buildingWidth(def) * 0.7);
    // the building itself, barely lifted, so it reads as locked to the tile under the finger
    const lift = 8 / cam.z;
    ctx.save();
    ctx.shadowColor = 'rgba(30,18,6,0.35)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 10;
    drawBuildingSprite(ctx, def, drag.x, drag.y - lift, cam);
    ctx.restore();
    // the block edge stays legible over the sprite, wherever the finger has it
    strokeFootprint(ctx, cam, drag.target.u, drag.target.v, def.footprint, drag.ok);
  }

  // ---- floating popups ----
  if (popups) {
    for (const p of popups) {
      const life = 1 - p.age / p.ttl;
      const sp = cam.toScreen(p.x, p.y - p.age * 0.035);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, life * 1.6));
      ctx.font = `800 ${Math.round(15 * Math.min(1.5, cam.z * 1.6))}px ui-rounded, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(50,32,14,0.85)';
      ctx.strokeText(p.text, sp.x, sp.y);
      ctx.fillStyle = p.color || '#fff6e0';
      ctx.fillText(p.text, sp.x, sp.y);
      ctx.restore();
    }
  }
}
