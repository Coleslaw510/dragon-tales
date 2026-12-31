import { ISLAND, CELL, BUILD_W, BUILDINGS, SPECIES } from './config.js';
import { blockCenter, cellCenter } from './grid.js';
import { IMG } from './assets.js';

const SKY_TOP = '#4ea4d3';
const SKY_MID = '#8ecbe8';
const SKY_BOTTOM = '#d3ecf5';
const DRAGON_W = 74;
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

  // soft parallax clouds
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

function diamondPath(ctx, cam, bx, by, n) {
  const top = cam.toScreen(bx, by - (n * CELL.h) / 2);
  const right = cam.toScreen(bx + (n * CELL.w) / 2, by);
  const bottom = cam.toScreen(bx, by + (n * CELL.h) / 2);
  const left = cam.toScreen(bx - (n * CELL.w) / 2, by);
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(right.x, right.y);
  ctx.lineTo(bottom.x, bottom.y);
  ctx.lineTo(left.x, left.y);
  ctx.closePath();
  return { top, right, bottom, left };
}

function drawGrid(ctx, cam, game, placeType) {
  const def = BUILDINGS[placeType];
  const n = def.cells;
  // tint the buildable diamond
  const D = ISLAND.diamond;
  const c = cam.toScreen(D.cx, D.cy);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...Object.values(cam.toScreen(D.cx, D.cy - D.halfH)));
  ctx.lineTo(...Object.values(cam.toScreen(D.cx + D.halfW, D.cy)));
  ctx.lineTo(...Object.values(cam.toScreen(D.cx, D.cy + D.halfH)));
  ctx.lineTo(...Object.values(cam.toScreen(D.cx - D.halfW, D.cy)));
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  for (let u = -12; u <= 12; u++) {
    for (let v = -12; v <= 12; v++) {
      if (!game.canPlace(placeType, u, v)) continue;
      const cc = blockCenter(u, v, n);
      const path = diamondPath(ctx, cam, cc.x, cc.y, n);
      ctx.beginPath();
      ctx.moveTo(path.top.x, path.top.y);
      ctx.lineTo(path.right.x, path.right.y);
      ctx.lineTo(path.bottom.x, path.bottom.y);
      ctx.lineTo(path.left.x, path.left.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(150,235,120,0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(210,255,190,0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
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

export function render(ctx, game, cam, view, t, extras) {
  const { placeType, ghost, popups } = extras || {};
  const { vw, vh } = view;
  const dpr = view.dpr || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  drawSky(ctx, cam, vw, vh, t);
  drawIsland(ctx, cam);

  if (placeType) drawGrid(ctx, cam, game, placeType);

  // ---- collect drawables, sort by base y (painter's algorithm) ----
  const items = [];

  for (const b of game.s.buildings) {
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
        if (game.isReady(b) && !placeType) {
          const icon = def.produce.res === 'coins' ? IMG.icon_coin : IMG.icon_food;
          const bob = Math.sin(t * 0.0035 + b.id) * 4;
          drawBubble(ctx, cam, r.baseX, r.y - 6 + bob / cam.z, icon, 0.95);
        }
        const readyEgg = def.kind === 'hatchery' && b.eggs.some((e) => game.eggReady(e));
        if (readyEgg && !placeType) {
          const bob = Math.sin(t * 0.004 + 2) * 4;
          drawBubble(ctx, cam, r.baseX, r.y - 6 + bob / cam.z, IMG[SPECIES[b.eggs.find((e) => game.eggReady(e)).species].egg], 0.95);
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
        // contact shadow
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
  if (placeType && ghost) {
    const def = BUILDINGS[placeType];
    const c = blockCenter(ghost.u, ghost.v, def.cells);
    const ok = game.canPlace(placeType, ghost.u, ghost.v);
    ctx.save();
    ctx.globalAlpha = 0.62;
    drawSprite(ctx, IMG[def.sprite], c.x, c.y, BUILD_W, def.anchorY, cam);
    ctx.restore();
    const path = diamondPath(ctx, cam, c.x, c.y, def.cells);
    ctx.beginPath();
    ctx.moveTo(path.top.x, path.top.y);
    ctx.lineTo(path.right.x, path.right.y);
    ctx.lineTo(path.bottom.x, path.bottom.y);
    ctx.lineTo(path.left.x, path.left.y);
    ctx.closePath();
    ctx.fillStyle = ok ? 'rgba(120,230,90,0.28)' : 'rgba(230,70,60,0.3)';
    ctx.fill();
    ctx.strokeStyle = ok ? 'rgba(190,255,170,0.95)' : 'rgba(255,160,150,0.95)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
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
