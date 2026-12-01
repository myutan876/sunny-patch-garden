// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is canvas shapes and canvas text — no images, no emoji, no network — so
// the game looks the same offline and in a screenshot. Text that holds a number is rebuilt
// only when the number changes, so a frame allocates nothing.

import {
  CALENDAR, CROP_ORDER, CROPS, DAYS_PER_SEASON, DAYS_PER_YEAR, FIELD, FONT, GRID, INVENTORY,
  PALETTE, SEASONS, SIDEBAR, TOOLBAR, TOOLS,
} from './config.js';
import { TOOL_WATER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PLOT_R = 14;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

/** Where a plot sits on the field, by index. */
export function plotRect(index) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  return {
    x: GRID.x + col * (GRID.w + GRID.gap),
    y: GRID.y + row * (GRID.h + GRID.gap),
    w: GRID.w,
    h: GRID.h,
  };
}

/** The clickable regions of the sidebar and toolbar, for the loop's hit testing. */
export function layoutRegions() {
  const seedRows = [];
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    const y = 360 + i * 42;
    seedRows.push({
      key: CROP_ORDER[i],
      row: { x: INVENTORY.x + 8, y, w: INVENTORY.w - 16, h: 38 },
      buy: { x: INVENTORY.x + 214, y: y + 4, w: 58, h: 30 },
    });
  }
  return {
    seedRows,
    sell: { x: INVENTORY.x + 16, y: 572, w: INVENTORY.w - 32, h: 26 },
    nextDay: { x: 940, y: 636, w: 180, h: 64 },
    tools: TOOLS.map((tool, i) => ({
      id: tool.id,
      rect: { x: TOOLBAR.x + i * 152, y: 636, w: 140, h: 64 },
    })),
  };
}

export function createRenderer(canvas, world) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinsLabel = cachedLabel('');
  const dayLabel = cachedLabel('');
  const earnedLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, bold) {
    const key = `${bold ? 'b' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }
  function text(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }
  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }
  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }
  function leaf(x, y, len, angle, color) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(len / 2, 0, len / 2, len / 4.5, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  // ---- sky, sun and clouds -------------------------------------------------
  function drawSky(state, time) {
    const season = world.season();
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, season.sky);
    grad.addColorStop(0.55, '#eaf7e0');
    grad.addColorStop(1, '#cfe8b8');
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Sun with rays.
    const sx = 1180;
    const sy = 52;
    context.fillStyle = '#ffd94d';
    context.beginPath();
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2 + time * 0.05;
      const r1 = 30;
      const r2 = 42;
      context.lineTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1);
      context.lineTo(sx + Math.cos(a + 0.26) * r2, sy + Math.sin(a + 0.26) * r2);
    }
    context.closePath();
    context.fill();
    circle(sx, sy, 28, '#ffdf6b');
    circle(sx, sy, 22, '#ffe98a');

    // Drifting clouds.
    context.fillStyle = 'rgba(255,255,255,0.9)';
    const clouds = [
      [150 + time * 6, 44, 1],
      [560 + time * 4, 26, 0.7],
      [880 + time * 5, 58, 0.85],
    ];
    for (const [cx, cy, s] of clouds) {
      const x = ((cx % 1400) + 1400) % 1400 - 70;
      context.beginPath();
      context.arc(x, cy, 18 * s, 0, Math.PI * 2);
      context.arc(x + 22 * s, cy - 8 * s, 20 * s, 0, Math.PI * 2);
      context.arc(x + 46 * s, cy, 17 * s, 0, Math.PI * 2);
      context.fill();
    }
    if (state.weather === 'rainy') {
      context.fillStyle = 'rgba(90,110,140,0.25)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function drawWeatherIcon(x, y, weather) {
    if (weather === 'sunny') {
      circle(x, y, 11, '#ffd94d');
      circle(x, y, 8, '#ffe98a');
    } else if (weather === 'cloudy') {
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(x - 6, y + 2, 8, 0, Math.PI * 2);
      context.arc(x + 4, y - 3, 9, 0, Math.PI * 2);
      context.arc(x + 11, y + 2, 7, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = '#b9c4d6';
      context.beginPath();
      context.arc(x - 6, y, 8, 0, Math.PI * 2);
      context.arc(x + 4, y - 4, 9, 0, Math.PI * 2);
      context.arc(x + 11, y, 7, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#3fa9e0';
      context.lineWidth = 2;
      for (const dx of [-6, 2, 10]) {
        context.beginPath();
        context.moveTo(x + dx, y + 10);
        context.lineTo(x + dx - 2, y + 16);
        context.stroke();
      }
    }
  }

  // ---- top bar -------------------------------------------------------------
  function drawTopBar(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, 64);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 60, FIELD.width, 4);

    // Title with a little sunflower.
    drawSunflowerIcon(34, 32, 15);
    text('Sunny Patch Garden', 58, 41, 29, PALETTE.text, 'left', true);

    // Coins.
    circle(600, 32, 13, PALETTE.coin);
    context.strokeStyle = '#d9a400';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(600, 32, 13, 0, Math.PI * 2);
    context.stroke();
    text('G', 600, 38, 15, '#8a6400', 'center', true);
    text(`${coinsLabel(state.coins)}`, 620, 41, 26, PALETTE.text, 'left', true);

    // Day, season, weather on the right.
    const season = world.season();
    text(`Day ${dayLabel(state.day)} · ${season.name}`, 1060, 41, 24, PALETTE.text, 'right', true);
    drawWeatherIcon(1090, 32, state.weather);
    text(`Earned ${earnedLabel(state.earned)}G`, 1256, 41, 20, PALETTE.muted, 'right');
  }

  function drawSunflowerIcon(x, y, r) {
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      leaf(x, y, r * 1.5, a, '#ffd21f');
    }
    circle(x, y, r * 0.55, '#8a5a2b');
    circle(x, y, r * 0.3, '#6b4423');
  }

  // ---- calendar ------------------------------------------------------------
  function drawCalendar(state) {
    const { x, y, w, h } = CALENDAR;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, w, h, 12);
    context.stroke();

    text('Calendar', x + 16, y + 28, 20, PALETTE.text, 'left', true);
    const season = world.season();
    context.fillStyle = season.color;
    roundRect(x + w - 108, y + 10, 92, 24, 12);
    context.fill();
    text(season.name, x + w - 62, y + 27, 15, '#ffffff', 'center', true);

    // Four rows, one per season; seven cells, one per day. Today is gold.
    const labelX = x + 16;
    const cellX = x + 58;
    const cellW = 30;
    const cellH = 24;
    const rowY = y + 46;
    for (let s = 0; s < SEASONS.length; s += 1) {
      const ry = rowY + s * 30;
      text(SEASONS[s].name.slice(0, 3), labelX, ry + 18, 15, SEASONS[s].dark, 'left', true);
      for (let d = 1; d <= DAYS_PER_SEASON; d += 1) {
        const dayNumber = s * DAYS_PER_SEASON + d;
        const cx = cellX + (d - 1) * (cellW + 2);
        const isToday = dayNumber === state.day;
        const isPast = dayNumber < state.day;
        context.fillStyle = isToday ? '#ffd94d' : isPast ? '#e8dcc0' : '#f4ecd4';
        roundRect(cx, ry, cellW, cellH, 6);
        context.fill();
        if (isToday) {
          context.strokeStyle = '#d9a400';
          context.lineWidth = 2;
          roundRect(cx, ry, cellW, cellH, 6);
          context.stroke();
        }
        text(String(d), cx + cellW / 2, ry + 18, 14, isPast ? '#a89878' : PALETTE.text, 'center', isToday);
      }
    }
    const inSeason = CROP_ORDER.filter((key) => CROPS[key].season === world.seasonIndex());
    text(inSeason.length > 0 ? `In season: ${inSeason.map((key) => CROPS[key].name).join(' · ')}` : 'In season: none — crops grow slowly', x + 16, y + h - 26, 15, PALETTE.muted, 'left');
    text('In-season crops sell for 1.5x!', x + 16, y + h - 6, 14, PALETTE.good, 'left', true);
  }

  // ---- inventory -----------------------------------------------------------
  function drawInventory(state) {
    const { x, y, w, h } = INVENTORY;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, w, h, 12);
    context.stroke();

    text('Inventory', x + 16, y + 28, 20, PALETTE.text, 'left', true);
    text('Seeds', x + 146, y + 28, 14, PALETTE.muted, 'left');
    text('Picked', x + 188, y + 28, 14, PALETTE.muted, 'left');

    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const key = CROP_ORDER[i];
      const crop = CROPS[key];
      const ry = 360 + i * 42;
      const selected = state.seedType === key && state.tool === 0;
      if (selected) {
        context.fillStyle = '#ffefd0';
        roundRect(x + 8, ry, w - 16, 38, 8);
        context.fill();
      }
      drawCropIcon(x + 32, ry + 19, 13, key, 4, 0);
      text(crop.name, x + 52, ry + 24, 15, PALETTE.text, 'left', true);
      text(`x${state.seeds[key]}`, x + 146, ry + 24, 16, state.seeds[key] > 0 ? PALETTE.text : PALETTE.bad, 'left', true);
      text(`x${state.harvest[key]}`, x + 188, ry + 24, 16, state.harvest[key] > 0 ? PALETTE.good : PALETTE.muted, 'left', true);
      // Buy button.
      const afford = state.coins >= crop.seedCost;
      context.fillStyle = afford ? '#7ec850' : '#c9c2b2';
      roundRect(x + 214, ry + 4, 58, 30, 8);
      context.fill();
      text(`${crop.seedCost}G`, x + 243, ry + 25, 15, '#ffffff', 'center', true);
    }

    // Sell-all button.
    const total = CROP_ORDER.reduce((sum, key) => sum + state.harvest[key], 0);
    context.fillStyle = total > 0 ? PALETTE.accent : '#c9c2b2';
    roundRect(x + 16, 572, w - 32, 26, 8);
    context.fill();
    text(total > 0 ? `Sell all harvest (V)` : 'Nothing to sell yet', x + w / 2, 590, 15, '#ffffff', 'center', true);
  }

  // ---- crops ----------------------------------------------------------------
  /** Draw one crop at (cx, cy) — cy is the soil line — at a given stage (0-4). */
  function drawCropIcon(cx, cy, size, type, stage, time) {
    const crop = CROPS[type];
    const s = size / 13;
    if (stage === 0) {
      for (const [dx, dy] of [[-5, -2], [3, 1], [0, -5]]) {
        circle(cx + dx * s, cy + dy * s, 2.2 * s, '#5a3a1a');
      }
      return;
    }
    if (stage === 1) {
      leaf(cx - 2 * s, cy - 4 * s, 9 * s, -0.7, crop.leaf);
      leaf(cx + 2 * s, cy - 4 * s, 9 * s, 0.7, crop.leaf);
      return;
    }
    const bounce = stage === 4 ? Math.sin(time * 4 + cx) * 1.5 * s : 0;
    if (type === 'carrot') {
      // Feathery tops above the soil, orange shoulders poking out.
      for (const a of [-0.9, -0.3, 0.3, 0.9]) leaf(cx, cy - 8 * s, 13 * s, a, crop.leaf);
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.moveTo(cx - 7 * s, cy - 2 * s);
      context.lineTo(cx + 7 * s, cy - 2 * s);
      context.lineTo(cx, cy + 10 * s + bounce);
      context.closePath();
      context.fill();
      context.fillStyle = crop.fruit2;
      context.beginPath();
      context.moveTo(cx - 7 * s, cy - 2 * s);
      context.lineTo(cx + 7 * s, cy - 2 * s);
      context.lineTo(cx, cy + 2 * s);
      context.closePath();
      context.fill();
      return;
    }
    if (type === 'sunflower') {
      context.strokeStyle = crop.leaf;
      context.lineWidth = 3 * s;
      context.beginPath();
      context.moveTo(cx, cy);
      context.lineTo(cx, cy - 22 * s + bounce);
      context.stroke();
      leaf(cx, cy - 10 * s, 10 * s, -0.6, crop.leaf);
      leaf(cx, cy - 14 * s, 10 * s, 0.6, crop.leaf);
      const hy = cy - 26 * s + bounce;
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        leaf(cx, hy, 12 * s, a, crop.fruit);
      }
      circle(cx, hy, 7 * s, crop.fruit2);
      circle(cx, hy, 4 * s, '#5a3a1a');
      return;
    }
    if (type === 'pumpkin') {
      leaf(cx - 8 * s, cy - 4 * s, 12 * s, -0.5, crop.leaf);
      leaf(cx + 8 * s, cy - 4 * s, 12 * s, 0.5, crop.leaf);
      const r = stage === 4 ? 13 * s : stage === 3 ? 9 * s : 5 * s;
      circle(cx, cy - 2 * s + bounce, r, crop.fruit);
      context.strokeStyle = '#d95f0e';
      context.lineWidth = 1.5 * s;
      context.beginPath();
      context.arc(cx, cy - 2 * s + bounce, r * 0.6, -1.1, 1.1);
      context.stroke();
      context.beginPath();
      context.arc(cx, cy - 2 * s + bounce, r * 0.6, Math.PI - 1.1, Math.PI + 1.1);
      context.stroke();
      return;
    }
    // Tomato and strawberry: a bush with round fruit.
    context.strokeStyle = crop.leaf;
    context.lineWidth = 3 * s;
    context.beginPath();
    context.moveTo(cx, cy);
    context.lineTo(cx, cy - 16 * s + bounce);
    context.stroke();
    leaf(cx, cy - 8 * s, 11 * s, -0.8, crop.leaf);
    leaf(cx, cy - 12 * s, 11 * s, 0.8, crop.leaf);
    leaf(cx, cy - 14 * s, 9 * s, -0.2, crop.leaf);
    const fruits = stage >= 3
      ? [[-7, -14], [6, -18], [0, -8]]
      : [[-5, -12], [5, -15]];
    const fr = stage >= 4 ? 5.5 * s : 3.5 * s;
    for (const [dx, dy] of fruits) {
      circle(cx + dx * s, cy + dy * s + bounce, fr, crop.fruit);
      circle(cx + dx * s - fr * 0.3, cy + dy * s + bounce - fr * 0.3, fr * 0.35, crop.fruit2);
    }
    if (type === 'strawberry' && stage >= 3) {
      for (const [dx, dy] of fruits) {
        context.fillStyle = '#ffd94d';
        circle(cx + dx * s, cy + dy * s + bounce, 1 * s, '#ffd94d');
      }
    }
  }

  function drawSparkle(x, y, time, phase) {
    const tw = 0.5 + 0.5 * Math.sin(time * 3 + phase);
    const r = 3 + 3 * tw;
    context.fillStyle = `rgba(255, 217, 77, ${0.5 + 0.5 * tw})`;
    context.beginPath();
    context.moveTo(x, y - r);
    context.lineTo(x + r * 0.3, y - r * 0.3);
    context.lineTo(x + r, y);
    context.lineTo(x + r * 0.3, y + r * 0.3);
    context.lineTo(x, y + r);
    context.lineTo(x - r * 0.3, y + r * 0.3);
    context.lineTo(x - r, y);
    context.lineTo(x - r * 0.3, y - r * 0.3);
    context.closePath();
    context.fill();
  }

  function drawDroplet(x, y, scale) {
    context.fillStyle = PALETTE.water;
    context.beginPath();
    context.moveTo(x, y - 8 * scale);
    context.bezierCurveTo(x + 6 * scale, y + 1 * scale, x + 5 * scale, y + 7 * scale, x, y + 7 * scale);
    context.bezierCurveTo(x - 5 * scale, y + 7 * scale, x - 6 * scale, y + 1 * scale, x, y - 8 * scale);
    context.fill();
  }

  // ---- the field ------------------------------------------------------------
  function drawField(state, time) {
    // Grass bed.
    context.fillStyle = '#5da24e';
    roundRect(GRID.x - 16, GRID.y - 16, GRID.cols * (GRID.w + GRID.gap) - GRID.gap + 32, GRID.rows * (GRID.h + GRID.gap) - GRID.gap + 32, 18);
    context.fill();
    context.fillStyle = '#6fb45e';
    roundRect(GRID.x - 10, GRID.y - 10, GRID.cols * (GRID.w + GRID.gap) - GRID.gap + 20, GRID.rows * (GRID.h + GRID.gap) - GRID.gap + 20, 14);
    context.fill();

    for (let index = 0; index < state.plots.length; index += 1) {
      const plot = state.plots[index];
      const rect = plotRect(index);
      const wet = plot.water > 0;
      // Soil.
      context.fillStyle = wet ? PALETTE.soilWet : PALETTE.soilDry;
      roundRect(rect.x, rect.y, rect.w, rect.h, PLOT_R);
      context.fill();
      context.fillStyle = wet ? '#5a3418' : '#96602f';
      roundRect(rect.x + 8, rect.y + 8, rect.w - 16, rect.h - 16, 10);
      context.fill();
      // Furrows.
      context.strokeStyle = wet ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.12)';
      context.lineWidth = 3;
      for (const fy of [rect.y + 34, rect.y + 62, rect.y + 90]) {
        context.beginPath();
        context.moveTo(rect.x + 12, fy);
        context.lineTo(rect.x + rect.w - 12, fy);
        context.stroke();
      }

      if (plot.crop) {
        const stage = world.stageOf(plot);
        const cx = rect.x + rect.w / 2;
        const cy = rect.y + rect.h - 34;
        drawCropIcon(cx, cy, 34, plot.crop.type, stage, time);
        if (stage === 4) {
          drawSparkle(rect.x + 22, rect.y + 24, time, index);
          drawSparkle(rect.x + rect.w - 22, rect.y + 30, time, index + 2);
          // A solid gold badge, so the label stays readable over tall crops.
          context.fillStyle = '#ffd94d';
          roundRect(rect.x + rect.w / 2 - 34, rect.y + 8, 68, 19, 9);
          context.fill();
          context.strokeStyle = '#d9a400';
          context.lineWidth = 1.5;
          roundRect(rect.x + rect.w / 2 - 34, rect.y + 8, 68, 19, 9);
          context.stroke();
          text('READY!', rect.x + rect.w / 2, rect.y + 22, 12, '#7a5200', 'center', true);
        } else if (!wet) {
          // Thirsty: a dry droplet with a cross.
          drawDroplet(rect.x + rect.w - 18, rect.y + 22, 0.8);
          context.strokeStyle = '#ffffff';
          context.lineWidth = 2;
          context.beginPath();
          context.moveTo(rect.x + rect.w - 26, rect.y + 14);
          context.lineTo(rect.x + rect.w - 10, rect.y + 30);
          context.stroke();
        }
      } else if (wet) {
        drawDroplet(rect.x + rect.w - 18, rect.y + 22, 0.9);
      }

      // Water level strip along the bottom of the plot.
      if (plot.water > 0) {
        context.fillStyle = 'rgba(63,169,224,0.35)';
        roundRect(rect.x + 10, rect.y + rect.h - 12, (rect.w - 20) * (plot.water / 100), 6, 3);
        context.fill();
      }
    }

    // Keyboard cursor and mouse hover.
    const cursor = plotRect(state.cursor);
    context.strokeStyle = '#ffffff';
    context.lineWidth = 3;
    context.setLineDash([8, 6]);
    roundRect(cursor.x - 3, cursor.y - 3, cursor.w + 6, cursor.h + 6, PLOT_R + 3);
    context.stroke();
    context.setLineDash([]);
    if (state.mouse.inside) {
      const mx = state.mouse.x;
      const my = state.mouse.y;
      const col = Math.floor((mx - GRID.x) / (GRID.w + GRID.gap));
      const row = Math.floor((my - GRID.y) / (GRID.h + GRID.gap));
      if (col >= 0 && col < GRID.cols && row >= 0 && row < GRID.rows) {
        const hover = plotRect(row * GRID.cols + col);
        context.fillStyle = 'rgba(255,255,255,0.18)';
        roundRect(hover.x, hover.y, hover.w, hover.h, PLOT_R);
        context.fill();
      }
    }
  }

  // ---- the watering can in hand ---------------------------------------------
  function drawCan(x, y, scale, tilt) {
    context.save();
    context.translate(x, y);
    context.rotate(tilt);
    context.scale(scale, scale);
    // Body.
    context.fillStyle = '#2f9e8f';
    context.beginPath();
    context.moveTo(-16, -12);
    context.lineTo(14, -12);
    context.lineTo(18, 12);
    context.lineTo(-14, 12);
    context.closePath();
    context.fill();
    context.fillStyle = '#37b3a2';
    context.fillRect(-16, -12, 30, 6);
    // Spout.
    context.strokeStyle = '#2f9e8f';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(12, -6);
    context.lineTo(30, -16);
    context.stroke();
    context.fillStyle = '#2f9e8f';
    context.beginPath();
    context.arc(31, -17, 4, 0, Math.PI * 2);
    context.fill();
    // Handle.
    context.strokeStyle = '#247a6e';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(-14, 0, 10, Math.PI / 2, Math.PI * 1.5);
    context.stroke();
    context.restore();
  }

  // ---- tool belt --------------------------------------------------------------
  function drawToolBelt(state, time) {
    // Message line.
    const color = state.messageKind === 'bad' ? PALETTE.bad : state.messageKind === 'good' ? PALETTE.good : PALETTE.text;
    text(state.message, TOOLBAR.x, 630, 18, color, 'left');

    for (let i = 0; i < TOOLS.length; i += 1) {
      const tool = TOOLS[i];
      const rect = { x: TOOLBAR.x + i * 152, y: 636, w: 140, h: 64 };
      const selected = state.tool === i;
      context.fillStyle = selected ? '#ffe9b0' : PALETTE.panel;
      roundRect(rect.x, rect.y, rect.w, rect.h, 10);
      context.fill();
      context.strokeStyle = selected ? '#d9a400' : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 2;
      roundRect(rect.x, rect.y, rect.w, rect.h, 10);
      context.stroke();
      // Key badge.
      context.fillStyle = selected ? '#d9a400' : '#8a7a5c';
      circle(rect.x + 18, rect.y + 18, 11, selected ? '#d9a400' : '#8a7a5c');
      text(tool.key, rect.x + 18, rect.y + 23, 14, '#ffffff', 'center', true);
      text(tool.name, rect.x + 36, rect.y + 23, 17, PALETTE.text, 'left', true);
      text(tool.hint, rect.x + 36, rect.y + 45, 13, PALETTE.muted, 'left');
      if (tool.id === 'water') drawCan(rect.x + 118, rect.y + 44, 0.55, -0.3);
      if (tool.id === 'seed') drawCropIcon(rect.x + 118, rect.y + 52, 16, state.seedType, 4, time);
      if (tool.id === 'harvest') {
        circle(rect.x + 118, rect.y + 44, 9, '#c98a3d');
        context.fillStyle = '#a86a25';
        context.fillRect(rect.x + 106, rect.y + 38, 24, 4);
      }
      if (tool.id === 'shovel') {
        context.strokeStyle = '#8a7a5c';
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(rect.x + 112, rect.y + 56);
        context.lineTo(rect.x + 124, rect.y + 34);
        context.stroke();
        context.fillStyle = '#b9c4d6';
        context.beginPath();
        context.moveTo(rect.x + 124, rect.y + 34);
        context.lineTo(rect.x + 132, rect.y + 42);
        context.lineTo(rect.x + 126, rect.y + 50);
        context.lineTo(rect.x + 118, rect.y + 42);
        context.closePath();
        context.fill();
      }
    }

    // Next Day button.
    context.fillStyle = '#e86a2c';
    roundRect(940, 636, 180, 64, 10);
    context.fill();
    text('Next Day (N)', 1030, 664, 20, '#ffffff', 'center', true);
    text(`Day ${state.day} of ${DAYS_PER_YEAR}`, 1030, 686, 13, '#ffe0c2', 'center');

    text(state.muted ? 'M: sound off' : 'M: sound on', 1140, 660, 14, PALETTE.muted, 'left');
    text('Q: change seed', 1140, 682, 14, PALETTE.muted, 'left');
  }

  function drawParticles(particles) {
    for (const p of particles) {
      const age = p.t / p.life;
      context.globalAlpha = 1 - age;
      text(p.text, p.x, p.y - age * 46, 20, p.color, 'center', true);
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(30, 45, 30, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(x, y, width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 62, 44, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 110 + index * 34, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.accent, 'center', true);
  }

  /** Paint one frame: sky, field, sidebar, tool belt, then a panel for the screen. */
  function draw(state, screen, best, fx) {
    const time = fx.time;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state, time);
    drawField(state, time);
    drawCalendar(state);
    drawInventory(state);
    drawTopBar(state);
    drawToolBelt(state, time);
    drawParticles(fx.particles);

    // The watering can follows the pointer while the water tool is held.
    if (screen === SCREEN_PLAY && state.tool === TOOL_WATER) {
      const m = state.mouse;
      const cx = m.inside ? m.x : plotRect(state.cursor).x + GRID.w / 2;
      const cy = m.inside ? m.y : plotRect(state.cursor).y + GRID.h / 2;
      drawCan(cx + 26, cy - 8, 0.9, -0.25);
      if (m.inside) {
        drawDroplet(cx + 58, cy + 2, 0.9);
        drawDroplet(cx + 52, cy + 14, 0.7);
      }
    }

    if (screen === SCREEN_TITLE) {
      drawPanel('Sunny Patch Garden', [
        'Plant seeds, water them, pick ripe crops and sell them.',
        'Seasons change every 7 days — in-season crops sell for 1.5x!',
        'Move with arrow keys or WASD · Space uses the tool',
        '1-4 switch tools · N next day · V sell all',
        `Best earnings yet: ${best}G`,
      ], 'Press Space or click to start');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The garden will wait for you.'], 'Press P to keep gardening');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The Year Is Over!', [
        `You earned ${state.earned}G and sold ${state.soldCount} crops.`,
        `You picked ${state.harvestedCount} crops in ${DAYS_PER_YEAR} days.`,
        `Best earnings yet: ${best}G`,
      ], 'Press Space or click to plant a new year');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, plotRect, layoutRegions };
}
