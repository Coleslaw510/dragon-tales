const MANIFEST = {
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
  dragon_plant: 'art/dragon_plant.webp',
  dragon_water: 'art/dragon_water.webp',
  dragon_fire: 'art/dragon_fire.webp',
  dragon_earth: 'art/dragon_earth.webp',
  dragon_electric: 'art/dragon_electric.webp',
  dragon_ice: 'art/dragon_ice.webp',
  dragon_metal: 'art/dragon_metal.webp',
  dragon_air: 'art/dragon_air.webp',
  dragon_campfire: 'art/dragon_campfire.webp',
  dragon_cactus: 'art/dragon_cactus.webp',
  dragon_toaster: 'art/dragon_toaster.webp',
  dragon_icecube: 'art/dragon_icecube.webp',
  dragon_snowman: 'art/dragon_snowman.webp',
  dragon_popcorn: 'art/dragon_popcorn.webp',
  dragon_lavalamp: 'art/dragon_lavalamp.webp',
  dragon_slushie: 'art/dragon_slushie.webp',
  dragon_ducky: 'art/dragon_ducky.webp',
  dragon_dandelion: 'art/dragon_dandelion.webp',
  dragon_terrarium: 'art/dragon_terrarium.webp',
  egg_plant: 'art/egg_plant.webp',
  egg_water: 'art/egg_water.webp',
  egg_fire: 'art/egg_fire.webp',
  egg_earth: 'art/egg_earth.webp',
  egg_electric: 'art/egg_electric.webp',
  egg_ice: 'art/egg_ice.webp',
  egg_metal: 'art/egg_metal.webp',
  egg_air: 'art/egg_air.webp',
  egg_campfire: 'art/egg_campfire.webp',
  egg_cactus: 'art/egg_cactus.webp',
  egg_toaster: 'art/egg_toaster.webp',
  egg_icecube: 'art/egg_icecube.webp',
  egg_snowman: 'art/egg_snowman.webp',
  egg_popcorn: 'art/egg_popcorn.webp',
  egg_lavalamp: 'art/egg_lavalamp.webp',
  egg_slushie: 'art/egg_slushie.webp',
  egg_ducky: 'art/egg_ducky.webp',
  egg_dandelion: 'art/egg_dandelion.webp',
  egg_terrarium: 'art/egg_terrarium.webp',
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
