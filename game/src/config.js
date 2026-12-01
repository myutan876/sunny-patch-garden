// Every tuning number, crop, colour and layout rect in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on the
// screen size. "Sunny Patch Garden": plant, water, harvest, sell, and turn the days through
// four short seasons.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SEASONS = [
  { name: 'Spring', color: '#ff9ecf', dark: '#c95f96', sky: '#bfe8ff', grass: '#7ec850' },
  { name: 'Summer', color: '#ffb830', dark: '#d18a00', sky: '#8fd8ff', grass: '#4fae4a' },
  { name: 'Autumn', color: '#ff7a3c', dark: '#c24e12', sky: '#ffd9a8', grass: '#c98a3d' },
  { name: 'Winter', color: '#9fd8ff', dark: '#5a93c2', sky: '#dfeefc', grass: '#a8c8a0' },
];

/** Days in one season; a year is four seasons, 28 days, then the season report. */
export const DAYS_PER_SEASON = 7;
export const DAYS_PER_YEAR = 28;

export const CROPS = {
  tomato:     { name: 'Tomato',     emoji: '🍅', growDays: 3, seedCost: 6,  sell: 14, season: 1, leaf: '#3f9e3a', fruit: '#e8382a', fruit2: '#ff6b4a' },
  carrot:     { name: 'Carrot',     emoji: '🥕', growDays: 2, seedCost: 4,  sell: 9,  season: 0, leaf: '#4fae4a', fruit: '#ff8c2e', fruit2: '#ffb347' },
  pumpkin:    { name: 'Pumpkin',    emoji: '🎃', growDays: 5, seedCost: 10, sell: 26, season: 2, leaf: '#3d8b37', fruit: '#ff7a1a', fruit2: '#ffa94d' },
  strawberry: { name: 'Strawberry', emoji: '🍓', growDays: 4, seedCost: 8,  sell: 20, season: 0, leaf: '#2f8f2a', fruit: '#e81e4d', fruit2: '#ff5c8a' },
  sunflower:  { name: 'Sunflower',  emoji: '🌻', growDays: 3, seedCost: 5,  sell: 12, season: 1, leaf: '#4a9e3f', fruit: '#ffd21f', fruit2: '#8a5a2b' },
};
export const CROP_ORDER = ['tomato', 'carrot', 'pumpkin', 'strawberry', 'sunflower'];

/** In-season crops sell for 1.5x and grow at full speed; out of season they grow half as fast. */
export const SEASON_SELL_BONUS = 1.5;
export const OUT_SEASON_GROWTH = 0.5;

/** A watered plot keeps growing; water fades a little each day. */
export const WATER_PER_USE = 60;
export const WATER_MAX = 100;
export const WATER_DECAY_PER_DAY = 35;
export const RAIN_WATER = 50;

/** What a new garden starts with. */
export const START_COINS = 40;
export const START_SEEDS = { tomato: 2, carrot: 2, pumpkin: 0, strawberry: 1, sunflower: 1 };

/** The field: 6 columns by 4 rows of plots. */
export const GRID = { cols: 6, rows: 4, x: 320, y: 80, w: 148, h: 122, gap: 8 };

/** The sidebar (calendar + inventory) and the bottom tool belt. */
export const SIDEBAR = { x: 16, y: 80, w: 284 };
export const CALENDAR = { x: 16, y: 80, w: 284, h: 216 };
export const INVENTORY = { x: 16, y: 308, w: 284, h: 292 };
export const TOPBAR = { h: 64 };
export const TOOLBAR = { x: 320, y: 612, w: 928, h: 92 };

export const TOOLS = [
  { id: 'seed',    key: '1', name: 'Seeds',    hint: 'plant' },
  { id: 'water',   key: '2', name: 'Watering', hint: 'water' },
  { id: 'harvest', key: '3', name: 'Harvest',  hint: 'pick ripe' },
  { id: 'shovel',  key: '4', name: 'Shovel',   hint: 'clear' },
];

export const PALETTE = {
  backdrop: '#2b4a2f',
  panel: '#fff8e7',
  panelEdge: '#d9c08a',
  text: '#3a2c18',
  muted: '#8a7a5c',
  soilDry: '#a9713f',
  soilWet: '#6e4423',
  soilEdge: '#7d4f27',
  grass: '#69b455',
  coin: '#ffcf3d',
  accent: '#e86a2c',
  good: '#2e9e4f',
  bad: '#d63c2f',
  water: '#3fa9e0',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best earnings are kept between visits (this browser only). */
export const BEST_KEY = 'sunny-patch-garden.best';
