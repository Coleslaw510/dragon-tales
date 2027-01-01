const MANIFEST = {
  island: 'art/island.webp',
  building_hatchery: 'art/building_hatchery.webp',
  building_farm: 'art/building_farm.webp',
  building_breeding: 'art/building_breeding.webp',
  habitat_plant: 'art/habitat_plant.webp',
  habitat_water: 'art/habitat_water.webp',
  habitat_fire: 'art/habitat_fire.webp',
  habitat_earth: 'art/habitat_earth.webp',
  dragon_plant: 'art/dragon_plant.webp',
  dragon_water: 'art/dragon_water.webp',
  dragon_fire: 'art/dragon_fire.webp',
  dragon_earth: 'art/dragon_earth.webp',
  egg_plant: 'art/egg_plant.webp',
  egg_water: 'art/egg_water.webp',
  egg_fire: 'art/egg_fire.webp',
  egg_earth: 'art/egg_earth.webp',
  icon_coin: 'art/icon_coin.webp',
  icon_gem: 'art/icon_gem.webp',
  icon_food: 'art/icon_food.webp',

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
