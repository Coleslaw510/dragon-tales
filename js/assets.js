const MANIFEST = {
  island: 'art/island.webp',
  building_hatchery: 'art/building_hatchery.webp',
  building_farm: 'art/building_farm.webp',
  habitat_plant: 'art/habitat_plant.webp',
  habitat_water: 'art/habitat_water.webp',
  dragon_plant: 'art/dragon_plant.webp',
  dragon_water: 'art/dragon_water.webp',
  egg_plant: 'art/egg_plant.webp',
  egg_water: 'art/egg_water.webp',
  icon_coin: 'art/icon_coin.webp',
  icon_gem: 'art/icon_gem.webp',
  icon_food: 'art/icon_food.webp',

  // detached parts for the dragon rig (see js/dragonrig.js)
  plant_p0: 'art/rig/plant_p0.webp', // head
  plant_p1: 'art/rig/plant_p1.webp', // wing, far side
  plant_p2: 'art/rig/plant_p2.webp', // wing, near side
  plant_p3: 'art/rig/plant_p3.webp', // body
  plant_p4: 'art/rig/plant_p4.webp', // tail
  plant_p5: 'art/rig/plant_p5.webp', // leg, far side
  plant_p6: 'art/rig/plant_p6.webp', // leg, near side
  water_p0: 'art/rig/water_p0.webp',
  water_p1: 'art/rig/water_p1.webp',
  water_p2: 'art/rig/water_p2.webp',
  water_p3: 'art/rig/water_p3.webp',
  water_p4: 'art/rig/water_p4.webp',
  water_p5: 'art/rig/water_p5.webp',
  water_p6: 'art/rig/water_p6.webp',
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
