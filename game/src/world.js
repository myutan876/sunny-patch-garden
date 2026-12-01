// The garden's rules and state, with no drawing and no browser in it: plots, crops, water,
// seasons, seeds, harvest and coins. Actions return what happened as bit flags so the caller
// can play a sound or announce it without the world knowing about screens or sound. Growth is
// deterministic: the only randomness is the daily weather, drawn from the seeded generator.

import {
  CROPS, CROP_ORDER, DAYS_PER_SEASON, DAYS_PER_YEAR, GRID, OUT_SEASON_GROWTH,
  RAIN_WATER, SEASONS, SEASON_SELL_BONUS, START_COINS, START_SEEDS, TOOLS,
  WATER_DECAY_PER_DAY, WATER_MAX, WATER_PER_USE,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SELL = 8;
export const EVENT_DAY = 16;
export const EVENT_ERROR = 32;
export const EVENT_OVER = 64;
export const EVENT_BUY = 128;

export const TOOL_SEED = 0;
export const TOOL_WATER = 1;
export const TOOL_HARVEST = 2;
export const TOOL_SHOVEL = 3;

function emptySeeds() {
  const seeds = {};
  for (const key of CROP_ORDER) seeds[key] = 0;
  return seeds;
}

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < GRID.cols * GRID.rows; index += 1) {
    plots.push({ crop: null, water: 0 });
  }
  const state = {
    day: 1,
    coins: START_COINS,
    earned: 0,
    soldCount: 0,
    harvestedCount: 0,
    weather: 'sunny',
    plots,
    seeds: { ...START_SEEDS },
    harvest: emptySeeds(),
    tool: TOOL_SEED,
    seedType: 'tomato',
    cursor: 0,
    mouse: { x: -100, y: -100, inside: false },
    message: 'Welcome to Sunny Patch Garden!',
    messageKind: 'info',
    over: false,
    muted: false,
  };

  function seasonIndex() {
    return Math.floor((state.day - 1) / DAYS_PER_SEASON) % SEASONS.length;
  }
  function seasonDay() {
    return ((state.day - 1) % DAYS_PER_SEASON) + 1;
  }
  function season() {
    return SEASONS[seasonIndex()];
  }
  function inSeason(cropKey) {
    return CROPS[cropKey].season === seasonIndex();
  }
  function sellPrice(cropKey) {
    const base = CROPS[cropKey].sell;
    return inSeason(cropKey) ? Math.round(base * SEASON_SELL_BONUS) : base;
  }
  function plotAt(index) {
    return plots[index] ?? null;
  }
  /** 0 seed, 1 sprout, 2 growing, 3 mature, 4 ready to pick. */
  function stageOf(plot) {
    if (!plot.crop) return -1;
    const crop = CROPS[plot.crop.type];
    if (plot.crop.growth >= crop.growDays) return 4;
    return Math.floor((plot.crop.growth / crop.growDays) * 4);
  }
  function isReady(plot) {
    return plot.crop !== null && plot.crop.growth >= CROPS[plot.crop.type].growDays;
  }
  function say(text, kind) {
    state.message = text;
    state.messageKind = kind || 'info';
  }

  function reset() {
    state.day = 1;
    state.coins = START_COINS;
    state.earned = 0;
    state.soldCount = 0;
    state.harvestedCount = 0;
    state.weather = 'sunny';
    for (const plot of plots) {
      plot.crop = null;
      plot.water = 0;
    }
    state.seeds = { ...START_SEEDS };
    state.harvest = emptySeeds();
    state.tool = TOOL_SEED;
    state.seedType = 'tomato';
    state.cursor = 0;
    state.over = false;
    say('Welcome to Sunny Patch Garden!', 'info');
  }

  function plantAt(index) {
    const plot = plotAt(index);
    if (!plot || plot.crop) {
      say(plot && plot.crop ? 'Something is already growing here.' : 'No plot there.', 'bad');
      return EVENT_ERROR;
    }
    const type = state.seedType;
    if (state.seeds[type] <= 0) {
      say(`No ${CROPS[type].name} seeds left — buy more (B).`, 'bad');
      return EVENT_ERROR;
    }
    state.seeds[type] -= 1;
    plot.crop = { type, growth: 0 };
    say(`Planted ${CROPS[type].name}. Water it to help it grow!`, 'good');
    return EVENT_PLANT;
  }

  function waterAt(index) {
    const plot = plotAt(index);
    if (!plot) return EVENT_ERROR;
    if (plot.water >= WATER_MAX) {
      say('This soil is soaked already.', 'bad');
      return EVENT_ERROR;
    }
    plot.water = Math.min(WATER_MAX, plot.water + WATER_PER_USE);
    say(plot.crop ? `Watered the ${CROPS[plot.crop.type].name}.` : 'Watered the soil.', 'good');
    return EVENT_WATER;
  }

  function harvestAt(index) {
    const plot = plotAt(index);
    if (!plot || !plot.crop) {
      say('Nothing to pick here.', 'bad');
      return EVENT_ERROR;
    }
    if (!isReady(plot)) {
      say(`The ${CROPS[plot.crop.type].name} is not ripe yet.`, 'bad');
      return EVENT_ERROR;
    }
    const type = plot.crop.type;
    state.harvest[type] += 1;
    state.harvestedCount += 1;
    plot.crop = null;
    say(`Picked a ${CROPS[type].name}! Sell it with V.`, 'good');
    return EVENT_HARVEST;
  }

  function clearAt(index) {
    const plot = plotAt(index);
    if (!plot || !plot.crop) {
      say('Nothing to clear here.', 'bad');
      return EVENT_ERROR;
    }
    const name = CROPS[plot.crop.type].name;
    plot.crop = null;
    say(`Cleared the ${name}.`, 'info');
    return EVENT_PLANT;
  }

  /** Use the selected tool on a plot; returns the event flags. */
  function useTool(index) {
    if (state.tool === TOOL_SEED) return plantAt(index);
    if (state.tool === TOOL_WATER) return waterAt(index);
    if (state.tool === TOOL_HARVEST) return harvestAt(index);
    return clearAt(index);
  }

  function cycleSeed(direction) {
    const at = CROP_ORDER.indexOf(state.seedType);
    const next = (at + direction + CROP_ORDER.length) % CROP_ORDER.length;
    state.seedType = CROP_ORDER[next];
    state.tool = TOOL_SEED;
    say(`${CROPS[state.seedType].name} seeds selected.`, 'info');
  }

  function buySeed(type) {
    const crop = CROPS[type];
    if (state.coins < crop.seedCost) {
      say(`Need ${crop.seedCost}G for ${crop.name} seeds — you have ${state.coins}G.`, 'bad');
      return EVENT_ERROR;
    }
    state.coins -= crop.seedCost;
    state.seeds[type] += 1;
    say(`Bought 1 ${crop.name} seed for ${crop.seedCost}G.`, 'good');
    return EVENT_BUY;
  }

  function sellAll() {
    let count = 0;
    let total = 0;
    for (const key of CROP_ORDER) {
      const n = state.harvest[key];
      if (n > 0) {
        total += n * sellPrice(key);
        count += n;
        state.harvest[key] = 0;
      }
    }
    if (count === 0) {
      say('Nothing harvested to sell yet.', 'bad');
      return EVENT_ERROR;
    }
    state.coins += total;
    state.earned += total;
    state.soldCount += count;
    say(`Sold ${count} crops for ${total}G!`, 'good');
    return EVENT_SELL;
  }

  /** Roll the weather for a new day from the seeded generator. */
  function rollWeather() {
    const r = random();
    return r < 0.12 ? 'rainy' : r < 0.32 ? 'cloudy' : 'sunny';
  }

  /** Advance one day: crops grow where the soil is wet, water fades, rain soaks the field. */
  function nextDay() {
    if (state.over) return EVENT_ERROR;
    state.day += 1;
    if (state.day > DAYS_PER_YEAR) {
      state.day = DAYS_PER_YEAR;
      state.over = true;
      say('The year is over — what a harvest!', 'good');
      return EVENT_DAY | EVENT_OVER;
    }
    state.weather = rollWeather();
    const rainy = state.weather === 'rainy';
    for (const plot of plots) {
      if (rainy) plot.water = Math.min(WATER_MAX, plot.water + RAIN_WATER);
      if (plot.crop) {
        if (plot.water > 0) {
          plot.crop.growth += inSeason(plot.crop.type) ? 1 : OUT_SEASON_GROWTH;
        }
        plot.water = Math.max(0, plot.water - WATER_DECAY_PER_DAY);
      } else {
        plot.water = Math.max(0, plot.water - WATER_DECAY_PER_DAY);
      }
    }
    const seasonName = season().name;
    say(
      rainy
        ? `Day ${state.day} — rain soaked the garden!`
        : `Day ${state.day} of ${seasonName}. The garden wakes up.`,
      'info',
    );
    return EVENT_DAY;
  }

  /** One fixed step: nothing ticks on its own in a garden — the step only ages the message. */
  function step() {
    return 0;
  }

  reset();
  return {
    state,
    reset,
    step,
    seasonIndex,
    seasonDay,
    season,
    inSeason,
    sellPrice,
    plotAt,
    stageOf,
    isReady,
    plantAt,
    waterAt,
    harvestAt,
    clearAt,
    useTool,
    cycleSeed,
    buySeed,
    sellAll,
    nextDay,
    toolName: () => TOOLS[state.tool].name,
  };
}
