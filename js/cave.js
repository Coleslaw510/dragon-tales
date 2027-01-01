// The Breeding Mountain, played as a scene instead of a form.
//
// Two parents stand on the stone circles at the cave mouth, a heart fills as you pick
// them, and the egg you would get is listed — with both of the pair's elements — before
// you commit. Nothing here is a slot machine: the pair decides the result and the game
// says so up front.
//
// Art is the set supplied for this screen: art/ui/cave_bg, plate, row_plain, row_gold,
// btn_gold/blue/green/purple, pill, heart_empty/half/full, heart_medal, heart_swap.

import { SPECIES, combineSpeciesList } from './config.js';
import { elChips } from './ui.js';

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
    <button class="cave-x" data-act="close" aria-label="Close">✕</button>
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

function eggInNest() {
  const g = game();
  const hatch = g.hatchery();
  if (!hatch || !hatch.eggs) return null;
  return hatch.eggs.find((e) => e.id === g.s.lastEgg) || null;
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
  return `<img class="tag-pic" src="art/ui/${s.portrait}.webp" alt="" />
    <span class="tag-col"><b>${s.short}</b><i>Level ${d.level}</i></span>`;
}

function render() {
  if (!S.open) return;
  const g = game();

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

  // actions
  const hatchery = g.hatchery();
  const nestFree = hatchery ? g.freeNests(hatchery).length > 0 : false;
  const p = pair();
  const breedBtn = root.querySelector('.cave-btn.gold');
  const combo = p ? g.breedResult(p[0], p[1]) : null;
  breedBtn.disabled = !p || !nestFree || !combo;
  breedBtn.querySelector('span').textContent = !hatchery
    ? 'No hatchery'
    : !nestFree
      ? 'Nests full'
      : !p
        ? 'Breed'
        : !combo
          ? 'No match'
          : `Breed · ${SPECIES[combo].short}`;
  root.querySelector('.cave-btn.blue').disabled = !p;
  // the hint under the dragons doubles as the explanation of a pair that cannot breed
  const hint = root.querySelector('.cave-hint');
  hint.textContent = !p
    ? 'Pick two dragons — the pair decides the egg.'
    : combo
      ? `These two lay a ${SPECIES[combo].name}.`
      : 'No dragon combines these elements yet.';

  tick();
}

// the bits that change on a timer rather than on a tap
function tick() {
  const g = game();
  const egg = eggInNest();
  const strip = root.querySelector('.cave-egg');
  if (!egg) { strip.classList.add('hidden'); return; }
  const spc = sp(egg.species);
  strip.classList.remove('hidden');
  const img = strip.querySelector('img.egg');
  const src = `art/${spc.egg}.webp`;
  if (img.dataset.src !== src) { img.dataset.src = src; img.src = src; }
  const left = Math.max(0, egg.readyAt - Date.now());
  strip.classList.toggle('ready', left <= 0);
  strip.querySelector('.cave-egg-t b').textContent = left <= 0 ? 'Ready' : fmtLeft(left);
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
        <span class="row-pic"><img src="art/ui/${s.portrait}.webp" alt="" /></span>
        <span class="row-txt"><b>${s.name}</b><i>Level ${d.level}${taken ? ' · other parent' : ''}</i></span>
        <span class="row-tags">${elChips(s)}</span>
      </button>`;
  }).join('');
  return `<div class="cave-rows">${rows}</div>`;
}

function outcomeCard(o) {
  const s = sp(o.species);
  return `<button class="cave-outcome ${o.yours ? 'yours' : ''}" data-act="detail" data-species="${o.species}">
      <span class="oc-pic"><img src="art/dragon_${o.species}.webp" alt="" /></span>
      <span class="oc-txt">
        <b>${s.name}</b>
        <i>${o.note}</i>
        <span class="row-tags">${elChips(s)}</span>
      </span>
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
      <img class="cd-pic" src="art/dragon_${s.key}.webp" alt="" />
      <div class="cd-txt">
        <h3>${s.name}</h3>
        <span class="row-tags">${elChips(s)}</span>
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
  if (act === 'pick') { showPick(Number(t.dataset.side)); return; }
  if (act === 'outcomes') { if (!pair()) { app.toast?.('Pick two dragons first'); return; } showOutcomes(); return; }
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
    const p = pair();
    if (!p) return;
    const r = g.breed(p[0].id, p[1].id);
    if (r.ok) {
      app.toast?.(`${sp(r.species).short} egg is in the hatchery`);
      S.sel = [null, null];
      render();
    } else if (r.reason === 'full') {
      app.toast?.('Every nest is full');
    } else if (r.reason === 'same') {
      app.toast?.('Pick two different dragons');
    } else if (r.reason === 'no-combo') {
      app.toast?.('No dragon combines those elements yet');
    }
    return;
  }
  if (act === 'egg') {
    closeCave();
    const hatch = g.hatchery();
    if (hatch) app.openHatchery?.(hatch);
  }
}
