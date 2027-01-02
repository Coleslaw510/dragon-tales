// The Food Farm: six crops, one plot, one painted menu.
//
// A plot holds one crop at a time and never hands out free food — you pay gold for a seed, the
// plot grows it against a real timestamp, and the harvest is the only way food comes out. Every
// timer is absolute (Date.now() + growMs) and lives in the save, so a crop keeps growing while
// the game is shut.
//
// The menu is a single painted frame (art/ui/farm_menu.webp) with six recessed slots already
// drawn into it. Each slot below is a percentage measured off that art — the cream inside a
// slot runs 14.2% of the frame wide and 14.8% tall, and the six of them sit on a 3 x 2 lattice.
// All of the text is live HTML laid over the recess; nothing is baked into the image.

import { formatNum } from './state.js';

// The seed table. Cost and yield climb together, and the slow crops pay better per minute than
// the quick ones — a 4h apple is worth roughly 3x a plot's worth of dewberries. The grow times
// are short on purpose while the game is in alpha: scale them up here and nothing else needs to
// know, because every timer is derived from growMs.
export const CROPS = [
  { key: 'dewberry',      name: 'Dewberry',      cost: 25,    yield: 10,   xp: 10,  growMs: 15 * 1000 },
  { key: 'sunwheat',      name: 'Sunwheat',      cost: 100,   yield: 35,   xp: 25,  growMs: 60 * 1000 },
  { key: 'firepepper',    name: 'Firepepper',    cost: 350,   yield: 110,  xp: 60,  growMs: 300 * 1000 },
  { key: 'starfruit',     name: 'Starfruit',     cost: 1000,  yield: 280,  xp: 125, growMs: 900 * 1000 },
  { key: 'cloudmelon',    name: 'Cloudmelon',    cost: 3000,  yield: 750,  xp: 300, growMs: 3600 * 1000 },
  { key: 'crystal_apple', name: 'Crystal Apple', cost: 10000, yield: 2200, xp: 750, growMs: 14400 * 1000 },
];

export const CROP_BY_KEY = Object.fromEntries(CROPS.map((c) => [c.key, c]));

export const cropIcon = (key) => `art/crops/${key}.webp`;

// Where the six painted recesses are, as a percentage of the frame. Measured off the art, so if
// the frame is ever repainted these are the only numbers that need to move.
const SLOT_W = 14.2;
const SLOT_H = 14.8;
const SLOT_AT = [
  [21.6, 36.0], [42.5, 36.0], [63.3, 36.0],
  [21.6, 59.6], [42.5, 59.6], [63.3, 59.6],
];

let app = null;
let root = null;
let open = false;
let farmId = null;
let noteTimer = 0;

const $ = (sel) => root && root.querySelector(sel);

export function initFarm(context) {
  app = context;
  root = document.getElementById('farmMenu');
  if (!root) return;
  root.addEventListener('click', onClick);
  // gold moves while the menu is up (a habitat pays out, a crop is harvested behind it), so the
  // greyed-out seeds are re-checked without rebuilding the whole window
  context.game.on(() => {
    if (!open || !root) return;
    const gold = context.game.coins;
    root.querySelectorAll('.fmslot').forEach((slot) => {
      const crop = CROP_BY_KEY[slot.dataset.crop];
      if (crop) slot.classList.toggle('poor', gold < crop.cost);
    });
  });
}

export function farmOpen() {
  return open;
}

export function openFarm(b) {
  if (!root || !b) return;
  farmId = b.id;
  open = true;
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');
  document.body.classList.add('farming');
  render();
  requestAnimationFrame(() => root.classList.add('open'));
}

export function closeFarm() {
  if (!root || !open) return;
  open = false;
  farmId = null;
  root.classList.remove('open');
  root.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('farming');
  setTimeout(() => {
    if (!open) {
      root.classList.add('hidden');
      root.innerHTML = '';
    }
  }, 220);
}

// "15s", "1m", "5m", "1h", "4h" — a seed slot is too narrow for "0:15".
function shortTime(ms) {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.round(m / 60)}h`;
}

function slotHTML(crop, i, gold) {
  const [x, y] = SLOT_AT[i];
  const poor = gold < crop.cost;
  return `<button class="fmslot${poor ? ' poor' : ''}" data-act="fplant" data-crop="${crop.key}"
      aria-label="Plant ${crop.name} for ${crop.cost} coins"
      style="left:${x}%;top:${y}%;width:${SLOT_W}%;height:${SLOT_H}%">
      <img class="fm-icon" src="${cropIcon(crop.key)}" alt="" draggable="false">
      <span class="fm-info">
        <b>${crop.name}</b>
        <span class="fm-line"><i class="fm-clock">${shortTime(crop.growMs)}</i><i><img src="art/icon_coin.webp" alt="">${formatNum(crop.cost)}</i></span>
        <span class="fm-line"><i><img src="art/icon_food.webp" alt="">${formatNum(crop.yield)} food</i></span>
      </span>
    </button>`;
}

function render() {
  const g = app.game;
  const b = g.building(farmId);
  if (!b) {
    closeFarm();
    return;
  }
  root.innerHTML = `
    <div class="fm-scrim"></div>
    <div class="fm-window">
      <img class="fm-frame" src="art/ui/farm_menu.webp" alt="">
      <div class="fm-title">Food Farm</div>
      <button class="fm-x" data-act="fmclose" aria-label="Close"><img src="art/ui/shop_close.webp" alt=""></button>
      <div class="fm-slots">${CROPS.map((c, i) => slotHTML(c, i, g.coins)).join('')}</div>
      <div class="fm-note" role="status" aria-live="polite"></div>
    </div>`;
}

function flashNote(text) {
  const n = $('.fm-note');
  if (!n) return;
  n.textContent = text;
  n.classList.add('on');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => n.classList.remove('on'), 1800);
}

function onClick(e) {
  const t = e.target.closest('[data-act]');
  if (!t || !root.contains(t)) return;
  const act = t.dataset.act;

  if (act === 'fmclose' || t.classList.contains('fm-scrim')) {
    closeFarm();
    return;
  }

  if (act === 'fplant') {
    const crop = CROP_BY_KEY[t.dataset.crop];
    const b = app.game.building(farmId);
    if (!crop || !b) return;
    const res = app.game.plantCrop(b, crop.key);
    if (res.ok) {
      closeFarm();
      return;
    }
    // the only reason a plant fails with a crop picked is gold, and the player should be told
    // how short they are rather than just watching nothing happen
    t.classList.remove('nope');
    void t.offsetWidth;
    t.classList.add('nope');
    if (res.reason === 'coins') {
      flashNote(`Not enough gold — ${formatNum(crop.cost - app.game.coins)} more for ${crop.name}.`);
    } else {
      flashNote('This plot is already growing something.');
    }
  }
}
