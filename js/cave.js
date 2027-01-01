// The Breeding Mountain, played as a scene instead of a form.
//
// Two parents stand on the stone circles at the cave mouth, a heart fills as you pick
// them, and the egg you would get is listed — with both of the pair's elements — before
// you commit. Nothing here is a slot machine: the pair decides the result and the game
// says so up front.
//
// Breeding is its own wait, separate from hatching. Once the pair is committed the two
// parents stay on the pedestals and the egg grows in the mountain mouth with a countdown
// running off `finishAt` — an absolute timestamp, so closing the game does not pause it.
// When it is ready the egg waits there until it is sent to a hatchery nest, and only then
// does the shorter hatch timer begin.
//
// Art is the set supplied for this screen: art/ui/cave_bg, plate, row_plain, row_gold,
// btn_gold/blue/green/purple, pill, heart_empty/half/full, heart_medal, heart_swap.

import { SPECIES, combineSpeciesList, rarityTag } from './config.js';
import { portraitURL } from './assets.js';
import { elChips, closeBtn } from './ui.js';

const $ = (s) => document.querySelector(s);

let app = null;
let root = null;
let modal = null;
let ticker = null;

const S = {
  open: false,
  sel: [null, null],   // dragon ids, [parent 1, parent 2]
  view: 'cave',        // cave | pick | outcomes | detail
  side: 0,             // which parent the picker is filling
  detail: null,        // species key shown in the detail view
  detailFrom: 'outcomes',
};

const game = () => app.game;
const sp = (k) => SPECIES[k];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- markup

const SCENE = `
  <div class="cave-stage">
    <img class="cave-bg" src="art/ui/cave_bg.webp" alt="" draggable="false" />
    <div class="cave-ped p1"><img alt="" draggable="false" /></div>
    <div class="cave-ped p2"><img alt="" draggable="false" /></div>
    <button class="cave-tag t1" data-act="pick" data-side="0"></button>
    <button class="cave-tag t2" data-act="pick" data-side="1"></button>
    <p class="cave-hint">Pick two dragons — the pair decides the egg.</p>
    <button class="cave-swap hidden" data-act="swap" aria-label="Swap parents">
      <img src="art/ui/heart_swap.webp" alt="" />
    </button>
    <img class="cave-heart" src="art/ui/heart_empty.webp" alt="" />
    <div class="cave-egg hidden" data-act="egg">
      <img class="egg" alt="" />
      <span class="cave-egg-t"><img src="art/ui/pill.webp" alt="" /><b></b></span>
    </div>
  </div>
  <div class="cave-top">
    <div class="cave-title"><img src="art/ui/plate.webp" alt="" /><b>Breeding Mountain</b></div>
    ${closeBtn('cave-x', 'close')}
  </div>
  <div class="cave-actions">
    <button class="cave-btn gold" data-act="breed"><span>Breed</span></button>
    <button class="cave-btn blue" data-act="outcomes">
      <img class="ico" src="art/ui/heart_medal.webp" alt="" /><span>Possible outcomes</span>
    </button>
  </div>
`;

export function initCave(context) {
  app = context;
  root = document.getElementById('cave');
  root.innerHTML = SCENE;
  modal = document.createElement('div');
  modal.className = 'cave-modal hidden';
  modal.id = 'caveModal';
  root.appendChild(modal);
  root.addEventListener('click', onClick);
  ticker = setInterval(() => { if (S.open) tick(); }, 400);
}

export const caveOpen = () => S.open;
export const caveDebug = () => ({ ...S, sel: [...S.sel] });

export function openCave() {
  if (!root) return;
  const g = game();
  // forget selections that no longer exist (sold, or the save changed under us)
  for (let i = 0; i < 2; i++) if (S.sel[i] && !g.dragon(S.sel[i])) S.sel[i] = null;
  if (S.sel[0] && S.sel[0] === S.sel[1]) S.sel[1] = null;
  S.open = true;
  S.view = 'cave';
  root.classList.remove('hidden');
  root.classList.add('open');
  modal.classList.add('hidden');
  render();
}

export function closeCave() {
  if (!root) return;
  S.open = false;
  S.view = 'cave';
  root.classList.add('hidden');
  root.classList.remove('open');
  modal.classList.add('hidden');
}

// ---------------------------------------------------------------- state

function dragons() {
  return game().s.dragons;
}

function pair() {
  const g = game();
  const a = g.dragon(S.sel[0]);
  const b = g.dragon(S.sel[1]);
  return a && b ? [a, b] : null;
}

// what the mountain is holding right now, or null
function breedNow() {
  const b = game().breeding();
  if (!b) return null;
  const spc = sp(b.species);
  const left = Math.max(0, b.finishAt - Date.now());
  return { ...b, spc, left, ready: left <= 0 };
}

// ---------------------------------------------------------------- render

function tagHTML(side) {
  const g = game();
  const d = g.dragon(S.sel[side]);
  if (!d) {
    return `<span class="tag-add">+</span>
      <span class="tag-col"><b>Parent ${side + 1}</b><i>Tap to choose</i></span>`;
  }
  const s = sp(d.species);
  return `<img class="tag-pic" src="${portraitURL(d.species)}" alt="" />
    <span class="tag-col"><b>${s.short}</b><i>Level ${d.level}</i></span>`;
}

function render() {
  if (!S.open) return;
  const g = game();
  // while the mountain is working, the two parents stay where they went in
  const br = breedNow();
  if (br) S.sel = [br.parents[0], br.parents[1]];

  // dragons on the pedestals
  for (let i = 0; i < 2; i++) {
    const d = g.dragon(S.sel[i]);
    const node = root.querySelector(`.cave-ped.p${i + 1}`);
    const img = node.querySelector('img');
    const src = d ? `art/${sp(d.species).sprite}.webp` : '';
    if ((img.dataset.src || '') !== src) {
      img.dataset.src = src;
      if (src) img.src = src;
      else img.removeAttribute('src');
    }
    node.classList.toggle('on', !!d);
    // the left dragon faces right, into the middle of the scene
    node.classList.toggle('mirror', i === 0);
  }

  // tags
  for (let i = 0; i < 2; i++) {
    const tag = root.querySelector(`.cave-tag.t${i + 1}`);
    tag.innerHTML = tagHTML(i);
    tag.classList.toggle('filled', !!g.dragon(S.sel[i]));
  }

  // heart meter: empty, half, full
  const picked = S.sel.filter(Boolean).length;
  const heart = root.querySelector('.cave-heart');
  const want = picked === 2 ? 'heart_full' : picked === 1 ? 'heart_half' : 'heart_empty';
  const hsrc = `art/ui/${want}.webp`;
  if (heart.dataset.src !== hsrc) {
    heart.dataset.src = hsrc;
    heart.src = hsrc;
    heart.classList.remove('pop');
    void heart.offsetWidth;
    heart.classList.add('pop');
  }

  root.querySelector('.cave-swap').classList.toggle('hidden', picked < 2);

  tick();
}

// the bits that change on a timer rather than on a tap
function tick() {
  const g = game();
  const br = breedNow();
  const strip = root.querySelector('.cave-egg');
  const gold = root.querySelector('.cave-btn.gold');
  const blue = root.querySelector('.cave-btn.blue');
  const goldTxt = gold.querySelector('span');
  const blueTxt = blue.querySelector('span');
  const blueIco = blue.querySelector('img');
  const hint = root.querySelector('.cave-hint');
  const hatchery = g.hatchery();
  const nestFree = hatchery ? g.freeNests(hatchery).length > 0 : false;
  const p = pair();
  const combo = p ? g.breedResult(p[0], p[1]) : null;

  // the egg in the mountain mouth, with its own countdown
  if (!br) {
    strip.classList.add('hidden');
  } else {
    strip.classList.remove('hidden');
    const img = strip.querySelector('img.egg');
    const src = `art/${br.spc.egg}.webp`;
    if (img.dataset.src !== src) { img.dataset.src = src; img.src = src; }
    strip.classList.toggle('ready', br.ready);
    strip.querySelector('.cave-egg-t b').textContent = br.ready ? 'Ready' : fmtLeft(br.left);
  }

  // the two buttons follow the mountain's state: idle -> waiting -> ready
  if (br && br.ready) {
    gold.disabled = !nestFree;
    goldTxt.textContent = nestFree ? 'Send to Hatchery' : 'Nests full';
    blue.disabled = false;
    blue.dataset.act = 'openhatch';
    blueTxt.textContent = 'Open Hatchery';
    blueIco.src = 'art/ui/heart_medal.webp';
    hint.textContent = nestFree
      ? `Your ${br.spc.name} is ready. A nest starts its ${Math.round(br.spc.hatchMs / 1000)}s hatch timer.`
      : `Your ${br.spc.name} is ready, but every nest is full. Hatch or move one on first.`;
    return;
  }
  if (br) {
    gold.disabled = true;
    goldTxt.textContent = `Breeding · ${fmtLeft(br.left)}`;
    const cost = g.rushBreedCost();
    blue.disabled = g.gems < cost;
    blue.dataset.act = 'rushbreed';
    blueTxt.textContent = `Speed up · ${cost} gems`;
    blueIco.src = 'art/icon_gem.webp';
    hint.textContent = `${br.spc.name} is on the way — the pair decided it, nothing was rolled.`;
    return;
  }

  gold.disabled = !hatchery || !p || !combo;
  goldTxt.textContent = !hatchery
    ? 'No hatchery'
    : !p
      ? 'Breed'
      : !combo
        ? 'No match'
        : `Breed · ${SPECIES[combo].short} · ${fmtLeft(SPECIES[combo].breedMs)}`;
  blue.disabled = !p;
  blue.dataset.act = 'outcomes';
  blueTxt.textContent = 'Possible outcomes';
  blueIco.src = 'art/ui/heart_medal.webp';
  hint.textContent = !p
    ? 'Pick two dragons — the pair decides the egg.'
    : combo
      ? `These two lay a ${SPECIES[combo].name} in ${fmtLeft(SPECIES[combo].breedMs)}.`
      : 'No dragon combines these elements yet.';
}

function fmtLeft(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- views

function panel(title, body, sub = '') {
  modal.innerHTML = `<div class="cave-panel">
      <div class="cave-panel-head"><img class="plate" src="art/ui/plate.webp" alt="" /><b>${title}</b></div>
      ${sub ? `<p class="cave-panel-sub">${sub}</p>` : ''}
      <div class="cave-panel-body">${body}</div>
    </div>`;
  modal.classList.remove('hidden');
  S.view = 'modal';
}

function pickHTML() {
  const g = game();
  const other = S.sel[S.side === 0 ? 1 : 0];
  const rows = dragons().map((d) => {
    const s = sp(d.species);
    const chosen = S.sel[S.side] === d.id;
    const taken = d.id === other;
    return `<button class="cave-row ${chosen ? 'sel' : ''} ${taken ? 'taken' : ''}"
        data-act="choose" data-id="${d.id}" ${taken ? 'disabled' : ''}>
        <span class="row-pic"><img src="${portraitURL(d.species)}" alt="" /></span>
        <span class="row-txt"><b>${s.name}</b><i>Level ${d.level}${taken ? ' · other parent' : ''}</i></span>
        <span class="row-tags">${elChips(s)}</span>
      </button>`;
  }).join('');
  return `<div class="cave-rows">${rows}</div>`;
}

function outcomeCard(o) {
  const s = sp(o.species);
  return `<button class="cave-outcome ${o.yours ? 'yours' : ''}" data-act="detail" data-species="${o.species}">
      <span class="oc-pic"><img src="art/${s.sprite}.webp" alt="" /></span>
      <span class="oc-txt">
        <b>${s.name}</b>
        <span class="row-tags">${elChips(s)}</span>
      </span>
      ${rarityTag(s.rarity)}
      <span class="oc-flag">${o.yours ? 'Your egg' : 'Possible'}</span>
    </button>`;
}

function outcomesHTML() {
  const p = pair();
  if (!p) return `<div class="cave-empty">Pick both parents to see what they lay.</div>`;
  const list = game().breedingOutcomes(p[0], p[1]);
  if (!list.length) return noComboHTML(p[0], p[1]);
  // two dragons can share one pair (ice cube and slushie are both ice + water); say so
  // rather than let the second one look unreachable
  const all = combineSpeciesList(p[0].species, p[1].species);
  const names = all.map((k) => SPECIES[k].short);
  const shared = all.length > 1
    ? `<p class="cave-note">${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}
      ${names.length === 2 ? 'are both' : 'are all'}
      ${SPECIES[list[0].species].elements.map(cap).join(' + ')}. The pair gives them in order,
      so you get the first one you do not own yet.</p>`
    : '';
  return `<div class="cave-outcomes">${list.map(outcomeCard).join('')}</div>
    <p class="cave-note">The egg is both parents' elements combined — the pair decides it,
    nothing is rolled, and breeding never lays a base dragon.</p>${shared}`;
}

// the honest answer when no dragon joins these two elements yet
function noComboHTML(a, b) {
  const els = [...new Set([...SPECIES[a.species].elements, ...SPECIES[b.species].elements])];
  const name = els.map((e) => e[0].toUpperCase() + e.slice(1)).join(' + ');
  return `<div class="cave-empty">
      <b>No ${name} dragon yet</b>
      <span>Breeding always lays the combination of both parents' elements, and nothing in
      the book joins ${name}. This pair waits until one is added — nothing is lost.</span>
    </div>`;
}

function detailHTML() {
  const s = sp(S.detail);
  const g = game();
  const lvl1 = { hp: Math.round(s.base.hp), dmg: Math.round(s.base.dmg), spd: Math.round(s.base.spd) };
  return `<div class="cave-detail">
      <img class="cd-pic" src="art/${s.sprite}.webp" alt="" />
      <div class="cd-txt">
        <h3>${s.name}</h3>
        <span class="row-tags">${rarityTag(s.rarity)}${elChips(s)}</span>
        <div class="cd-stats">
          <span><b>${lvl1.hp}</b>HP</span><span><b>${lvl1.dmg}</b>DMG</span><span><b>${lvl1.spd}</b>SPD</span>
        </div>
        <p class="cave-note">Level 1 stats. Feed a dragon to raise them.</p>
      </div>
    </div>`;
}

function showPick(side) {
  S.side = side;
  panel(`Parent ${side + 1}`, pickHTML(), 'Every dragon you own can breed.');
}

function showOutcomes() {
  panel('Possible outcomes', outcomesHTML());
}

function showDetail(species) {
  S.detail = species;
  S.view = 'detail';
  modal.innerHTML = `<div class="cave-panel small">
      <button class="cave-back" data-act="back" aria-label="Back">‹</button>
      <div class="cave-panel-body">${detailHTML()}</div>
    </div>`;
  modal.classList.remove('hidden');
}

// ---------------------------------------------------------------- events

function onClick(e) {
  const t = e.target.closest('[data-act]');
  if (!t) {
    if (e.target === modal) { modal.classList.add('hidden'); S.view = 'cave'; }
    return;
  }
  const act = t.dataset.act;
  const g = game();

  if (act === 'close') { closeCave(); return; }
  // the mountain holds one pairing at a time: while it is working, its two parents are in it
  if ((act === 'pick' || act === 'swap') && g.breeding()) {
    app.toast?.('The mountain is already at work');
    return;
  }
  if (act === 'pick') { showPick(Number(t.dataset.side)); return; }
  if (act === 'outcomes') { if (!pair()) { app.toast?.('Pick two dragons first'); return; } showOutcomes(); return; }
  if (act === 'rushbreed') {
    if (!g.rushBreed()) app.toast?.('Not enough gems');
    render();
    return;
  }
  if (act === 'openhatch') {
    const hatch = g.hatchery();
    closeCave();
    if (hatch) app.openHatchery?.(hatch);
    return;
  }
  if (act === 'back') {
    if (S.view === 'detail') { showOutcomes(); } else { modal.classList.add('hidden'); S.view = 'cave'; }
    return;
  }
  if (act === 'detail') { showDetail(t.dataset.species); return; }
  if (act === 'swap') {
    S.sel = [S.sel[1], S.sel[0]];
    render();
    return;
  }
  if (act === 'choose') {
    const id = Number(t.dataset.id);
    S.sel[S.side] = id;
    if (S.sel[0] === S.sel[1]) S.sel[S.side === 0 ? 1 : 0] = null;
    modal.classList.add('hidden');
    S.view = 'cave';
    render();
    // picking the first parent flows straight into the second
    if (!S.sel[0] || !S.sel[1]) {
      const next = S.sel[0] ? 1 : 0;
      setTimeout(() => { if (S.open && !S.sel[next]) showPick(next); }, 260);
    }
    return;
  }
  if (act === 'breed') {
    const br = breedNow();
    // the same button starts a breeding and then sends the finished egg on its way
    if (br) {
      if (!br.ready) return;
      const r = g.sendToHatchery();
      if (r.ok) {
        app.toast?.(`${sp(r.species).short} egg is in the hatchery · ${fmtLeft(sp(r.species).hatchMs)}`);
        S.sel = [null, null];
        render();
      } else if (r.reason === 'full') {
        app.toast?.('Every nest is full — hatch one first');
      }
      return;
    }
    const p = pair();
    if (!p) return;
    const r = g.breed(p[0].id, p[1].id);
    if (r.ok) {
      app.toast?.(`${sp(r.species).short} is on the way · ${fmtLeft(r.ms)}`);
      render();
    } else if (r.reason === 'busy') {
      app.toast?.('The mountain is already at work');
    } else if (r.reason === 'same') {
      app.toast?.('Pick two different dragons');
    } else if (r.reason === 'no-combo') {
      app.toast?.('No dragon combines those elements yet');
    } else if (r.reason === 'no-hatchery') {
      app.toast?.('Build a hatchery first');
    }
    return;
  }
  if (act === 'egg') {
    // the egg in the mountain mouth: nudge it along, or send it to a nest once it is done
    const br = breedNow();
    if (!br) return;
    if (!br.ready) { app.toast?.(`Still ${fmtLeft(br.left)}`); return; }
    const r = g.sendToHatchery();
    if (r.ok) {
      app.toast?.(`${sp(r.species).short} egg is in the hatchery · ${fmtLeft(sp(r.species).hatchMs)}`);
      S.sel = [null, null];
      render();
    } else if (r.reason === 'full') {
      app.toast?.('Every nest is full — hatch one first');
    }
  }
}
