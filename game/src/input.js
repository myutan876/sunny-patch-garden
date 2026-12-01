// Keyboard and pointer input. Held keys steer the plot cursor; one-shot presses (use a tool,
// change tool, next day, sell, buy, pause, confirm) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice. Pointer
// clicks are queued with their logical coordinates; the loop decides what was clicked.

export const ACTION_USE = 1;
export const ACTION_PAUSE = 2;
export const ACTION_NEXT_DAY = 4;
export const ACTION_SELL = 8;
export const ACTION_BUY = 16;
export const ACTION_CYCLE_SEED = 32;
export const ACTION_MUTE = 64;
export const ACTION_CONFIRM = 128;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const USE = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const TOOLS = new Map([
  ['Digit1', 0],
  ['Digit2', 1],
  ['Digit3', 2],
  ['Digit4', 3],
]);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let tool = -1;
  let clicks = [];
  let mouse = { x: -100, y: -100, inside: false };

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (USE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_USE;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyN') {
      if (!event.repeat) actions |= ACTION_NEXT_DAY;
    } else if (event.code === 'KeyV') {
      if (!event.repeat) actions |= ACTION_SELL;
    } else if (event.code === 'KeyB') {
      if (!event.repeat) actions |= ACTION_BUY;
    } else if (event.code === 'KeyQ') {
      if (!event.repeat) actions |= ACTION_CYCLE_SEED;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (TOOLS.has(event.code)) {
      if (!event.repeat) tool = TOOLS.get(event.code);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
      inside: true,
    };
  });
  canvas.addEventListener('pointerleave', () => {
    mouse = { x: -100, y: -100, inside: false };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    clicks.push({ x, y });
  });

  return {
    /** -1/0/1 across and up/down from the held movement keys. */
    move() {
      return {
        x: (right ? 1 : 0) - (left ? 1 : 0),
        y: (down ? 1 : 0) - (up ? 1 : 0),
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A tool key (0-3) pressed since the last call, or -1. */
    takeTool() {
      const taken = tool;
      tool = -1;
      return taken;
    },
    /** Clicks since the last call, each {x, y} in logical coordinates. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
    /** The latest pointer position in logical coordinates. */
    mouse() {
      return mouse;
    },
  };
}
