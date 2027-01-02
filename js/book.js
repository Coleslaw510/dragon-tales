// The Dragon Book: one page per species, in a painted spread.
//
// Three views share the same window:
//   grid  — every dragon in SPECIES, unlocked ones lit and missing ones silhouetted
//   gaps  — an 8 x 8 element-pair matrix, for finding combinations that do not exist yet
//   card  — a compact detail panel over the spread, opened by tapping a card
//
// "Unlocked" means discovered: the player has had that species at some point (a dragon on
// the island, an egg in a nest, or one they have since sold). state.js owns that list; this
// module only reads it.
//
// The window is one painted 16:9 image, so every position here is a percentage of it: the
// pages, the ribbon and the painted X are all measured from art/ui/book_window.webp.

import { SPECIES, speciesListForElements, rarityTag } from './config.js';
import { ELEMENT_ORDER, elementRibbon } from './shop.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const STATUS = [
  { key: 'all', label: 'All' },
  { key: 'owned', label: 'Owned' },
  { key: 'missing', label: 'Missing' },
];

let app = null;
let root = null;
let hooks = {}; // { openDragonCard(dragonId) } from ui.js
let open = false;
let isGaps = false;
let status = 'all';
let el = null; // element filter, or null for everything
let detail = null; // species key shown in the card panel
let pair = null; // [a, b] cell selected in the gaps view

const $ = (sel) => root && root.querySelector(sel);

export function initBook(context, callbacks = {}) {
  app = context;
  hooks = callbacks;
  root = document.getElementById('book');
  if (!root) return;
  root.addEventListener('click', onClick);
  window.addEventListener('resize', () => {
    if (open) sizeCards();
  });
}

export function openBook() {
  if (!root) return;
  open = true;
  detail = null;
  pair = null;
  isGaps = false; // the matrix is a dev view; the book always opens on the cards
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');
  document.body.classList.add('booking');
  requestAnimationFrame(() => root.classList.add('open'));
  render();
}

export function closeBook() {
  if (!root) return;
  open = false;
  detail = null;
  root.classList.remove('open');
  root.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('booking');
  setTimeout(() => {
    if (!open) {
      root.classList.add('hidden');
      root.innerHTML = '';
    }
  }, 220);
}

export function bookOpen() {
  return open;
}

// ---------------- data ----------------

function unlockedSet() {
  return new Set((app.game.s.discovered || []).filter((k) => SPECIES[k]));
}

function shownKeys() {
  const have = unlockedSet();
  let keys = Object.keys(SPECIES);
  if (el) keys = keys.filter((k) => SPECIES[k].elements.includes(el));
  if (status === 'owned') keys = keys.filter((k) => have.has(k));
  if (status === 'missing') keys = keys.filter((k) => !have.has(k));
  return keys;
}

// how many dragons sit on exactly this pair of elements (a base dragon for a single element)
function pairList(a, b) {
  return speciesListForElements(a === b ? [a] : [a, b]);
}

function ownedCount(species) {
  return app.game.s.dragons.filter((d) => d.species === species).length;
}

// ---------------- markup ----------------

export function bookHTML() {
  const have = unlockedSet();
  const total = Object.keys(SPECIES).length;
  return `<div class="bk-scrim"></div>
  <div class="bk-window">
    <img class="bk-frame" src="art/ui/book_window.webp" alt="">
    <div class="bk-title">Dragon Book</div>
    <button class="bk-x" data-act="bkclose" aria-label="Close the book"></button>
    <div class="bk-body">
      ${isGaps ? gapsHTML(have) : gridHTML(have, total)}
    </div>
    ${detail ? cardHTML(detail) : ''}
  </div>`;
}

function gridHTML(have, total) {
  const keys = shownKeys();
  const cards = keys.map((k) => cardTile(k, have.has(k))).join('');
  const empty = keys.length
    ? ''
    : `<p class="bk-none">${status === 'owned'
        ? 'Nothing owned on this shelf yet.'
        : status === 'missing'
          ? 'Every dragon here is already in your book.'
          : 'No dragons on this shelf yet.'}</p>`;
  return `<div class="bk-top">
      <div class="bk-progress">
        <div class="bk-track"><img src="art/ui/book_progress_track.webp" alt="">
          <span class="bk-recess"><i class="bk-fill"
            style="width:${((have.size / total) * 100).toFixed(1)}%"></i></span>
          <b class="bk-count">${have.size} / ${total}</b>
        </div>
      </div>
      <div class="bk-chips" role="group" aria-label="Filter by ownership">
        ${STATUS.map(
          (s) => `<button class="bk-chip ${status === s.key ? 'on' : ''}" data-act="bkstatus"
            data-status="${s.key}" aria-pressed="${status === s.key}">${s.label}</button>`
        ).join('')}
      </div>
      <button class="bk-gaps-btn ${isGaps ? 'on' : ''}" data-act="bkgaps"
        aria-pressed="${isGaps}">${isGaps ? 'Back to cards' : 'Gaps'}</button>
    </div>
    <div class="bk-elrow">${elementRibbon(el, { act: 'bkel', cls: 'bk' })}</div>
    <div class="bk-scroll"><div class="bk-grid">${cards}</div>${empty}</div>`;
}

function cardTile(key, unlocked) {
  const sp = SPECIES[key];
  const els = sp.elements
    .map((e) => `<img class="bk-el" src="art/ui/element_${e}.webp" alt="${cap(e)}">`)
    .join('');
  return `<button class="bk-card ${unlocked ? 'on' : 'off'}" data-sp="${key}"
      aria-label="${unlocked ? sp.name : 'Undiscovered dragon'}">
    <img class="bk-card-frame" src="art/ui/book_card_${unlocked ? 'unlocked' : 'locked'}.webp" alt="">
    <img class="bk-sprite ${unlocked ? '' : 'sil'}" src="art/${sp.sprite}.webp" alt="">
    <span class="bk-els">${els}</span>
    ${unlocked ? `<span class="bk-rar">${rarityTag(sp.rarity)}</span>` : ''}
    <span class="bk-name">${unlocked ? sp.short : '???'}</span>
    ${unlocked ? '<img class="bk-badge" src="art/ui/book_check.webp" alt="">' : ''}
  </button>`;
}

// 8 x 8 element pairs. The diagonal is the base dragons; off it are the combinations, and a
// zero off the diagonal is a pair the game cannot make yet — the reason this view exists.
function gapsHTML(have) {
  const n = ELEMENT_ORDER.length;
  // the first column is the row header, so the top row starts with an empty corner cell
  const head = '<div class="bk-mx-corner"></div>' + ELEMENT_ORDER.map(
    (e) => `<div class="bk-mx-head"><img src="art/ui/element_${e}.webp" alt="${cap(e)}" title="${cap(e)}"></div>`
  ).join('');
  let rows = '';
  // the matrix is symmetric, so the headline counts each pair once: the diagonal plus the
  // upper triangle, which is every pair the game could ever have
  let gaps = 0;
  let filled = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      if (pairList(ELEMENT_ORDER[i], ELEMENT_ORDER[j]).length) filled++;
      else gaps++;
    }
  }
  for (let i = 0; i < n; i++) {
    const a = ELEMENT_ORDER[i];
    rows += `<div class="bk-mx-head row"><img src="art/ui/element_${a}.webp" alt="${cap(a)}" title="${cap(a)}"></div>`;
    for (let j = 0; j < n; j++) {
      const b = ELEMENT_ORDER[j];
      const list = pairList(a, b);
      const count = list.length;
      const isGap = count === 0;
      const on = pair && pair[0] === a && pair[1] === b;
      rows += `<button class="bk-cell ${isGap ? 'zero' : 'has'} ${on ? 'sel' : ''}"
        data-a="${a}" data-b="${b}" ${isGap ? 'disabled' : ''}
        aria-label="${cap(a)} and ${cap(b)}: ${count}">${isGap ? '·' : count}</button>`;
    }
  }
  const list = pair ? pairList(pair[0], pair[1]) : [];
  const panel = pair
    ? `<div class="bk-pair-list">
        <b>${cap(pair[0])} + ${cap(pair[1])}</b>
        <span>${list.map((k) => (have.has(k) ? SPECIES[k].short : '???')).join(', ') || 'nothing yet'}</span>
      </div>`
    : `<div class="bk-pair-list hint"><b>Tap a numbered cell</b><span>to see which dragons join those elements</span></div>`;
  return `<div class="bk-top">
      <div class="bk-gapstats">
        <span class="bk-gapstat"><b>${gaps}</b> empty pairs</span>
        <span class="bk-gapstat"><b>${filled}</b> pairs with a dragon</span>
        <span class="bk-gapstat"><b>${Object.keys(SPECIES).length}</b> dragons</span>
      </div>
      <button class="bk-gaps-btn on" data-act="bkgaps" aria-pressed="true">Back to cards</button>
    </div>
    <div class="bk-matrix-wrap">
      <div class="bk-matrix" style="--n:${n}">${head}${rows}</div>
      ${panel}
    </div>`;
}

function cardHTML(key) {
  const sp = SPECIES[key];
  const unlocked = unlockedSet().has(key);
  const els = sp.elements
    .map((e) => `<img class="bk-el big" src="art/ui/element_${e}.webp" alt="${cap(e)}">`)
    .join('');
  const mine = ownedCount(key);
  const body = unlocked
    ? `<div class="bk-d-stats">
        <span><b>${sp.base.hp}</b> health</span>
        <span><b>${sp.base.dmg}</b> damage</span>
        <span><b>${sp.base.spd}</b> speed</span>
      </div>
      <p class="bk-d-note">${mine ? `${mine} on your island` : 'Not on the island right now'} · ${
        sp.hybrid ? 'bred, never sold' : 'sold as an egg in the shop'
      }</p>
      ${mine ? `<button class="bk-btn" data-act="bkopen" data-sp="${key}">Open its card</button>` : ''}`
    : `<p class="bk-d-note">Breed or hatch to unlock. It belongs to ${sp.elements
        .map(cap)
        .join(' and ')}.</p>`;
  return `<div class="bk-detail" role="dialog" aria-label="${unlocked ? sp.name : 'Undiscovered dragon'}">
    <div class="bk-d-panel">
      <button class="bk-d-x" data-act="bkdetail" aria-label="Close"></button>
      <img class="bk-d-sprite ${unlocked ? '' : 'sil'}" src="art/${sp.sprite}.webp" alt="">
      <div class="bk-d-body">
        <h3>${unlocked ? sp.name : '???'}</h3>
        ${unlocked ? `<div class="bk-d-rar">${rarityTag(sp.rarity)}</div>` : ''}
        <div class="bk-d-els">${els}</div>
        ${body}
      </div>
    </div>
  </div>`;
}

// ---------------- behaviour ----------------

function onClick(e) {
  const t = e.target.closest('button, [data-act]');
  if (!t || !root.contains(t)) return;
  const act = t.dataset.act;

  if (act === 'bkclose' || (e.target.classList && e.target.classList.contains('bk-scrim'))) {
    closeBook();
    return;
  }
  if (act === 'bkel') {
    el = el === t.dataset.el ? null : t.dataset.el;
    render();
    return;
  }
  if (act === 'bkstatus') {
    status = t.dataset.status;
    render();
    return;
  }
  if (act === 'bkgaps') {
    isGaps = !isGaps;
    pair = null;
    detail = null;
    render();
    return;
  }
  if (act === 'bkdetail') {
    detail = null;
    render();
    return;
  }
  if (act === 'bkopen') {
    const mine = app.game.s.dragons.find((d) => d.species === t.dataset.sp);
    if (mine && hooks.openDragonCard) {
      closeBook();
      hooks.openDragonCard(mine.id);
    }
    return;
  }
  if (t.dataset.sp) {
    detail = t.dataset.sp;
    render();
    return;
  }
  if (t.dataset.a) {
    pair = [t.dataset.a, t.dataset.b];
    render();
  }
}

function render() {
  if (!open) return;
  root.innerHTML = bookHTML();
  root.classList.toggle('gaps', isGaps);
  sizeCards();
}

// card text has to scale with the card, and the card is whatever the grid leaves it — measure
// once after paint instead of guessing with vw/vh, which both lie in a 16:9 panel
function sizeCards() {
  const grid = $('.bk-grid');
  if (!grid) return;
  const card = grid.querySelector('.bk-card');
  if (!card) return;
  const w = card.getBoundingClientRect().width;
  if (w) root.style.setProperty('--bkc', w.toFixed(1) + 'px');
}
