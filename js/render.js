import { ISLAND, CELL, BUILD_W, BUILDINGS, SPECIES } from './config.js';
import { DIAMOND, blockCenter, freeSpots, allCells, cellCenter } from './grid.js';
import { IMG } from './assets.js';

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

export function buildingSpriteRect(b, def) {
  const img = IMG[def.sprite];
  const c = blockCenter(b.u, b.v, def.cells);
  const size = spriteSize(img, BUILD_W);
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
  const size = spriteSize(img, BUILD_W);
  return { x: baseX - size.w / 2, y: baseY - def.anchorY * size.h, w: size.w, h: size.h };
}

export function nestWorldPos(b, def, nest) {
  const r = buildingSpriteRect(b, def);
  return {
    x: r.x + nest.x * r.w,
    y: r.y + nest.y * r.h,
  };
}

export function dragonSpot(game, d, t) {
  const b = game.building(d.homeId) || game.hatchery() || game.s.buildings[0];
  if (!b) return null;
  const def = BUILDINGS[b.type];
  const r = buildingSpriteRect(b, def);
  const standY = def.standY ?? 0.62;
  // stable per-dragon offset so they never stack on top of each other
  const h = (d.id * 2654435761) >>> 0;
  const slot = ((h >> 3) % 2) === 0 ? -1 : 1;
  const drift = Math.sin(t * 0.00035 + (h % 97)) * 0.05;
  return {
    x: r.x + r.w * (0.5 + (slot * 0.17 + drift)),
    y: r.y + r.h * (standY + (slot > 0 ? 0.035 : 0) + Math.cos(t * 0.0005 + h) * 0.006),
  };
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

function diamondPath(ctx, cam, bx, by, nw, nh) {
  const top = cam.toScreen(bx, by - (nh * CELL.h) / 2);
  const right = cam.toScreen(bx + (nw * CELL.w) / 2, by);
  const bottom = cam.toScreen(bx, by + (nh * CELL.h) / 2);
  const left = cam.toScreen(bx - (nw * CELL.w) / 2, by);
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(right.x, right.y);
  ctx.lineTo(bottom.x, bottom.y);
  ctx.lineTo(left.x, left.y);
  ctx.closePath();
  return { top, right, bottom, left };
}

function strokeDiamond(ctx, cam, bx, by, nw, nh, fill, stroke, width = 1.5) {
  const p = diamondPath(ctx, cam, bx, by, nw, nh);
  ctx.beginPath();
  ctx.moveTo(p.top.x, p.top.y);
  ctx.lineTo(p.right.x, p.right.y);
  ctx.lineTo(p.bottom.x, p.bottom.y);
  ctx.lineTo(p.left.x, p.left.y);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

// mode: { kind:'place', type } | { kind:'move', building }
function drawBuildMode(ctx, cam, game, mode) {
  const type = mode.kind === 'place' ? mode.type : mode.building.type;
  const def = BUILDINGS[type];
  const n = def.cells;

  // tint the buildable diamond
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
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // the ground grid itself: one diamond per painted tile, batched into a single stroke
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
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // where a building of this size can actually go
  const ignoreId = mode.kind === 'move' ? mode.building.id : null;
  for (const s of freeSpots(game.s.buildings, n, ignoreId)) {
    const c = blockCenter(s.u, s.v, n);
    strokeDiamond(ctx, cam, c.x, c.y, n, n / 2, 'rgba(150,235,120,0.16)', 'rgba(210,255,190,0.55)', 2);
  }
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

  if (mode) drawBuildMode(ctx, cam, game, mode);

  const draggingId = drag ? drag.building.id : null;
  const items = [];

  for (const b of game.s.buildings) {
    if (b.id === draggingId) continue;
    const def = BUILDINGS[b.type];
    const r = buildingSpriteRect(b, def);
    items.push({
      y: r.baseY,
      draw: () => {
        drawSprite(ctx, IMG[def.sprite], r.baseX, r.baseY, BUILD_W, def.anchorY, cam);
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
      },
    });
  }

  for (const d of game.s.dragons) {
    const spot = dragonSpot(game, d, t);
    if (!spot) continue;
    const phase = (d.id * 1.7) % 6.28;
    const bob = Math.sin(t * 0.0022 + phase) * 3.2;
    const hop = Math.max(0, Math.sin(t * 0.0011 + phase * 2)) ** 8 * 9;
    items.push({
      y: spot.y,
      draw: () => {
        const p = cam.toScreen(spot.x, spot.y);
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = '#20340f';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, DRAGON_W * cam.z * 0.26, DRAGON_W * cam.z * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        drawSprite(ctx, IMG[SPECIES[d.species].sprite], spot.x, spot.y - (bob + hop) / cam.z, DRAGON_W, 1, cam);
      },
    });
  }

  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // ---- placement ghost ----
  if (mode && mode.kind === 'place' && ghost) {
    const def = BUILDINGS[mode.type];
    const c = blockCenter(ghost.u, ghost.v, def.cells);
    const ok = game.canPlace(mode.type, ghost.u, ghost.v);
    ctx.save();
    ctx.globalAlpha = 0.62;
    drawSprite(ctx, IMG[def.sprite], c.x, c.y, BUILD_W, def.anchorY, cam);
    ctx.restore();
    strokeDiamond(
      ctx, cam, c.x, c.y, def.cells, def.cells / 2,
      ok ? 'rgba(120,230,90,0.28)' : 'rgba(230,70,60,0.3)',
      ok ? 'rgba(190,255,170,0.95)' : 'rgba(255,160,150,0.95)', 2.5
    );
  }

  // ---- building being dragged: drawn last so it floats above everything ----
  if (drag) {
    const def = BUILDINGS[drag.building.type];
    const target = blockCenter(drag.target.u, drag.target.v, def.cells);
    // drop target footprint
    strokeDiamond(
      ctx, cam, target.x, target.y, def.cells, def.cells / 2,
      drag.ok ? 'rgba(120,230,90,0.26)' : 'rgba(230,70,60,0.26)',
      drag.ok ? 'rgba(200,255,180,0.95)' : 'rgba(255,150,140,0.95)', 2.5
    );
    // shadow on the ground where it would land
    drawGroundShadow(ctx, cam, target.x, target.y, BUILD_W * 0.7);
    // the building itself, lifted, following the finger
    const lift = 30 / cam.z; // keeps the footprint it will land on visible under the sprite
    ctx.save();
    ctx.shadowColor = 'rgba(30,18,6,0.35)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 10;
    drawSprite(ctx, IMG[def.sprite], drag.x, drag.y - lift, BUILD_W, def.anchorY, cam);
    ctx.restore();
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
