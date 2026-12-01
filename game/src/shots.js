// The screenshot scenes behind ?shot=start|cover|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of days, steered by a small deterministic
// gardener (plant the empty plots, water everything, pick what is ripe, sell, then turn the
// day), so the frame is what a real garden looks like and the same seed always gives the
// same frame. The cover scene is the lushest one: a summer field at mixed growth stages,
// a full inventory, and the watering can in hand over a thirsty plot.

import { CROP_ORDER, CROPS, GRID } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_DAYS = 0;
const PLAY_DAYS = 6;
const COVER_DAYS = 12;
const END_DAYS = 27;

/** Plant a fixed pattern: one of each crop across the front rows, some watered. */
function plantPattern(world) {
  const state = world.state;
  const pattern = [
    [0, 'tomato'], [1, 'carrot'], [2, 'sunflower'], [3, 'strawberry'],
    [6, 'pumpkin'], [7, 'tomato'], [8, 'carrot'], [9, 'sunflower'],
  ];
  for (const [index, type] of pattern) {
    state.seedType = type;
    if (state.seeds[type] > 0) world.plantAt(index);
  }
  // Give the gardener enough seed to keep planting through the simulation.
  for (const key of CROP_ORDER) state.seeds[key] = 6;
  for (const index of [0, 1, 2, 3, 6, 7, 8, 9]) world.waterAt(index);
}

/** One day of the gardener's routine: pick ripe crops, replant, water, sell, restock seed, next day. */
function gardenDay(world) {
  const state = world.state;
  for (let index = 0; index < state.plots.length; index += 1) {
    if (world.isReady(state.plots[index])) world.harvestAt(index);
  }
  const rotation = ['tomato', 'carrot', 'sunflower', 'strawberry', 'pumpkin'];
  let next = 0;
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (!plot.crop) {
      for (let tries = 0; tries < rotation.length; tries += 1) {
        state.seedType = rotation[(next + tries) % rotation.length];
        if (state.seeds[state.seedType] > 0 && world.plantAt(index) === 1) break;
      }
      next += 1;
    }
    world.waterAt(index);
  }
  if (state.harvest && CROP_ORDER.some((key) => state.harvest[key] > 0)) world.sellAll();
  // Restock seed from the earnings, so the field stays full.
  for (const key of CROP_ORDER) {
    while (state.seeds[key] < 4 && state.coins >= CROPS[key].seedCost) world.buySeed(key);
  }
  world.nextDay();
}

/** Run the garden forward `days` days from a fresh world. */
function simulate(world, days) {
  world.reset();
  plantPattern(world);
  for (let day = 0; day < days; day += 1) gardenDay(world);
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * earnings to show. The cover scene also parks the pointer over a thirsty plot with the
 * watering can in hand, so the can is visible in the frame.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'cover') {
    simulate(world, COVER_DAYS);
    state.tool = 1; // watering can in hand
    // Park the pointer over a plot that still needs water, for the can in the frame.
    let target = 0;
    for (let index = 0; index < state.plots.length; index += 1) {
      if (state.plots[index].crop && state.plots[index].water < 40) {
        target = index;
        break;
      }
    }
    const col = target % GRID.cols;
    const row = Math.floor(target / GRID.cols);
    state.mouse = {
      x: GRID.x + col * (GRID.w + GRID.gap) + GRID.w / 2,
      y: GRID.y + row * (GRID.h + GRID.gap) + GRID.h / 2,
      inside: true,
    };
    state.cursor = target;
    return { screen: SCREEN_PLAY, best: Math.max(120, state.earned) };
  }
  if (name === 'play') {
    simulate(world, PLAY_DAYS);
    state.tool = 1;
    return { screen: SCREEN_PLAY, best: Math.max(60, state.earned) };
  }
  if (name === 'end') {
    simulate(world, END_DAYS);
    // Pick the last ripe crops and sell, then close the year.
    for (let index = 0; index < state.plots.length; index += 1) {
      if (world.isReady(state.plots[index])) world.harvestAt(index);
    }
    world.sellAll();
    world.nextDay();
    return { screen: SCREEN_OVER, best: Math.max(200, state.earned) };
  }
  // start: a fresh spring morning, a few seeds in and watered.
  world.reset();
  plantPattern(world);
  return { screen: SCREEN_TITLE, best: 0 };
}
