import { BUILDINGS, SPECIES, BASE_SPECIES, ECON, ELEMENTS, unlockLevelFor } from './config.js';
import { formatNum } from './state.js';

// The painted window, cropped to its own edges in tools/prep_shop.py. The slices reach in
// far enough to hold each ornate corner, so the frame can be any size without smearing
// them — the straight edges take up the difference. Border widths are set from `s`, the
// scale the whole window is drawn at, which keeps the banner and the painted X crisp.
const FRAME = { w: 1219, h: 679, slice: [180, 140, 170, 140] }; // top, right, bottom, left

// The painted rim is thick — a quarter of the frame's height goes on the banner alone — and on
// a phone in landscape that rim is what keeps the category tiles small. Drawing the rim at 86%
// of its painted size gives the cream about 15% more room in both directions, which is the
// difference between tiles that read at a glance and tiles that need a squint.
const RIM = 0.86;

const CATS = [
  { key: 'eggs', label: 'Eggs', art: 'cat_eggs' },
  { key: 'habitats', label: 'Habitats', art: 'cat_habitats' },
  { key: 'buildings', label: 'Buildings', art: 'cat_buildings' },
  { key: 'decor', label: 'Decorations', art: 'cat_decor' },
  { key: 'resources', label: 'Resources', art: 'cat_resources' },
  { key: 'specials', label: 'Specials', art: 'cat_specials' },
];

const EMPTY = {
  decor: [
    'Nothing to decorate with yet',
    'Statues, lanterns and paths are queued up for a later alpha. Your island is all grass for now.',
  ],
  resources: [
    'Everything here is earned',
    'Coins come from habitats, food from farms. Nothing in this shop is ever sold for real money.',
  ],
  specials: [
    'The special shelf is empty',
    'This is where the odd and the wonderful will live. Nothing to show yet.',
  ],
};

// eggs and habitats are named after the element they carry, not after the dragon inside
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// The eight element banners, as a compact 4 x 2 ribbon: fire, earth, water and plant on the
// top row, air, metal, ice and electric below. Tapping the lit banner clears the filter, so
// there is no "All" tab and nothing on the ribbon needs a word.
const RIBBON = ELEMENTS;

// the same order, for anything else that lists the eight elements (the Dragon Book does)
export const ELEMENT_ORDER = RIBBON;
const RIBBON_CATS = new Set(['eggs', 'habitats']);
const RIBBON_H = 76; // two 34px banners plus gaps — the room the strip gives up for it

export function elementRibbon(active, { act = 'filter', cls = '' } = {}) {
  const tabs = RIBBON.map(
    (e) => `<button class="el-tab ${active === e ? 'on' : ''}" data-act="${act}" data-el="${e}"
      aria-pressed="${active === e}" aria-label="${cap(e)}"
      ><img src="art/ui/element_${e}.webp" alt=""></button>`
  ).join('');
  return `<div class="el-ribbon ${cls}" role="group" aria-label="Filter by element">${tabs}</div>`;
}

let app = null;
let root = null;
let win = null;
let bodyEl = null;
let titleEl = null;
let backEl = null;

let cat = null; // null = the category hub
let filter = null; // one element, or null for the whole shelf
let isOpen = false;
let lastCoins = -1;

export function initShop(context) {
  app = context;
  root = document.getElementById('shop');
  if (!root) return;
  win = root.querySelector('.shop-window');
  bodyEl = root.querySelector('.shop-body');
  titleEl = root.querySelector('.shop-title');
  backEl = root.querySelector('.shop-back');

  root.addEventListener('click', onClick);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) closeShop();
  });
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 200));
  layout();
}

// ---------------- open / close ----------------

export function openShop(category) {
  if (!root) return;
  cat = category || null;
  filter = null;
  isOpen = true;
  lastCoins = app.game.coins;
  render();
  root.classList.add('open');
  root.setAttribute('aria-hidden', 'false');
  document.body.classList.add('shopping');
}

export function closeShop() {
  if (!isOpen) return;
  isOpen = false;
  cat = null;
  filter = null;
  root.classList.remove('open');
  root.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('shopping');
}

export function shopOpen() {
  return isOpen;
}

// ---------------- sizing ----------------
// One scale for the whole frame: borders, banner and X all shrink together, and the
// category tiles and item cards are sized from the room that leaves inside.

function layout() {
  if (!win) return;
  const r = win.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const [t, rt, b, l] = FRAME.slice;
  const s = Math.min(r.width / FRAME.w, r.height / FRAME.h) * RIM;
  win.style.setProperty('--s', s);
  win.style.setProperty('--bw-t', t * s + 'px');
  win.style.setProperty('--bw-r', rt * s + 'px');
  win.style.setProperty('--bw-b', b * s + 'px');
  win.style.setProperty('--bw-l', l * s + 'px');

  // The body sits on the cream the artist painted (art y 162..591, x 130..1051), which is
  // taller than the padding box the thick borders leave. Same numbers as .shop-body in CSS.
  const innerW = r.width - (130 + 168) * s;
  const innerH = r.height - (162 + 88) * s;

  // six category tiles, three across and two down
  const gap = Math.max(6, innerH * 0.035);
  const tile = Math.max(46, Math.min((innerW * 0.98) / 3 - 8, (innerH - gap) / 2));
  win.style.setProperty('--tile-gap', gap.toFixed(1) + 'px');
  win.style.setProperty('--tile', tile.toFixed(1) + 'px');

  // item cards: the frame art plus the buy pill hanging under it. The card is
  // 1.328 * width tall, the pill adds 0.88/1.963 of a width and pulls itself up
  // by 0.08, so the whole unit is ~1.70 * card width: size from that, not the card.
  // Eggs and habitats also carry the element ribbon above the strip, so the cards give up
  // exactly that much height and nothing else moves.
  const ribbonH = RIBBON_CATS.has(cat) ? RIBBON_H : 0;
  const cardW = Math.max(70, Math.min((innerH - ribbonH - 10) / 1.72, innerW * 0.62));
  win.style.setProperty('--card-w', cardW.toFixed(1) + 'px');
}

// ---------------- rendering ----------------

function render() {
  if (!isOpen) return;
  if (cat) {
    titleEl.textContent = CATS.find((c) => c.key === cat)?.label || 'Shop';
    backEl.classList.remove('hidden');
    renderCategory();
  } else {
    titleEl.textContent = 'Shop';
    backEl.classList.add('hidden');
    renderHub();
  }
  bodyEl.scrollTop = 0;
  bodyEl.scrollLeft = 0;
  layout();
}

function renderHub() {
  bodyEl.className = 'shop-body hub';
  bodyEl.innerHTML = `<div class="shop-hub">${CATS.map(
    (c) => `<button class="cat-tile" data-cat="${c.key}" aria-label="${c.label}">
      <img src="art/ui/${c.art}.webp" alt="">
      <span>${c.label}</span>
    </button>`
  ).join('')}</div>`;
}

function renderCategory() {
  const items = itemsFor(cat);
  const ribbon = RIBBON_CATS.has(cat) ? elementRibbon(filter) : '';
  if (!items.length) {
    if (ribbon) {
      // only reachable if an element ever ships without stock — say so rather than lie
      bodyEl.className = 'shop-body strip';
      bodyEl.innerHTML = `${ribbon}<div class="shop-none">No ${cap(filter)} stock on this shelf yet</div>`;
      return;
    }
    const [head, copy] = EMPTY[cat] || ['Nothing here yet', 'Check back soon.'];
    bodyEl.className = 'shop-body';
    bodyEl.innerHTML = `<div class="shop-empty">
      <img src="art/ui/${CATS.find((c) => c.key === cat).art}.webp" alt="">
      <b>${head}</b>
      <p>${copy}</p>
    </div>`;
    return;
  }
  bodyEl.className = 'shop-body strip';
  bodyEl.innerHTML = `${ribbon}<div class="shop-strip">${items.map(cardHTML).join('')}</div>`;
}

// ---------------- the stock ----------------

function itemsFor(kind) {
  const g = app.game;
  if (kind === 'eggs') return narrow(eggItems(g));
  if (kind === 'habitats') return narrow(habitatItems(g));
  if (kind === 'buildings') return buildingItems(g);
  return [];
}

// the ribbon only narrows the two shelves whose stock is elemental; the tag is the element
function narrow(items) {
  return filter ? items.filter((it) => it.tag === filter) : items;
}

// Every base dragon is for sale as an egg. A dragon needs a habitat that shares one of
// its elements, so a species the island cannot house yet stays visible but held back —
// which also means nothing ever hatches homeless.
function eggItems(g) {
  const hatch = g.hatchery();
  const nests = hatch ? g.freeNests(hatch).length : 0;
  const housed = new Set(
    g.s.buildings
      .filter((b) => BUILDINGS[b.type].kind === 'habitat')
      .map((b) => BUILDINGS[b.type].element)
  );
  return BASE_SPECIES.map((key) => {
    const sp = SPECIES[key];
    const el = sp.elements[0];
    const home = housed.has(el);
    const need = unlockLevelFor(el);
    let state = 'ok';
    // the level gate comes first: a locked element is not "poor", it is not for sale yet
    if (g.level < need) state = 'level';
    else if (!home) state = 'locked';
    else if (g.coins < ECON.buyEggCost) state = 'poor';
    else if (!nests) state = 'full';
    return {
      action: `egg:${key}`,
      sprite: sp.egg,
      name: cap(el),
      tag: el,
      price: ECON.buyEggCost,
      state,
      lock: g.level < need ? need : null,
      note: g.level < need ? `Lv ${need}` : home ? '' : `Needs ${cap(el)}`,
    };
  });
}

function habitatItems(g) {
  return Object.values(BUILDINGS)
    .filter((d) => d.kind === 'habitat')
    .map((d) => {
      const built = g.s.buildings.filter((b) => b.type === d.key).length;
      const need = unlockLevelFor(d.element);
      let state = 'ok';
      if (g.level < need) state = 'level';
      else if (built >= (d.max || 99)) state = 'max';
      else if (g.coins < d.cost) state = 'poor';
      return {
        action: `place:${d.key}`,
        sprite: d.sprite,
        name: d.name.replace(' Habitat', ''),
        tag: d.element,
        price: d.cost,
        state,
        lock: g.level < need ? need : null,
        note: g.level < need ? `Lv ${need}` : built ? `${built} of ${d.max} built` : '',
      };
    });
}

// Farm is the only repeatable building; the hatchery and the mountain are one-offs, so
// they show up as already built rather than pretending to be for sale.
function buildingItems(g) {
  const order = ['farm', 'hatchery', 'breeding'];
  return order.map((key) => {
    const d = BUILDINGS[key];
    if (d.unique) {
      const built = g.s.buildings.some((b) => b.type === key);
      return {
        action: null,
        sprite: d.sprite,
        name: d.name,
        tag: null,
        price: null,
        state: built ? 'owned' : 'locked',
        note: built ? 'on the island' : 'not built yet',
      };
    }
    const built = g.s.buildings.filter((b) => b.type === key).length;
    let state = 'ok';
    if (built >= (d.max || 99)) state = 'max';
    else if (g.coins < d.cost) state = 'poor';
    return {
      action: `place:${key}`,
      sprite: d.sprite,
      name: d.name,
      tag: null,
      price: d.cost,
      state,
      note: built ? `${built} of ${d.max}` : '',
    };
  });
}

const PILL = {
  ok: 'Buy', poor: 'Buy', max: 'Max', owned: 'Built', locked: 'Locked', full: 'No nest', level: 'Locked',
};

function cardHTML(it) {
  // the recessed bar holds the price, or the reason there isn't one to pay
  // a gated card still shows what it will cost, greyed: the badge above says why it is shut
  const showPrice = it.price != null && !['max', 'owned', 'locked'].includes(it.state);
  const price = showPrice
    ? `<img src="art/icon_coin.webp" alt="">${formatNum(it.price)}`
    : `<i>${it.note || (it.price != null ? formatNum(it.price) : '—')}</i>`;
  // a locked element stays on the shelf, greyed, with the level it needs written on it
  const locked = it.state === 'level';
  return `<div class="shop-item ${locked ? 'gated' : ''}">
    <div class="shop-card">
      <img class="card-frame" src="art/ui/shop_card.webp" alt="">
      <img class="card-sprite" src="art/${it.sprite}.webp" alt="">
      ${locked ? `<span class="card-lock"><b>Lv ${it.lock}</b><i>locked</i></span>` : ''}
      <div class="card-name">${it.name}</div>
      <div class="card-price">${price}</div>
    </div>
    <button class="card-buy ${it.state}" data-buy="${it.action || ''}" ${
    it.action && !locked ? '' : 'disabled'
  }>
      <img src="art/ui/shop_buy.webp" alt="">
      <span>${PILL[it.state] || 'Buy'}</span>
    </button>
  </div>`;
}

// ---------------- interaction ----------------

function onClick(e) {
  if (e.target.closest('.shop-scrim')) {
    closeShop();
    return;
  }
  if (e.target.closest('.shop-close')) {
    closeShop();
    return;
  }
  if (e.target.closest('.shop-back')) {
    cat = null;
    filter = null;
    render();
    return;
  }
  const tile = e.target.closest('[data-cat]');
  if (tile) {
    cat = tile.dataset.cat;
    filter = null;
    render();
    return;
  }
  // tapping the lit banner clears the filter, so "All" needs no tab of its own
  const tab = e.target.closest('[data-el]');
  if (tab) {
    const el = tab.dataset.el;
    filter = filter === el ? null : el;
    render();
    return;
  }
  const buy = e.target.closest('[data-buy]');
  if (buy && !buy.disabled) {
    buySomething(buy.dataset.buy);
  }
}

function buySomething(action) {
  const [kind, id] = action.split(':');
  const g = app.game;

  if (kind === 'egg') {
    const hatch = g.hatchery();
    if (!hatch) return;
    const sp = SPECIES[id];
    const home = g.s.buildings.some(
      (b) => BUILDINGS[b.type].kind === 'habitat' && BUILDINGS[b.type].element === sp.elements[0]
    );
    if (!home) {
      // never sell a dragon an island cannot house — it would hatch with nowhere to live
      app.toast(
        `Build a ${cap(sp.elements[0])} Habitat first`,
        `art/${BUILDINGS['habitat_' + sp.elements[0]].sprite}.webp`
      );
      return;
    }
    const r = g.buyEgg(hatch.id, id);
    if (!r.ok) {
      app.toast(
        r.reason === 'coins' ? 'Not enough coins' : 'All nests are full',
        r.reason === 'coins' ? 'art/icon_coin.webp' : null
      );
      return;
    }
    app.toast(`${cap(sp.elements[0])} egg is in the hatchery`, `art/${SPECIES[id].egg}.webp`);
    lastCoins = g.coins;
    render();
    return;
  }

  if (kind === 'place') {
    const def = BUILDINGS[id];
    if (g.coins < def.cost) {
      app.toast('Not enough coins yet', 'art/icon_coin.webp');
      return;
    }
    // the shop gets out of the way and the island takes the tap that picks the spot
    closeShop();
    app.setPlaceType(id);
  }
}

// Coins tick up while the shop is open, so the buy pills have to keep up. Re-rendering on
// every coin would swallow a tap, so only the states are repainted.
export function syncShop() {
  if (!isOpen || !app) return;
  const coins = app.game.coins;
  if (coins === lastCoins) return;
  lastCoins = coins;
  if (!cat) return;
  const items = itemsFor(cat);
  const buttons = [...bodyEl.querySelectorAll('.card-buy')];
  if (buttons.length !== items.length) return;
  items.forEach((it, i) => {
    const b = buttons[i];
    b.classList.toggle('poor', it.state === 'poor');
    b.classList.toggle('ok', it.state === 'ok' || it.state === 'full');
  });
}
