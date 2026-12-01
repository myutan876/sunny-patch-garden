// Boot and the one loop: input is read every frame, the garden advances when the player
// acts or turns the day, and the renderer paints what is there. The game moves between four
// screens: title, play, paused and year over.
//
// ?seed=N fixes the weather pattern. ?shot=start|cover|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, CROP_ORDER, GRID, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BUY, EVENT_DAY, EVENT_ERROR, EVENT_HARVEST, EVENT_OVER,
  EVENT_PLANT, EVENT_SELL, EVENT_WATER,
} from './world.js';
import {
  ACTION_BUY, ACTION_CYCLE_SEED, ACTION_MUTE, ACTION_NEXT_DAY,
  ACTION_PAUSE, ACTION_SELL, ACTION_USE, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** How long a floating "+14G" label lives, in seconds. */
const PARTICLE_LIFE = 1.1;
/** Seconds between cursor steps while a movement key is held. */
const CURSOR_REPEAT = 0.16;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, world);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { particles: [], time: 2.5 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const regions = renderer.layoutRegions();
  let screen = SCREEN_TITLE;
  let best = readBest();
  let time = 0;
  let last = performance.now();
  let cursorTimer = 0;
  const particles = [];

  // A small handle for automated playtests (and nothing else): the live state.
  window.__game = {
    state: world.state,
    world,
    frames: 0,
    get screen() {
      return screen;
    },
    get best() {
      return best;
    },
  };

  // The title screen shows a living garden behind the panel, not an empty field.
  stageShot('start', world);

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function addParticle(x, y, text, color) {
    particles.push({ x, y, text, color, t: 0, life: PARTICLE_LIFE });
  }

  function playEvent(events, plotIndex) {
    const rect = plotIndex === undefined ? null : renderer.plotRect(plotIndex);
    if (events & EVENT_PLANT) sound.plant();
    if (events & EVENT_WATER) {
      sound.water();
      if (rect) addParticle(rect.x + rect.w / 2, rect.y + 20, 'Splish!', '#3fa9e0');
    }
    if (events & EVENT_HARVEST) {
      sound.harvest();
      if (rect) addParticle(rect.x + rect.w / 2, rect.y + 20, 'Picked!', '#2e9e4f');
    }
    if (events & EVENT_SELL) sound.coin();
    if (events & EVENT_BUY) sound.click();
    if (events & EVENT_DAY) sound.day();
    if (events & EVENT_ERROR) sound.error();
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds with tool 1, water with tool 2, harvest with tool 3.');
  }

  function endYear() {
    screen = SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    announce(`The year is over. You earned ${world.state.earned}G. Best ${best}G.`);
  }

  function useToolAtCursor() {
    const events = world.useTool(world.state.cursor);
    playEvent(events, world.state.cursor);
    if (events & EVENT_OVER) endYear();
  }

  function nextDay() {
    const events = world.nextDay();
    playEvent(events);
    if (events & EVENT_OVER) endYear();
  }

  function sellAll() {
    const before = world.state.coins;
    const events = world.sellAll();
    playEvent(events);
    if (events & EVENT_SELL) {
      addParticle(640, 300, `+${world.state.coins - before}G`, '#ffcf3d');
    }
  }

  function plotIndexAt(x, y) {
    const col = Math.floor((x - GRID.x) / (GRID.w + GRID.gap));
    const row = Math.floor((y - GRID.y) / (GRID.h + GRID.gap));
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return -1;
    const rect = renderer.plotRect(row * GRID.cols + col);
    if (x < rect.x || x > rect.x + rect.w || y < rect.y || y > rect.y + rect.h) return -1;
    return row * GRID.cols + col;
  }

  function inside(rect, x, y) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  function handleClick(x, y) {
    sound.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // Seed rows: click selects the seed; the Buy button buys one.
    for (const row of regions.seedRows) {
      if (inside(row.buy, x, y)) {
        const events = world.buySeed(row.key);
        world.state.seedType = row.key;
        world.state.tool = 0;
        playEvent(events);
        return;
      }
      if (inside(row.row, x, y)) {
        world.state.seedType = row.key;
        world.state.tool = 0;
        sound.click();
        return;
      }
    }
    if (inside(regions.sell, x, y)) {
      sellAll();
      return;
    }
    if (inside(regions.nextDay, x, y)) {
      nextDay();
      return;
    }
    for (const tool of regions.tools) {
      if (inside(tool.rect, x, y)) {
        world.state.tool = ['seed', 'water', 'harvest', 'shovel'].indexOf(tool.id);
        sound.click();
        return;
      }
    }
    const index = plotIndexAt(x, y);
    if (index >= 0) {
      world.state.cursor = index;
      useToolAtCursor();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const tool = input.takeTool();
    if (tool >= 0) {
      world.state.tool = tool;
      sound.click();
    }
    if (actions & ACTION_MUTE) {
      world.state.muted = !world.state.muted;
      sound.setMuted(world.state.muted);
    }
    if (actions & ACTION_USE) {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY) useToolAtCursor();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_NEXT_DAY) nextDay();
    if (actions & ACTION_SELL) sellAll();
    if (actions & ACTION_BUY) playEvent(world.buySeed(world.state.seedType));
    if (actions & ACTION_CYCLE_SEED) {
      world.cycleSeed(1);
      sound.click();
    }
  }

  function moveCursor(dt) {
    const move = input.move();
    if (move.x === 0 && move.y === 0) {
      cursorTimer = 0;
      return;
    }
    cursorTimer -= dt;
    if (cursorTimer > 0) return;
    cursorTimer = CURSOR_REPEAT;
    const col = world.state.cursor % GRID.cols;
    const row = Math.floor(world.state.cursor / GRID.cols);
    const nextCol = Math.min(GRID.cols - 1, Math.max(0, col + move.x));
    const nextRow = Math.min(GRID.rows - 1, Math.max(0, row + move.y));
    world.state.cursor = nextRow * GRID.cols + nextCol;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    window.__game.frames += 1;
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    time += dt;
    for (const click of input.takeClicks()) handleClick(click.x, click.y);
    handleActions();
    moveCursor(dt);
    world.state.mouse = input.mouse();
    world.step(STEP);
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      particles[i].t += dt;
      if (particles[i].t >= particles[i].life) particles.splice(i, 1);
    }
    renderer.draw(world.state, screen, best, { particles, time });
  }

  // Leaving the tab pauses a running game rather than letting the day turn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunny Patch Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
