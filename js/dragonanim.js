// Whole-sprite dragon animation.
//
// Each species draws from one hero sprite (art/dragon_<species>.webp). Nothing is cut
// apart: the life comes entirely from transforms applied around the dragon's feet —
// breathing, a hop-and-waddle walk, a lean into the movement, squash on take-off and
// landing, and a happy jump when the player taps one.
//
// Sizes: every species is normalised by the square root of its painted area, so a
// chunky earth dragon and a slim water dragon read as the same animal on screen.

import { IMG } from './assets.js';

// on-screen height of an average dragon, in world units at zoom 1
export const DRAGON_H = 66;

// content bounds measured from each sprite's alpha (w, h in px of the source image)
const HERO = {
  plant: { img: 'dragon_plant', w: 470, h: 540, cx: 245, bottom: 550 },
  water: { img: 'dragon_water', w: 479, h: 539, cx: 249, bottom: 549 },
  fire: { img: 'dragon_fire', w: 500, h: 524, cx: 250, bottom: 524 },
  earth: { img: 'dragon_earth', w: 500, h: 508, cx: 250, bottom: 508 },
  electric: { img: 'dragon_electric', w: 500, h: 531, cx: 250, bottom: 531 },
  ice: { img: 'dragon_ice', w: 500, h: 533, cx: 250, bottom: 533 },
  metal: { img: 'dragon_metal', w: 500, h: 505, cx: 250, bottom: 505 },
  air: { img: 'dragon_air', w: 500, h: 526, cx: 250, bottom: 526 },
  campfire: { img: 'dragon_campfire', w: 500, h: 515, cx: 250, bottom: 515 },
  cactus: { img: 'dragon_cactus', w: 500, h: 578, cx: 250, bottom: 578 },
  toaster: { img: 'dragon_toaster', w: 500, h: 473, cx: 250, bottom: 473 },
  icecube: { img: 'dragon_icecube', w: 500, h: 439, cx: 250, bottom: 439 },
  snowman: { img: 'dragon_snowman', w: 500, h: 494, cx: 250, bottom: 494 },
  popcorn: { img: 'dragon_popcorn', w: 500, h: 527, cx: 250, bottom: 527 },
  lavalamp: { img: 'dragon_lavalamp', w: 491, h: 668, cx: 254, bottom: 677 },
  slushie: { img: 'dragon_slushie', w: 500, h: 547, cx: 250, bottom: 547 },
  ducky: { img: 'dragon_ducky', w: 500, h: 524, cx: 250, bottom: 524 },
  dandelion: { img: 'dragon_dandelion', w: 500, h: 486, cx: 250, bottom: 487 },
  terrarium: { img: 'dragon_terrarium', w: 500, h: 577, cx: 250, bottom: 577 },
};

const DEG = Math.PI / 180;
const HOP_H = 0.115; // hop height, as a fraction of the dragon's height
const POP_MS = 640; // how long a tap bounce lasts

// pixels per world unit: dragons are drawn in world units so the camera zoom just scales them
export function dragonUnit(camZ) {
  return camZ;
}

// ---- tap bounce -----------------------------------------------------------

const pops = new Map(); // dragon id -> when the player tapped it

export function pokeDragon(id, t) {
  pops.set(id, t);
}

function popProgress(id, t) {
  if (id === undefined || !pops.has(id)) return null;
  const p = (t - pops.get(id)) / POP_MS;
  if (p < 0 || p >= 1) {
    pops.delete(id);
    return null;
  }
  return p;
}

// what the dragon is doing in the air right now: hop height 0..1 and tap-bounce 0..1
export function dragonMotion(id, hop, t) {
  const hopLift = 4 * hop * (1 - hop);
  const pop = popProgress(id, t);
  const popLift = pop === null ? 0 : Math.sin(Math.PI * pop);
  return { hopLift, pop, popLift };
}

// ---- draw registry, so a tap can find the dragon under the finger -------------

let hits = [];

export function resetDragonHits() {
  hits = [];
}

export function dragonAtPoint(sx, sy) {
  // last drawn first: the sprite on top wins
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (sx >= h.x0 && sx <= h.x1 && sy >= h.y0 && sy <= h.y1) return h.id;
  }
  return null;
}

// ---- drawing --------------------------------------------------------------

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, k) => a + (b - a) * k;

/**
 * Draw one dragon, anchored at its feet.
 *
 * @param ctx     canvas context
 * @param species 'plant' | 'water' | 'fire' | 'earth'
 * @param sx, sy  screen position of the dragon's feet
 * @param unit    pixels per world unit (cam.z, times any per-spot scale)
 * @param t       milliseconds, for idle motion
 * @param pose    { id, facing, walk, hop, step, turn }
 */
export function drawDragon(ctx, species, sx, sy, unit, t, pose) {
  const s = HERO[species];
  const img = s && IMG[s.img];
  if (!img) return;

  const p = pose || {};
  const walk = clamp01(p.walk || 0);
  const hop = clamp01(p.hop || 0);
  const turn = clamp01(p.turn || 0);
  const facing = (p.facing || 1) < 0 ? -1 : 1;

  // one scale for both axes keeps the aspect ratio, normalised by painted area
  const k = (DRAGON_H * unit) / Math.sqrt(s.w * s.h);
  const drawW = img.width * k;
  const drawH = img.height * k;
  const dx = -s.cx * k;
  const dy = -s.bottom * k;

  // --- idle: breathe and sway ---
  const breathe = 0.5 - 0.5 * Math.cos(t * 0.0016); // 0..1, ~3.9 s
  let scaleY = 1 + 0.04 * breathe;
  let scaleX = 1 - 0.02 * breathe;
  let tilt = Math.sin(t * 0.0009) * 2; // ±2°

  // --- walk: hop, squash, lean ---
  if (walk > 0) {
    const contact = Math.max(0, 1 - Math.min(hop, 1 - hop) / 0.18);
    const stretch = 0.09 * Math.sin(Math.PI * hop) - 0.13 * contact;
    scaleY = lerp(scaleY, 1 + stretch, walk);
    scaleX = lerp(scaleX, 1 - 0.6 * stretch, walk);
    // lean into the direction of travel; after the flip a positive angle is "forward"
    tilt = lerp(tilt, 6 + Math.sin(Math.PI * 2 * hop) * 1.5, walk);
  }

  // --- turn on the spot: a quick squash so the flip does not read as a snap ---
  if (turn > 0) scaleX *= 1 - 0.45 * turn;

  // --- tap: a happy jump with anticipation and a soft landing ---
  const m = dragonMotion(p.id, hop, t);
  let air = m.hopLift * HOP_H * walk;
  if (m.pop !== null) {
    const j = m.popLift;
    const anticip = m.pop < 0.18 ? Math.sin(Math.PI * (m.pop / 0.18)) : 0;
    air += j * 0.17;
    scaleY *= 1 + 0.10 * j - 0.10 * anticip;
    scaleX *= 1 - 0.06 * j + 0.10 * anticip;
    tilt += Math.sin(Math.PI * 2 * m.pop) * 3;
  }

  ctx.save();
  ctx.translate(sx, sy - air * DRAGON_H * unit);
  // flip on the vertical axis for a leftward walk, then lean and squash around the feet
  ctx.scale(facing, 1);
  ctx.rotate(tilt * DEG);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();

  // remember where it landed on screen for tap detection
  // remember where it landed on screen for tap detection (content box, feet-anchored)
  const halfW = (s.w * k * Math.abs(scaleX)) / 2;
  const top = sy - air * DRAGON_H * unit - s.h * k * scaleY;
  hits.push({
    id: p.id,
    x0: sx - halfW,
    y0: top,
    x1: sx + halfW,
    y1: sy + 2,
  });
}

/**
 * Soft shadow under the dragon's feet. It stays on the floor while the dragon hops
 * and shrinks a little as the dragon leaves the ground.
 */
export function drawDragonShadow(ctx, sx, sy, unit, pose, t) {
  const p = pose || {};
  const hop = clamp01(p.hop || 0);
  const m = dragonMotion(p.id, hop, t);
  const lift = clamp01(m.hopLift * (p.walk || 0) + m.popLift);

  const rx = 0.30 * DRAGON_H * unit * (1 - 0.32 * lift);
  const ry = rx * 0.34;
  ctx.save();
  ctx.globalAlpha = 0.22 * (1 - 0.45 * lift);
  ctx.fillStyle = '#22140a';
  ctx.beginPath();
  ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
