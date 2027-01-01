import {
  BUILDINGS, SPECIES, ECON, CROPS, APP_VERSION, BUILD_DATE,
  rarityTag, xpForLevel,
} from './config.js';
import { formatNum, formatTime } from './state.js';
import { portraitURL } from './assets.js';
import { openCave } from './cave.js';
import { openShop, syncShop, elementRibbon } from './shop.js';
import { initBook, openBook } from './book.js';

let app = null;
let sheetState = null; // { kind, id, ... }
let bookFilter = null; // element the dragon book is narrowed to, or null for all
const lastVals = { coins: null, gems: null, food: null };

const $ = (sel) => document.querySelector(sel);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const el = {
  vCoins: null, vGems: null, vFood: null, lvlNum: null, xpFill: null,
  sheetWrap: null, sheet: null, toastWrap: null, hint: null,
  habDock: null,
};

export function initUI(context) {
  app = context;
  el.vCoins = $('#vCoins');
  el.vGems = $('#vGems');
  el.vFood = $('#vFood');
  el.lvlNum = $('#lvlNum');
  el.xpFill = $('#xpFill');
  el.sheetWrap = $('#sheetWrap');
  el.sheet = $('#sheet');
  el.toastWrap = $('#toastWrap');
  el.habDock = $('#habDock');

  $('#btnSettings').addEventListener('click', () => openSheet('settings'));
  $('#btnBook').addEventListener('click', () => openBook());
  initBook(context, { openDragonCard: (id) => openSheet('dragon', id) });
  $('#btnShop').addEventListener('click', () => openShop());
  $('#btnLevel').addEventListener('click', () => openSheet('level'));

  el.sheetWrap.addEventListener('click', (e) => {
    if (e.target === el.sheetWrap) closeSheet();
  });

  el.sheet.addEventListener('click', onSheetClick);
  el.habDock.addEventListener('click', onDockClick);

  // a level up is worth a word: the purse it paid, and any element that just opened
  app.game.onLevelUp(({ level, unlocked }) => {
    toast(`Level ${level}! +${ECON.coinsPerLevel} coins, +${ECON.gemsPerLevel} gems`, 'art/icon_gem.webp');
    for (const el of unlocked) {
      setTimeout(
        () => toast(`${cap(el)} is unlocked — eggs and habitats are in the Shop`, `art/ui/element_${el}.webp`),
        700
      );
    }
    syncHUD();
  });

  syncHUD();
  // tell the player when the deployed build is newer than the one they are running
  setTimeout(() => checkForUpdate(true), 2500);
  setInterval(() => {
    syncHUD();
    liveUpdate();
    refreshDock();
    syncShop();
  }, 400);
}

// ---------------- HUD ----------------

function bump(node) {
  node.classList.remove('bump');
  void node.offsetWidth;
  node.classList.add('bump');
}

export function syncHUD() {
  const g = app.game;
  const set = (node, val, key) => {
    if (lastVals[key] !== val) {
      if (lastVals[key] !== null && val > lastVals[key]) bump(node.parentElement);
      lastVals[key] = val;
      node.textContent = formatNum(val);
    }
  };
  set(el.vCoins, g.coins, 'coins');
  set(el.vGems, g.gems, 'gems');
  set(el.vFood, g.food, 'food');
  el.lvlNum.textContent = g.level;
  el.xpFill.style.width = (g.xpProgress() * 100).toFixed(1) + '%';
}

export function toast(text, icon) {
  const d = document.createElement('div');
  d.className = 'toast';
  if (icon) {
    const i = document.createElement('img');
    i.src = icon;
    d.appendChild(i);
  }
  const s = document.createElement('span');
  s.textContent = text;
  d.appendChild(s);
  el.toastWrap.appendChild(d);
  setTimeout(() => d.remove(), 2300);
}

// ---------------- build bar ----------------
// ---------------- placement ----------------

export function cancelPlacement() {
  app.setPlaceType(null);
}

export function showHint(text, opts = {}) {
  let h = document.querySelector('.place-hint');
  if (!h) {
    h = document.createElement('div');
    h.className = 'place-hint';
    document.body.appendChild(h);
    h.addEventListener('click', (e) => {
      if (e.target.closest('.hint-cancel')) cancelPlacement();
    });
  }
  h.innerHTML = `<span class="hint-text">${text}</span>${
    opts.cancel ? '<button class="hint-cancel" aria-label="Cancel">✕</button>' : ''
  }`;
  h.classList.toggle('cancellable', !!opts.cancel);
  h.classList.add('show');
}

export function hideHint() {
  const h = document.querySelector('.place-hint');
  if (h) h.classList.remove('show');
}

// ---------------- sheets ----------------

export function openSheet(kind, id) {
  sheetState = { kind, id };
  presentSheet();
}

function presentSheet() {
  renderSheet();
  el.sheetWrap.classList.remove('hidden');
  requestAnimationFrame(() => el.sheetWrap.classList.add('open'));
}

export function closeSheet() {
  el.sheetWrap.classList.remove('open');
  sheetState = null;
  bookFilter = null;
  setTimeout(() => {
    if (!sheetState) el.sheetWrap.classList.add('hidden');
  }, 280);
}

export function sheetOpen() {
  return !!sheetState;
}

// Return to whichever sheet the dragon card was opened from — a habitat, or the book.
function goBack() {
  const f = sheetState && sheetState.from;
  if (f && f.kind === 'dock') { closeSheet(); return; }
  if (f && f.kind === 'dragons') { sheetState = { kind: 'dragons' }; renderSheet(); return; }
  if (f && f.id) { sheetState = { kind: 'building', id: f.id }; renderSheet(); return; }
  closeSheet();
}

function renderSheet() {
  if (!sheetState) return;
  const g = app.game;
  let html = '';
  switch (sheetState.kind) {
    case 'building': html = buildingHTML(g, sheetState.id); break;
    case 'hatchery': html = hatcheryHTML(g, sheetState.id); break;
    case 'hatchpick': html = hatchPickHTML(g, sheetState.id, sheetState.egg); break;
    case 'dragons': html = dragonsHTML(g); break;
    case 'rush': html = rushHTML(g); break;
    case 'dragon': html = dragonHTML(g, sheetState.id); break;
    case 'settings': html = settingsHTML(); break;
    case 'level': html = levelHTML(g); break;
    default: html = '';
  }
  el.sheet.classList.toggle('full', sheetState.kind === 'dragon');
  el.sheet.classList.toggle('tall', sheetState.kind === 'building');
  el.sheet.innerHTML = `<div class="grabber"></div>${html}`;
  liveUpdate();
}

// one banner per element, so a combination dragon shows both of its halves
export function elChips(sp, cls = 'row-tag') {
  return sp.elements
    .map((e) => `<img class="el-ico ${cls}" src="art/ui/element_${e}.webp" alt="${e}">`)
    .join('');
}

// The painted red X the shop already uses, standing in for every "✕" a panel used to print.
// The plate is the whole button, so the stylesheet's round text-button chrome is switched off
// inline rather than in css/hud.css — one string, used by the cave and both sheets.
export function closeBtn(cls, act, label = 'Close') {
  return `<button class="${cls}" data-act="${act}" aria-label="${label}"
    style="background:none;box-shadow:none;padding:0"
    ><img src="art/ui/shop_close.webp" alt="" style="width:100%;height:100%;display:block"></button>`;
}

function tagFor(def) {
  // habitats are named after their element now ("Fire Habitat"), so the chip would repeat it
  if (def.kind === 'habitat') return '';
  if (def.kind === 'hatchery') return `<span class="tag hatch">eggs</span>`;
  return `<span class="tag">food</span>`;
}

function bar(pct, cls = '') {
  return `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, pct)).toFixed(1)}%"></i></div>`;
}

function buildingHTML(g, id) {
  const b = g.building(id);
  if (!b) return '';
  const def = BUILDINGS[b.type];
  // a farm is a plot with three states of its own, not a producer with a stored pile
  if (def.kind === 'farm') return farmHTML(g, b, def);
  const res = def.produce.res;
  const icon = res === 'coins' ? 'art/icon_coin.webp' : 'art/icon_food.webp';
  const stored = Math.floor(b.stored);
  const capNow = Math.round(g.buildingCap(b));
  const rate = g.buildingRate(b);

  let body = `<div class="row">
    <img src="${icon}" style="width:34px;height:34px">
    <div class="grow">
      <div class="name">${stored} ${res === 'coins' ? 'coins' : 'food'} ready</div>
      <div class="meta">${rate > 0 ? `${rate.toFixed(1)}/sec · fills to ${capNow}` : 'Needs a dragon living here'}</div>
      ${bar((stored / Math.max(1, capNow)) * 100, 'coin')}
    </div>
    <button class="btn" data-act="collect" ${stored < 1 ? 'disabled' : ''}>Collect</button>
  </div>`;

  if (def.kind === 'habitat') {
    body += portraitRow(g, b, def);
  }

  return `<h2>${def.name} ${tagFor(def)}</h2>
    <p class="sub">${def.desc}</p>${body}`;
}

// One wooden portrait per slot in the habitat, like the dragon bar in the reference.
// The level sits in the small empty circle the portrait art leaves top-right.
function portraitRow(g, b, def) {
  const ds = g.dragonsIn(b.id);
  let out = '';
  for (let i = 0; i < def.capacity; i++) {
    const d = ds[i];
    if (!d) {
      out += `<div class="portrait empty"><span>empty</span></div>`;
      continue;
    }
    const sp = SPECIES[d.species];
    out += `<button class="portrait" data-act="opendragon" data-id="${d.id}" aria-label="${sp.name}">
      <img src="${portraitURL(d.species)}" alt="">
      <span class="lv">${d.level}</span>
    </button>`;
  }
  return `<div class="portrait-head">Living here · ${ds.length}/${def.capacity}</div>
    <div class="portrait-row">${out}</div>`;
}

function dragonHTML(g, id) {
  const d = g.dragon(id);
  if (!d) return '';
  const sp = SPECIES[d.species];
  const st = g.dragonStats(d);
  const need = g.dragonXpToNext(d);
  const home = d.homeId ? g.building(d.homeId) : null;
  const canFeed = g.food >= ECON.feedCost;

  return `<div class="dragon-screen">
    <div class="ds-top">
      ${closeBtn('ds-close', 'backtohabitat', 'Back')}
      <div class="ds-title">${sp.name}</div>
      <span class="ds-els">${rarityTag(sp.rarity)}${elChips(sp, 'ds-el')}</span>
    </div>

    <div class="ds-hero">
      <div class="ds-glow"></div>
      <img class="ds-sprite" src="art/${sp.sprite}.webp" alt="">
      <div class="ds-level"><small>LEVEL</small><b>${d.level}</b></div>
    </div>

    <div class="ds-xp">
      ${bar((d.xp / need) * 100)}
      <div class="ds-xp-meta">
        <span>${Math.floor(d.xp)} / ${need} xp</span>
        <span>${home ? BUILDINGS[home.type].name : 'No home'}</span>
      </div>
    </div>

    <div class="ds-stats">
      <div class="ds-stats-head">Stats</div>
      <div class="stat-row"><img src="art/ui/ic_hp.webp" alt=""><span>Health</span><b>${formatNum(st.hp)}</b></div>
      <div class="stat-row"><img src="art/ui/ic_dmg.webp" alt=""><span>Damage</span><b>${formatNum(st.dmg)}</b></div>
      <div class="stat-row"><img src="art/ui/ic_spd.webp" alt=""><span>Speed</span><b>${formatNum(st.spd)}</b></div>
      <p class="ds-note">No battles yet — these grow with level.</p>
    </div>

    <div class="ds-actions">
      <button class="btn-art green" data-act="feed" data-id="${d.id}" ${canFeed ? '' : 'disabled'}>
        Feed <span class="cost"><img src="art/icon_food.webp" alt="">${ECON.feedCost}</span>
      </button>
      <button class="btn-art blue" data-act="sell" data-id="${d.id}">Sell</button>
    </div>
  </div>`;
}

// The farm has three faces: an empty plot offers seeds, a growing one shows its countdown and
// a way to spend gems on it, and a finished one is a single harvest button. The countdown
// carries data-until, so the sheet flips to "ready" on its own when the crop finishes.
function farmHTML(g, b, def) {
  const crop = g.cropDef(b);

  if (!crop) {
    const rows = CROPS.map((c) => {
      const poor = g.coins < c.cost;
      return `<div class="crop-card${poor ? ' poor' : ''}">
        <div class="cc-main">
          <b>${c.name}</b>
          <span class="cc-meta">${formatTime(c.growMs)} to grow · ${c.xp} xp</span>
        </div>
        <span class="cc-take"><img src="art/icon_food.webp" alt="">${formatNum(c.yield)}</span>
        <span class="cc-cost"><img src="art/icon_coin.webp" alt="">${formatNum(c.cost)}</span>
        <button class="btn" data-act="plant" data-crop="${c.key}" ${poor ? 'disabled' : ''}>Plant</button>
      </div>`;
    }).join('');
    return `<h2>Farm <span class="tag">plot</span></h2>
      <p class="sub">Buy a seed and the plot grows it on its own clock. Nothing here is free food —
      the coins go in now, the food comes out when the crop is ready.</p>
      <div class="crop-list">${rows}</div>`;
  }

  if (g.cropReady(b)) {
    return `<h2>${crop.name} <span class="tag hatch">ready</span></h2>
      <p class="sub">Grown and waiting. Harvest it to fill the food store.</p>
      <button class="btn wide" data-act="harvestcrop" data-id="${b.id}">Harvest · ${formatNum(crop.yield)} food</button>`;
  }

  const cost = g.speedCropCost(b);
  return `<h2>${crop.name}</h2>
    <p class="sub">Growing. It finishes on its own — even with the game closed.</p>
    <div class="row">
      <img src="art/icon_food.webp" style="width:34px;height:34px">
      <div class="grow">
        <div class="name" data-until="${b.crop.finishAt}">${formatTime(g.cropLeft(b))}</div>
        <div class="meta">${formatNum(crop.yield)} food · ${crop.xp} xp when it is done</div>
        ${bar(g.cropProgress(b) * 100, 'coin')}
      </div>
    </div>
    <button class="btn wide" data-act="speedcrop" data-id="${b.id}"
      ${g.gems < cost ? 'disabled' : ''}>Finish now · ${cost} gems</button>
    <button class="btn wide ghost" data-act="closesheet">Back to the island</button>`;
}

function hatcheryHTML(g, id) {
  const b = g.building(id);
  const def = BUILDINGS[b.type];
  const nests = [0, 1, 2].map((slot) => {
    const egg = b.eggs.find((e) => e.slot === slot);
    if (!egg) return `<div class="nest empty"><span class="nest-label">Empty</span></div>`;
    const sp = SPECIES[egg.species];
    if (g.eggReady(egg)) {
      return `<button class="nest ready" data-act="hatch" data-egg="${egg.id}">
        <img src="art/${sp.egg}.webp" alt="">
        <span class="nest-label" style="color:#3f7a1e">Hatch!</span></button>`;
    }
    return `<button class="nest" data-act="egg" data-egg="${egg.id}">
      <img src="art/${sp.egg}.webp" alt="" style="opacity:.92">
      <span class="nest-timer" data-until="${egg.hatchAt}">${formatTime(egg.hatchAt - Date.now())}</span></button>`;
  }).join('');

  return `<h2>Hatchery ${tagFor(def)}</h2>
    <p class="sub">Three nests. An egg from the mountain waits here on its own hatch timer — tap
    it when it wiggles to choose which habitat the dragon moves into.</p>
    <div class="nest-grid">${nests}</div>
    <button class="btn wide ghost" data-act="openshop">Eggs are in the Shop</button>`;
}

// The habitat picker. Hatching used to drop a dragon into whatever habitat happened to be
// first with room; now the player chooses, and the egg waits in its nest until they do. Every
// habitat that shares one of the dragon's elements is listed — a full one shows its count and
// a disabled Place, so "why can't I put it there" answers itself.
function hatchPickHTML(g, hatchId, eggId) {
  const hatch = g.building(hatchId);
  const egg = hatch && hatch.eggs.find((e) => e.id === eggId);
  if (!egg) return `<h2>Hatch</h2><div class="empty-note">That egg has already hatched.</div>`;
  const sp = SPECIES[egg.species];
  const opts = g.habitatsFor(egg.species);
  const room = opts.filter((o) => o.space > 0);
  const rows = opts.map((o) => `<div class="row">
      <img src="art/ui/element_${o.def.element}.webp" alt="" style="width:24px;height:30px;object-fit:contain">
      <div class="grow">
        <div class="name">${o.def.name}</div>
        <div class="meta">${o.used} / ${o.cap} living here${o.space > 0 ? '' : ' · full'}</div>
      </div>
      <button class="btn" data-act="place" data-egg="${egg.id}" data-home="${o.b.id}"
        ${o.space > 0 ? '' : 'disabled'}>Place</button>
    </div>`).join('');

  // the rows are always drawn, full or not: seeing "2 / 2 · full" explains itself, and it is
  // better than a picker that silently hides the habitat you were about to build
  const noHabitat = opts.length
    ? ''
    : `<div class="empty-note">No habitat on the island takes
        ${sp.elements.join(' or ')} yet. Build one from the Shop.</div>`;
  const noRoom = opts.length && !room.length
    ? `<div class="empty-note">Every habitat that takes ${sp.short} is full. The egg stays in
        its nest — nothing is lost.</div>`
    : '';

  const actions = room.length
    ? `<button class="btn wide ghost" data-act="backhatch">Keep in Hatchery</button>`
    : `<button class="btn wide" data-act="goshop">Go to Shop</button>
       <button class="btn wide ghost" data-act="backhatch">Keep in Hatchery</button>`;

  return `<h2>${sp.name} <span class="tag hatch">ready</span></h2>
    <p class="sub">${sp.elements.map((e) => e[0].toUpperCase() + e.slice(1)).join(' + ')} ·
    pick a habitat and it moves in as soon as you place it.</p>
    ${rows}${noHabitat}${noRoom}
    ${actions}`;
}

function dragonsHTML(g) {
  const ds = g.s.dragons;
  if (!ds.length) return `<h2>Dragons</h2><div class="empty-note">No dragons yet.</div>`;
  // a combination dragon shows up under either of its elements, so a fire + plant pair is
  // never hidden from the plant shelf
  const shown = bookFilter
    ? ds.filter((d) => SPECIES[d.species].elements.includes(bookFilter))
    : ds;
  const tiles = shown.map((d) => {
    const sp = SPECIES[d.species];
    return `<button class="dragon-tile" data-act="opendragon" data-id="${d.id}" aria-label="${sp.name}, level ${d.level}">
      <span class="dt-pic">
        <img src="${portraitURL(d.species)}" alt="">
        <span class="lv">${d.level}</span>
      </span>
      <span class="dt-name">${sp.short}</span>
    </button>`;
  }).join('');
  const empty = bookFilter && !shown.length
    ? `<div class="empty-note">No ${bookFilter} dragons yet — tap the lit banner again to see them all.</div>`
    : '';
  return `<h2>Dragons <span class="tag">${shown.length}${bookFilter ? ` of ${ds.length}` : ''}</span></h2>
    ${elementRibbon(bookFilter, { act: 'filterbook', cls: 'book' })}
    <p class="sub">Tap a dragon for its card — feed it there to raise its level.</p>
    <div class="dragon-grid">${tiles}</div>${empty}`;
}

function rushHTML(g) {
  const b = g.building(sheetState.id);
  const egg = b && b.eggs.find((e) => e.id === sheetState.egg);
  if (!egg) return '';
  const sp = SPECIES[egg.species];
  const cost = g.rushCost(egg);
  return `<h2>Still incubating</h2>
    <p class="sub">This ${sp.elements[0]} egg needs a little more time. Gems are only ever earned in this game — you can't buy them.</p>
    <div class="row">
      <img src="art/${sp.egg}.webp" style="width:40px;height:50px">
      <div class="grow"><div class="name">${sp.name}</div>
      <div class="meta" data-until="${egg.hatchAt}">${formatTime(egg.hatchAt - Date.now())} left</div></div>
    </div>
    <button class="btn wide" data-act="rush" data-egg="${egg.id}" ${g.gems < cost ? 'disabled' : ''}>Finish now · ${cost} gems</button>
    <div style="height:8px"></div>
    <button class="btn wide ghost" data-act="backhatch">Wait it out</button>`;
}

function levelHTML(g) {
  const need = g.xpToNext();
  const next = g.nextUnlocks();
  const soon = next.slice(0, 3).map((u) => `<div class="row">
      <img class="lv-el" src="art/ui/element_${u.element}.webp" alt="">
      <div class="grow"><div class="name">${cap(u.element)} opens at level ${u.level}</div>
      <div class="meta">${u.level - g.level} level${u.level - g.level === 1 ? '' : 's'} away · eggs and habitats</div></div>
    </div>`).join('');
  return `<h2>Level ${g.level}</h2>
    <p class="sub">You earn xp by collecting, feeding, hatching and building. Each level pays
    ${ECON.coinsPerLevel} coins and ${ECON.gemsPerLevel} gems, and opens the next element in the shop.</p>
    <div class="row">
      <div class="grow"><div class="name">${Math.floor(g.s.xp)} / ${need} xp</div>
      <div class="meta">${Math.ceil(need - g.s.xp)} to level ${g.level + 1} · then ${formatNum(
        xpForLevel(g.level + 1)
      )} xp for the one after</div>
      ${bar((g.s.xp / need) * 100)}</div>
    </div>
    ${soon || '<div class="row"><div class="grow"><div class="name">Every element is open</div><div class="meta">Nothing left to unlock but more dragons</div></div></div>'}
    <div class="row">
      <img src="art/icon_gem.webp" style="width:32px;height:32px">
      <div class="grow"><div class="name">${g.gems} gems</div>
      <div class="meta">Earned only. No purchases, no ads, no timers for sale.</div></div>
    </div>
    <div class="row">
      <div class="grow"><div class="name">${g.s.stats.hatched} dragons hatched</div>
      <div class="meta">${g.s.stats.collected.toLocaleString()} resources collected</div></div>
    </div>
    <button class="btn wide ghost" data-act="reset">Reset island</button>
    <p class="sub" style="text-align:center;margin:14px 0 0;font-size:11px;opacity:.6">Dragon Tales · alpha ${APP_VERSION}</p>`;
}

// ---------------- settings ----------------

// Files the app is made of. Re-fetching them with cache:'reload' updates the browser's
// stored copies, so the reload that follows actually picks up the new build.
const SHELL_FILES = [
  'index.html', 'version.json',
  'css/base.css', 'css/hud.css', 'css/shop.css', 'css/cave.css', 'css/book.css',
  'js/main.js', 'js/ui.js', 'js/state.js', 'js/render.js', 'js/grid.js',
  'js/config.js', 'js/assets.js', 'js/dragonanim.js', 'js/shop.js', 'js/cave.js',
  'js/book.js',
];

let updateInfo = null; // { latest, checkedAt }

async function fetchVersion() {
  try {
    const r = await fetch('version.json?cb=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    return j.version || null;
  } catch (e) {
    return null;
  }
}

async function checkForUpdate(announce) {
  const latest = await fetchVersion();
  updateInfo = { latest, checkedAt: Date.now() };
  if (sheetState && sheetState.kind === 'settings') renderSheet();
  if (announce && latest && latest !== APP_VERSION) {
    // A newer build is deployed. If this copy is behind, replace it silently instead of
    // nagging — a stale cached document is the usual reason the app looks out of date.
    if (isNewer(latest, APP_VERSION) && autoReload()) return latest;
    toast(`Version ${latest} is available — Settings → Reload`);
  }
  return latest;
}

// numeric x.y.z comparison, so a rollback (server older than the running copy) never
// triggers a reload loop
function isNewer(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}

// at most one automatic reload per minute, so a bad version.json cannot trap the player
// in a reload loop
function autoReload() {
  try {
    const KEY = 'dt.autoreload';
    // the boot script in index.html uses its own stamp; honour it so one stale copy
    // never triggers two navigations in a row
    const last = Math.max(
      Number(sessionStorage.getItem(KEY) || 0),
      Number(sessionStorage.getItem('dt.selfheal') || 0)
    );
    if (Date.now() - last < 60000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch (e) {
    return false;
  }
  reloadLatest(null);
  return true;
}

async function reloadLatest(btn) {
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Fetching the latest files…';
  }
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    await Promise.all(SHELL_FILES.map((f) => fetch(f, { cache: 'reload' }).catch(() => null)));
  } catch (e) {
    // reload anyway — worst case nothing changed
  }
  // a fresh URL guarantees the HTML itself is re-requested rather than reused
  const url = new URL(location.href);
  url.searchParams.set('v', Date.now().toString(36));
  location.replace(url.toString());
}

function settingsHTML() {
  const latest = updateInfo && updateInfo.latest;
  const stale = !!(latest && latest !== APP_VERSION);
  const status = !latest
    ? { title: 'Version check', meta: 'Could not reach the server' }
    : stale
      ? { title: `Version ${latest} is available`, meta: `You are running ${APP_VERSION}` }
      : { title: 'Up to date', meta: `Server has ${latest}` };

  return `<h2>Settings</h2>
    <p class="sub">Dragon Tales alpha ${APP_VERSION} · built ${BUILD_DATE}</p>

    <button class="btn wide" data-act="reload">Reload latest version</button>
    <p class="sub" style="margin:8px 0 16px">Re-downloads the game and restarts it. Use this if the
      app still looks like an older version after an update.</p>

    <div class="row">
      <div class="grow">
        <div class="name">${status.title}</div>
        <div class="meta">${status.meta}</div>
      </div>
      <button class="btn ghost" data-act="checkupdate">Check</button>
    </div>

    <div class="row">
      <div class="grow">
        <div class="name">Reset island</div>
        <div class="meta">Erases all progress and starts over.</div>
      </div>
      <button class="btn ghost" data-act="reset">Reset</button>
    </div>

    <p class="sub" style="text-align:center;margin:14px 0 0;font-size:11px;opacity:.6">
      No ads · no purchases · <a href="https://github.com/Coleslaw510/dragon-tales" style="color:inherit">source</a>
    </p>`;
}

// ---------------- sheet interactions ----------------

function onSheetClick(e) {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const g = app.game;
  const act = t.dataset.act;

  if (act === 'collect') {
    const b = g.building(sheetState.id);
    const got = g.collect(b);
    if (got) toast(`+${got.amount} ${got.res}`, got.res === 'coins' ? 'art/icon_coin.webp' : 'art/icon_food.webp');
    renderSheet();
    return;
  }

  if (act === 'reload') {
    reloadLatest(t);
    return;
  }

  if (act === 'checkupdate') {
    t.disabled = true;
    t.textContent = '…';
    checkForUpdate(false).then((latest) => {
      if (!latest) toast('Could not reach the server');
      else if (latest === APP_VERSION) toast(`You are on the latest version (${APP_VERSION})`);
      else toast(`Version ${latest} is available — tap Reload latest version`);
    });
    return;
  }

  if (act === 'opendragon') {
    sheetState = { kind: 'dragon', id: Number(t.dataset.id), from: { kind: sheetState.kind, id: sheetState.id } };
    renderSheet();
    return;
  }

  if (act === 'filterbook') {
    const key = t.dataset.el;
    bookFilter = bookFilter === key ? null : key;
    renderSheet();
    return;
  }

  if (act === 'backtohabitat') {
    goBack();
    return;
  }

  if (act === 'sell') {
    const d = g.dragon(Number(t.dataset.id));
    const sp = SPECIES[d.species];
    if (!confirm(`Sell your ${sp.name} (level ${d.level})? You get coins back.`)) return;
    const r = g.sellDragon(d);
    if (!r.ok) { toast('That is your last dragon — keep it', `art/${sp.sprite}.webp`); return; }
    toast(`+${r.refund} coins`, 'art/icon_coin.webp');
    syncHUD();
    goBack();
    return;
  }

  if (act === 'feed') {
    const d = g.dragon(Number(t.dataset.id));
    const r = g.feed(d);
    if (!r.ok) toast('Not enough food', 'art/icon_food.webp');
    else if (r.leveled) toast(`${SPECIES[d.species].short} reached level ${d.level}!`);
    renderSheet();
    return;
  }

  if (act === 'plant') {
    const b = g.building(sheetState.id);
    const r = g.plantCrop(b, t.dataset.crop);
    if (!r.ok) toast(r.reason === 'coins' ? 'Not enough coins for that seed' : 'That plot is busy');
    else toast(`${r.crop.name} planted · ${formatTime(r.crop.growMs)}`, 'art/icon_food.webp');
    syncHUD();
    renderSheet();
    return;
  }

  if (act === 'harvestcrop') {
    const b = g.building(Number(t.dataset.id) || sheetState.id);
    const got = g.harvestCrop(b);
    if (got) {
      app.popupAt?.(b, `+${got.food}`, '#e8ffb0');
      toast(`+${got.food} food`, 'art/icon_food.webp');
      syncHUD();
    }
    renderSheet();
    return;
  }

  if (act === 'speedcrop') {
    const b = g.building(Number(t.dataset.id) || sheetState.id);
    if (!g.speedUpCrop(b)) toast('Not enough gems');
    syncHUD();
    renderSheet();
    return;
  }

  if (act === 'closesheet') {
    closeSheet();
    return;
  }

  if (act === 'hatch') {
    // a ready egg opens the habitat picker rather than dropping into the first free habitat
    sheetState = { kind: 'hatchpick', id: sheetState.id, egg: Number(t.dataset.egg) };
    renderSheet();
    return;
  }

  if (act === 'place') {
    const d = g.hatchEgg(sheetState.id, Number(t.dataset.egg), Number(t.dataset.home));
    if (!d) {
      toast('That habitat has no room for it');
      renderSheet();
      return;
    }
    toast(`${SPECIES[d.species].name} hatched!`, `art/${SPECIES[d.species].sprite}.webp`);
    sheetState = { kind: 'hatchery', id: sheetState.id };
    renderSheet();
    return;
  }

  if (act === 'goshop') {
    closeSheet();
    openShop('habitats');
    return;
  }

  if (act === 'egg') {
    sheetState = { kind: 'rush', id: sheetState.id, egg: Number(t.dataset.egg) };
    renderSheet();
    return;
  }

  if (act === 'rush') {
    g.rushEgg(sheetState.id, Number(t.dataset.egg));
    sheetState = { kind: 'hatchery', id: sheetState.id };
    renderSheet();
    return;
  }

  if (act === 'backhatch') {
    sheetState = { kind: 'hatchery', id: sheetState.id };
    renderSheet();
    return;
  }

  if (act === 'openshop') {
    closeSheet();
    openShop('eggs');
    return;
  }

  if (act === 'reset') {
    if (confirm('Start the island over? This erases your progress.')) g.reset();
    return;
  }
}

// ---------------- live timers ----------------

function liveUpdate() {
  if (!sheetState) return;
  document.querySelectorAll('[data-until]').forEach((n) => {
    const until = Number(n.dataset.until);
    const left = until - Date.now();
    n.textContent = formatTime(left);
    if (left <= 0) renderSheet();
  });
}

export function openBuildingSheet(b) {
  const def = BUILDINGS[b.type];
  // the mountain is the place dragons breed; everything else opens its own sheet
  if (def.kind === 'breeding') {
    closeDock();
    closeSheet();
    openCave();
    return;
  }
  openSheet(def.kind === 'hatchery' ? 'hatchery' : 'building', b.id);
}

// ---------------- habitat dock ----------------
// Tapping a habitat does not open a screen. A strip along the bottom shows the dragons
// living there, the same circular portraits as the reference, plus collect and close, so
// the island stays visible while you look at it.

let dockId = null;

export function dockOpen() {
  return dockId != null;
}

export function openHabitatDock(b) {
  dockId = b.id;
  renderDock();
  el.habDock.classList.remove('hidden');
  document.querySelector('.hud-bottom').classList.add('hidden');
}

export function closeDock() {
  if (dockId == null) return;
  dockId = null;
  el.habDock.classList.add('hidden');
  el.habDock.innerHTML = '';
  document.querySelector('.hud-bottom').classList.remove('hidden');
}

function renderDock() {
  const g = app.game;
  const b = dockId != null ? g.building(dockId) : null;
  if (!b) { closeDock(); return; }
  const def = BUILDINGS[b.type];
  const ds = g.dragonsIn(b.id);
  const stored = Math.floor(b.stored);
  const rate = g.buildingRate(b);

  const slots = [];
  for (let i = 0; i < def.capacity; i++) {
    const d = ds[i];
    if (!d) { slots.push('<span class="dock-slot" aria-hidden="true"></span>'); continue; }
    const sp = SPECIES[d.species];
    slots.push(`<button class="portrait dock-p" data-act="opendragon" data-id="${d.id}" aria-label="${sp.name}, level ${d.level}">
      <img src="${portraitURL(d.species)}" alt=""><span class="lv">${d.level}</span></button>`);
  }

  el.habDock.innerHTML = `<div class="dock-row">
      <div class="dock-info">
        <div class="dock-name">${def.name}</div>
        <div class="dock-rate">${rate > 0 ? `${rate.toFixed(1)}/sec · fills to ${Math.round(g.buildingCap(b))}` : 'No dragon living here'}</div>
      </div>
      <div class="dock-slots">${slots.join('')}</div>
      <button class="btn dock-collect" data-act="dockcollect" ${stored < 1 ? 'disabled' : ''}>
        <img src="art/icon_coin.webp" alt=""><span>${stored}</span>
      </button>
      ${closeBtn('dock-x', 'dockclose')}
    </div>`;
}

// coins tick up continuously; update the number in place instead of re-rendering, which
// would swallow a tap that is in progress
function refreshDock() {
  if (dockId == null) return;
  const b = app.game.building(dockId);
  if (!b) { closeDock(); return; }
  const btn = el.habDock.querySelector('.dock-collect');
  if (!btn) return;
  const stored = Math.floor(b.stored);
  const val = btn.querySelector('span');
  if (val) val.textContent = String(stored);
  btn.disabled = stored < 1;
}

function onDockClick(e) {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;
  const g = app.game;

  if (act === 'dockclose') { closeDock(); return; }

  if (act === 'dockcollect') {
    const b = g.building(dockId);
    const got = b ? g.collect(b) : null;
    if (got) toast(`+${got.amount} ${got.res}`, 'art/icon_coin.webp');
    syncHUD();
    refreshDock();
    return;
  }

  if (act === 'opendragon') {
    sheetState = { kind: 'dragon', id: Number(t.dataset.id), from: { kind: 'dock' } };
    presentSheet();
  }
}
