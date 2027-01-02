import { SPECIES } from './config.js';

// Art that is not a dragon: one line per file, keyed by the name the rest of the app uses.
const STATIC_ART = {
  island: 'art/island.webp',
  building_hatchery: 'art/building_hatchery.webp',
  building_farm: 'art/building_farm.webp',
  building_breeding: 'art/building_breeding.webp',
  habitat_plant: 'art/habitat_plant.webp',
  habitat_water: 'art/habitat_water.webp',
  habitat_fire: 'art/habitat_fire.webp',
  habitat_earth: 'art/habitat_earth.webp',
  habitat_electric: 'art/habitat_electric.webp',
  habitat_ice: 'art/habitat_ice.webp',
  habitat_metal: 'art/habitat_metal.webp',
  habitat_air: 'art/habitat_air.webp',
  icon_coin: 'art/icon_coin.webp',
  icon_gem: 'art/icon_gem.webp',
  icon_food: 'art/icon_food.webp',

  // the eight element banners, drawn wherever a dragon's elements are shown
  element_plant: 'art/ui/element_plant.webp',
  element_water: 'art/ui/element_water.webp',
  element_fire: 'art/ui/element_fire.webp',
  element_earth: 'art/ui/element_earth.webp',
  element_electric: 'art/ui/element_electric.webp',
  element_ice: 'art/ui/element_ice.webp',
  element_metal: 'art/ui/element_metal.webp',
  element_air: 'art/ui/element_air.webp',

  // the dragon book: a painted window, two card faces, a recessed progress track and a badge
  book_button: 'art/ui/book_button.webp',
  book_window: 'art/ui/book_window.webp',
  book_card_unlocked: 'art/ui/book_card_unlocked.webp',
  book_card_locked: 'art/ui/book_card_locked.webp',
  book_progress_track: 'art/ui/book_progress_track.webp',
  book_check: 'art/ui/book_check.webp',

  // the food farm: one painted menu, and the six crops that go in its recesses
  farm_menu: 'art/ui/farm_menu.webp',
  crop_dewberry: 'art/crops/dewberry.webp',
  crop_sunwheat: 'art/crops/sunwheat.webp',
  crop_firepepper: 'art/crops/firepepper.webp',
  crop_starfruit: 'art/crops/starfruit.webp',
  crop_cloudmelon: 'art/crops/cloudmelon.webp',
  crop_crystal_apple: 'art/crops/crystal_apple.webp',

  // breeding cave
  cave_bg: 'art/ui/cave_bg.webp',
  plate: 'art/ui/plate.webp',
  row_plain: 'art/ui/row_plain.webp',
  row_gold: 'art/ui/row_gold.webp',
  cave_btn_gold: 'art/ui/cave_btn_gold.webp',
  cave_btn_blue: 'art/ui/cave_btn_blue.webp',
  cave_btn_green: 'art/ui/cave_btn_green.webp',
  cave_btn_purple: 'art/ui/cave_btn_purple.webp',
  pill: 'art/ui/pill.webp',
  heart_empty: 'art/ui/heart_empty.webp',
  heart_half: 'art/ui/heart_half.webp',
  heart_full: 'art/ui/heart_full.webp',
  heart_medal: 'art/ui/heart_medal.webp',
  heart_swap: 'art/ui/heart_swap.webp',

  // the shop: its window is a border-image, the rest is drawn in the DOM
  shop_btn: 'art/ui/shop_btn.webp',
  shop_frame: 'art/ui/shop_frame.webp',
  shop_card: 'art/ui/shop_card.webp',
  shop_buy: 'art/ui/shop_buy.webp',
  shop_back: 'art/ui/shop_back.webp',
  shop_close: 'art/ui/shop_close.webp',
  cat_eggs: 'art/ui/cat_eggs.webp',
  cat_habitats: 'art/ui/cat_habitats.webp',
  cat_buildings: 'art/ui/cat_buildings.webp',
  cat_decor: 'art/ui/cat_decor.webp',
  cat_resources: 'art/ui/cat_resources.webp',
  cat_specials: 'art/ui/cat_specials.webp',
};

// Every dragon contributes its hero sprite and its egg, both named after its species key, so
// a new dragon needs no entry here at all — drop the two WebPs into art/ and it loads.
const MANIFEST = { ...STATIC_ART };
for (const sp of Object.values(SPECIES)) {
  MANIFEST[sp.sprite] = `art/${sp.sprite}.webp`;
  MANIFEST[sp.egg] = `art/${sp.egg}.webp`;
}

// Portraits are drawn in the DOM rather than on the canvas, so they are not preloaded with
// the rest: a habitat row or the dragon book asks for them as it paints.
export function portraitURL(species) {
  const sp = SPECIES[species];
  return `art/ui/${sp ? sp.portrait : 'portrait_' + species}.webp`;
}

export const IMG = {};

function loadOne(src) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('failed to load ' + src));
    im.src = src;
  });
}

export async function loadAll(onProgress) {
  const keys = Object.keys(MANIFEST);
  let done = 0;
  await Promise.all(
    keys.map(async (k) => {
      IMG[k] = await loadOne(MANIFEST[k]);
      done++;
      if (onProgress) onProgress(done / keys.length);
    })
  );
  return IMG;
}
