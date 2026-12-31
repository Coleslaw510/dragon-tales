// A tiny 2D rig for the dragons, built from the detached part sheets.
//
// Rig space is measured in units of the body part's height, with the origin at the body's
// bottom centre. Every part is placed by its pivot (normalised part coordinates), so a
// rotation always happens at the joint: shoulders for the wings, hips for the legs, the
// tail root, the base of the neck.
//
// The numbers here were dialled in with tools/rig.py, which composes the same rig in
// Python for quick visual checks.

import { IMG } from './assets.js';

// how tall the assembled dragon is, in world units (the old single sprite was ~85)
export const RIG_H = 78;

const RIG = {
  plant: {
    bodyH: 281,
    scale: 1.0, // matched to the rig's nominal 2.16-unit span (tools/rig_lib.py measures it)
    foot: 0.28, // how far the toes sit below the body's bottom edge, in rig units
    parts: [
      { n: 'wingL', img: 'plant_p1', px: 0.92, py: 0.85, x: -0.34, y: -0.56, rot: -6, w: 1.274, h: 0.9181 },
      { n: 'tail', img: 'plant_p4', px: 0.94, py: 0.74, x: -0.18, y: -0.12, rot: 8, w: 0.7472, h: 0.7032, flip: true },
      { n: 'legL', img: 'plant_p5', px: 0.62, py: 0.16, x: -0.24, y: -0.28, rot: 0, w: 0.4555, h: 0.516 },
      { n: 'body', img: 'plant_p3', px: 0.5, py: 1.0, x: 0, y: 0, rot: 0, w: 0.8434, h: 1.0 },
      { n: 'legR', img: 'plant_p6', px: 0.62, py: 0.13, x: 0.24, y: -0.26, rot: 0, w: 0.3772, h: 0.6192 },
      { n: 'wingR', img: 'plant_p2', px: 0.08, py: 0.85, x: 0.24, y: -0.58, rot: 6, w: 1.4235, h: 0.9502 },
      { n: 'head', img: 'plant_p0', px: 0.5, py: 0.97, x: 0.02, y: -0.86, rot: 0, w: 0.8612, h: 1.0605 },
    ],
  },
  water: {
    bodyH: 381,
    scale: 1.16,
    foot: 0.246,
    parts: [
      { n: 'wingL', img: 'water_p1', px: 0.92, py: 0.85, x: -0.34, y: -0.56, rot: -6, w: 0.832, h: 0.6352 },
      { n: 'tail', img: 'water_p4', px: 0.94, py: 0.74, x: -0.18, y: -0.12, rot: 8, w: 0.8328, h: 0.5286, flip: true },
      { n: 'legL', img: 'water_p5', px: 0.62, py: 0.16, x: -0.24, y: -0.28, rot: 0, w: 0.3622, h: 0.5328 },
      { n: 'body', img: 'water_p2', px: 0.5, py: 1.0, x: 0, y: 0, rot: 0, w: 0.8136, h: 1.0 },
      { n: 'legR', img: 'water_p6', px: 0.62, py: 0.13, x: 0.24, y: -0.26, rot: 0, w: 0.3333, h: 0.5801 },
      { n: 'wingR', img: 'water_p3', px: 0.08, py: 0.85, x: 0.17, y: -0.58, rot: 6, w: 0.8504, h: 0.6378 },
      { n: 'head', img: 'water_p0', px: 0.5, py: 0.97, x: 0.02, y: -0.86, rot: 0, w: 0.9291, h: 0.7822 },
    ],
  },
  fire: {
    bodyH: 310,
    scale: 1.01,
    foot: 0.339,
    parts: [
      { n: 'wingL', img: 'fire_p1', px: 0.92, py: 0.85, x: -0.376, y: -0.56, rot: -6, w: 0.8129, h: 0.7484 },
      { n: 'tail', img: 'fire_p4', px: 0.94, py: 0.74, x: -0.143, y: -0.12, rot: 8, w: 0.8387, h: 0.6806, flip: true },
      { n: 'legL', img: 'fire_p5', px: 0.62, py: 0.16, x: -0.261, y: -0.28, rot: 0, w: 0.4258, h: 0.5935 },
      { n: 'body', img: 'fire_p2', px: 0.5, py: 1.0, x: 0, y: 0, rot: 0, w: 0.871, h: 1.0 },
      { n: 'legR', img: 'fire_p6', px: 0.62, py: 0.13, x: 0.261, y: -0.26, rot: 0, w: 0.3871, h: 0.6871 },
      { n: 'wingR', img: 'fire_p3', px: 0.08, py: 0.85, x: 0.265, y: -0.58, rot: 6, w: 0.9484, h: 0.7226 },
      { n: 'head', img: 'fire_p0', px: 0.5, py: 0.97, x: 0.02, y: -0.86, rot: 0, w: 0.9484, h: 0.9774 },
    ],
  },
  earth: {
    bodyH: 357,
    scale: 1.28,
    foot: 0.206,
    parts: [
      { n: 'wingL', img: 'earth_p1', px: 0.92, py: 0.85, x: -0.353, y: -0.56, rot: -6, w: 0.7955, h: 0.5826 },
      { n: 'tail', img: 'earth_p6', px: 0.94, py: 0.74, x: -0.215, y: -0.12, rot: 8, w: 0.591, h: 0.3333, flip: true },
      { n: 'legL', img: 'earth_p4', px: 0.62, py: 0.16, x: -0.242, y: -0.28, rot: 0, w: 0.3193, h: 0.465 },
      { n: 'body', img: 'earth_p2', px: 0.5, py: 1.0, x: 0, y: 0, rot: 0, w: 0.8067, h: 1.0 },
      { n: 'legR', img: 'earth_p5', px: 0.62, py: 0.13, x: 0.242, y: -0.26, rot: 0, w: 0.3193, h: 0.535 },
      { n: 'wingR', img: 'earth_p3', px: 0.08, py: 0.85, x: 0.196, y: -0.58, rot: 6, w: 0.8347, h: 0.591 },
      { n: 'head', img: 'earth_p0', px: 0.5, py: 0.97, x: 0.02, y: -0.86, rot: 0, w: 0.7059, h: 0.6443 },
    ],
  },
};

const RAD = Math.PI / 180;

// rig units -> screen pixels, so the whole thing lands at RIG_H world units tall
const RIG_SPAN_Y = 2.16; // top of the head to the toes, in rig units
export function rigScale(camZ) {
  return (RIG_H / RIG_SPAN_Y) * camZ;
}

// pixels per rig unit for one species: parts are drawn at different relative sizes, so
// each rig carries a scale that brings it back to the same on-screen height
export function rigUnit(species, camZ) {
  const rig = RIG[species];
  return rigScale(camZ) * (rig ? rig.scale : 1);
}

/**
 * Draw one dragon.
 * @param ctx     canvas context
 * @param species 'plant' | 'water'
 * @param sx, sy  screen position of the dragon's feet
 * @param unit    pixels per rig unit (rigScale(cam.z))
 * @param t       milliseconds, for idle motion
 * @param facing  +1 faces right, -1 faces left
 * @param walk    0 idle .. 1 walking
 * @param step    step phase in radians, advances while walking
 */
export function drawDragon(ctx, species, sx, sy, unit, t, facing, walk, step) {
  const rig = RIG[species];
  if (!rig) return;

  const idle = Math.sin(t / 620);
  const breathe = Math.sin(t / 780);

  // body rides up and down on each step, and tips slightly into the stride
  const bob = walk * Math.abs(Math.sin(step)) * 0.05 + (1 - walk) * breathe * 0.012;
  const bodyTilt = walk * Math.sin(step) * 2.2;

  // legs swing out of phase; wings beat a little harder when walking
  const legSwing = Math.sin(step) * 17 * walk;
  const flap = Math.sin(step * 0.5) * (4 + 4 * walk) + idle * 1.6;
  const tailSway = Math.sin(step * 0.5 - 0.6) * (4 + 3 * walk) + idle * 1.8;
  const headBob = -Math.sin(step) * 1.6 * walk + breathe * 1.1;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(facing * unit, unit);
  ctx.translate(0, -rig.foot);

  for (const p of rig.parts) {
    let rot = p.rot;
    let dx = p.x;
    let dy = p.y;

    if (p.n === 'legL' || p.n === 'legR') {
      rot += p.n === 'legR' ? legSwing : -legSwing;
      dy += bob * 0.35;
    } else if (p.n === 'body') {
      rot += bodyTilt;
      dy += bob;
    } else if (p.n === 'head') {
      rot += -bodyTilt * 0.6 + headBob * 0.25;
      dy += bob * 0.92;
    } else if (p.n === 'wingL') {
      rot += -flap;
      dy += bob * 0.8;
    } else if (p.n === 'wingR') {
      rot += flap;
      dy += bob * 0.8;
    } else if (p.n === 'tail') {
      rot += tailSway;
      dy += bob * 0.5;
    }

    const img = IMG[p.img];
    if (!img) continue;

    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(rot * RAD);
    const w = p.w;
    const h = p.h;
    // A mirrored part keeps its pivot at the origin: mirror the axis, then place the
    // flipped image so that its p.px column sits at x = 0 (p.px is in flipped-image
    // coordinates, which is how the tail numbers are tuned in tools/rig_lib.py).
    if (p.flip) {
      ctx.scale(-1, 1);
      ctx.drawImage(img, (p.px - 1) * w, -p.py * h, w, h);
    } else {
      ctx.drawImage(img, -p.px * w, -p.py * h, w, h);
    }
    ctx.restore();
  }

  ctx.restore();
}

// soft shadow under the feet, in world units so it matches the sprite scale
export function drawDragonShadow(ctx, sx, sy, unit) {
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#2a1a08';
  ctx.beginPath();
  ctx.ellipse(sx, sy, unit * 0.62, unit * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
