// Bean & Bloom Cafe — the renderer: every pixel of the cafe, drawn on one canvas in a
// fixed 1280x720 logical space that scales to the window. Screens: title, play, paused,
// day-end ledger and game over. It also owns the clickable layout: `regionsFor` lists every
// button and plot in the same coordinates it draws, so main.js can answer clicks.

import {
  BARISTA_WAGE, BUILDINGS, BUILD_ORDER, COUNTER, DAY_END_HOUR, DAY_SECONDS, DAY_START_HOUR,
  DOOR, FIELD, GOAL_MONEY, PALETTE, PLOTS, PRODUCTS, RENT_PER_DAY, SERVICE_SECONDS, TOTAL_DAYS,
} from './config.js';
import { isWeekend } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DAY_END = 'dayend';
export const SCREEN_OVER = 'over';

const PANEL = { x: 968, y: 64, w: 304, h: 568 };
const BOTTOM = { x: 0, y: 640, w: 1280, h: 80 };
const TOPBAR = { x: 0, y: 0, w: 1280, h: 56 };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.floor(FIELD.width * scale);
    canvas.height = Math.floor(FIELD.height * scale);
    canvas.style.width = `${canvas.width}px`;
    canvas.style.height = `${canvas.height}px`;
  }

  function toLogical(px, py, rectW, rectH) {
    return { x: (px / rectW) * FIELD.width, y: (py / rectH) * FIELD.height };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, weight = '600', align = 'left') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function money(n) {
    const sign = n < 0 ? '-' : '';
    return `${sign}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
  }

  function clockText(state) {
    const hours = DAY_START_HOUR + (state.clock / DAY_SECONDS) * (DAY_END_HOUR - DAY_START_HOUR);
    const h = Math.floor(hours);
    const m = Math.floor((hours - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function drawTopBar(state) {
    ctx.fillStyle = PALETTE.topbar;
    ctx.fillRect(TOPBAR.x, TOPBAR.y, TOPBAR.w, TOPBAR.h);
    ctx.fillStyle = '#243d30';
    ctx.fillRect(0, 52, 1280, 4);
    text('☕ BEAN & BLOOM CAFÉ', 20, 36, 22, PALETTE.topbarText, '800');
    text(money(state.money), 330, 37, 26, state.money < 0 ? '#ff8a7a' : PALETTE.gold, '800');
    text(`Day ${state.day} / ${TOTAL_DAYS}`, 500, 36, 19, PALETTE.topbarText, '700');
    text(`🕐 ${clockText(state)}`, 620, 36, 19, PALETTE.topbarText, '700');
    const weather = state.weather === 'sunny' ? '☀️ Sunny' : state.weather === 'cloudy' ? '☁️ Cloudy' : '🌧️ Rainy';
    text(weather, 730, 36, 19, PALETTE.topbarText, '700');
    text(`♥ ${Math.round(state.happiness)}%`, 880, 36, 19, state.happiness < 50 ? '#ff8a7a' : '#ffb3c2', '700');
    // Goal progress: a strip that fills as the cafe's cash climbs toward $3,000.
    const goalW = 150;
    const gx = 1010;
    ctx.fillStyle = '#1d3328';
    roundRect(gx, 18, goalW, 20, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    const fill = Math.min(1, Math.max(0, state.money / GOAL_MONEY));
    if (fill > 0) {
      roundRect(gx, 18, goalW * fill, 20, 10);
      ctx.fill();
    }
    text(`Goal ${money(state.money)} / ${money(GOAL_MONEY)}`, gx + goalW / 2, 52, 12, PALETTE.topbarText, '700', 'center');
    if (state.event !== 'none') {
      text(`★ ${state.event === 'festival' ? 'Street Festival!' : state.event === 'critic' ? 'Food Critic!' : 'Bean Shortage'}`, 1170, 36, 14, PALETTE.gold, '700', 'right');
    }
  }

  function drawFloor(state, ui) {
    // Walls and wooden floorboards, wall to wall so the scene fills the frame.
    ctx.fillStyle = PALETTE.wall;
    ctx.fillRect(0, 56, 1280, 584);
    ctx.fillStyle = PALETTE.floor;
    ctx.fillRect(24, 64, 1232, 568);
    ctx.fillStyle = PALETTE.floorDark;
    for (let y = 96; y < 632; y += 32) ctx.fillRect(24, y, 1232, 2);
    // Window light on the back wall.
    ctx.fillStyle = 'rgba(255, 233, 168, 0.35)';
    ctx.fillRect(600, 64, 300, 22);
    drawCounter(state);
    drawDoor();
    // The buildable plots, in reading order.
    state.plots.forEach((plot, i) => {
      drawPlot(state, plot, PLOTS[i], i, ui.selectedPlot === i);
    });
    drawStaff(state);
    drawCustomers(state);
    drawParticles(state);
    // Message banner above the floor.
    if (state.messageT > 0 && state.message) {
      ctx.fillStyle = 'rgba(47, 79, 62, 0.92)';
      const w = Math.min(880, ctx.measureText(state.message).width + 400);
      roundRect(480 - w / 2, 600, w, 30, 15);
      ctx.fill();
      text(state.message, 480, 620, 14, PALETTE.topbarText, '600', 'center');
    }
  }

  function drawCounter(state) {
    // The label sits on the wall above the counter, clear of the staff behind it.
    text('SERVICE COUNTER', COUNTER.x + 8, COUNTER.y - 8, 12, PALETTE.muted, '800');
    ctx.fillStyle = PALETTE.counter;
    roundRect(COUNTER.x, COUNTER.y, COUNTER.w, COUNTER.h, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.counterTop;
    ctx.fillRect(COUNTER.x + 4, COUNTER.y + 4, COUNTER.w - 8, 12);
    // Cups and a till on the counter.
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = '#fdf6e3';
      ctx.fillRect(COUNTER.x + 330 + i * 26, COUNTER.y + 22, 16, 14);
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(COUNTER.x + 333 + i * 26, COUNTER.y + 25, 10, 6);
    }
    ctx.fillStyle = '#2f4f3e';
    ctx.fillRect(COUNTER.x + 430, COUNTER.y + 18, 34, 22);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(COUNTER.x + 438, COUNTER.y + 24, 18, 10);
  }

  function drawDoor() {
    ctx.fillStyle = '#5b3a1e';
    ctx.fillRect(DOOR.x - 6, DOOR.y - 46, DOOR.w + 12, 52);
    ctx.fillStyle = '#2c1e10';
    ctx.fillRect(DOOR.x, DOOR.y - 40, DOOR.w, 46);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(DOOR.x + DOOR.w - 14, DOOR.y - 18, 4, 0, Math.PI * 2);
    ctx.fill();
    text('DOOR', DOOR.x + DOOR.w / 2, DOOR.y - 50, 11, PALETTE.text, '800', 'center');
  }

  function drawPlot(state, plot, rect, index, selected) {
    if (!plot.building) {
      ctx.fillStyle = PALETTE.plotEmpty;
      roundRect(rect.x, rect.y, rect.w, rect.h, 12);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.gold : PALETTE.plotEdge;
      ctx.lineWidth = selected ? 4 : 2;
      ctx.setLineDash([8, 6]);
      roundRect(rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6, 10);
      ctx.stroke();
      ctx.setLineDash([]);
      text('EMPTY PLOT', rect.x + rect.w / 2, rect.y + rect.h / 2 - 8, 15, PALETTE.muted, '800', 'center');
      text('Click to build', rect.x + rect.w / 2, rect.y + rect.h / 2 + 16, 13, PALETTE.muted, '600', 'center');
      text('+', rect.x + rect.w / 2, rect.y + rect.h / 2 + 52, 30, '#c9a86a', '800', 'center');
      return;
    }
    const def = BUILDINGS[plot.building.type];
    ctx.fillStyle = '#e8d5ae';
    roundRect(rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.gold : '#8a6a42';
    ctx.lineWidth = selected ? 4 : 2;
    roundRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 10);
    ctx.stroke();
    drawBuilding(plot.building.type, plot.building.level, rect);
    // Name plate under the building.
    ctx.fillStyle = 'rgba(51, 38, 26, 0.85)';
    roundRect(rect.x + 14, rect.y + rect.h - 30, rect.w - 28, 22, 11);
    ctx.fill();
    text(`${def.short}${plot.building.level === 2 ? ' ★ Lv2' : ''}`, rect.x + rect.w / 2, rect.y + rect.h - 15, 13, '#fdf6e3', '800', 'center');
  }

  /** Each building type has its own silhouette, drawn from shapes alone. */
  function drawBuilding(type, level, rect) {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2 - 6;
    if (type === 'table') {
      // Two chairs and a round table with a vase.
      ctx.fillStyle = '#7a4a2b';
      ctx.fillRect(cx - 62, cy - 8, 26, 40);
      ctx.fillRect(cx + 36, cy - 8, 26, 40);
      ctx.fillStyle = '#a9713f';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, 44, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fdf6e3';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 36, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c25a7a';
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7fb069';
      ctx.fillRect(cx - 1, cy - 14, 2, 8);
    } else if (type === 'espresso') {
      // A dark machine with cups, steam and a portafilter.
      ctx.fillStyle = '#3a3a44';
      roundRect(cx - 58, cy - 34, 116, 62, 8);
      ctx.fill();
      ctx.fillStyle = '#c9a86a';
      ctx.fillRect(cx - 58, cy - 34, 116, 10);
      ctx.fillStyle = '#fdf6e3';
      for (let i = 0; i < 3; i += 1) ctx.fillRect(cx - 44 + i * 34, cy + 8, 18, 14);
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(cx - 20, cy - 6, 40, 8);
      ctx.strokeStyle = 'rgba(253, 246, 227, 0.8)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(cx - 40 + i * 34, cy - 36);
        ctx.quadraticCurveTo(cx - 34 + i * 34, cy - 52, cx - 40 + i * 34, cy - 62);
        ctx.stroke();
      }
      if (level === 2) drawStar(cx + 48, cy - 44, 10, PALETTE.gold);
    } else if (type === 'pastry') {
      // A striped awning over a glass case of pastries.
      ctx.fillStyle = '#e07840';
      ctx.beginPath();
      ctx.moveTo(cx - 62, cy - 40);
      ctx.lineTo(cx + 62, cy - 40);
      ctx.lineTo(cx + 52, cy - 18);
      ctx.lineTo(cx - 52, cy - 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fdf6e3';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 40 - 12, cy - 40);
        ctx.lineTo(cx + i * 40 + 12, cy - 40);
        ctx.lineTo(cx + i * 40 + 9, cy - 18);
        ctx.lineTo(cx + i * 40 - 9, cy - 18);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(190, 225, 240, 0.75)';
      roundRect(cx - 56, cy - 16, 112, 48, 6);
      ctx.fill();
      ctx.strokeStyle = '#8a6a42';
      ctx.lineWidth = 2;
      roundRect(cx - 56, cy - 16, 112, 48, 6);
      ctx.stroke();
      // Croissants: golden arcs in the case.
      ctx.fillStyle = '#e0a458';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(cx - 36 + i * 36, cy + 12, 12, Math.PI, 0);
        ctx.fill();
      }
      if (level === 2) drawStar(cx + 48, cy - 48, 10, PALETTE.gold);
    } else if (type === 'tea') {
      // A cart with big wheels, a boba cup and a parasol.
      ctx.fillStyle = '#3d9b8f';
      roundRect(cx - 56, cy - 10, 112, 40, 8);
      ctx.fill();
      ctx.fillStyle = '#fdf6e3';
      ctx.fillRect(cx - 48, cy - 2, 96, 6);
      ctx.fillStyle = '#33261a';
      ctx.beginPath();
      ctx.arc(cx - 38, cy + 36, 12, 0, Math.PI * 2);
      ctx.arc(cx + 38, cy + 36, 12, 0, Math.PI * 2);
      ctx.fill();
      // The boba cup.
      ctx.fillStyle = '#f7d774';
      roundRect(cx - 14, cy - 44, 28, 36, 6);
      ctx.fill();
      ctx.fillStyle = '#5b3a1e';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(cx - 8 + i * 8, cy - 12, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#c0392b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + 6, cy - 44);
      ctx.lineTo(cx + 14, cy - 62);
      ctx.stroke();
      // Parasol.
      ctx.fillStyle = '#e07840';
      ctx.beginPath();
      ctx.moveTo(cx - 56, cy - 52);
      ctx.quadraticCurveTo(cx, cy - 78, cx + 56, cy - 52);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7a4a2b';
      ctx.fillRect(cx - 1, cy - 52, 2, 42);
      if (level === 2) drawStar(cx + 48, cy - 58, 10, PALETTE.gold);
    } else if (type === 'patio') {
      // Green turf, a striped umbrella, chairs and potted plants.
      ctx.fillStyle = '#7fb069';
      roundRect(rect.x + 8, rect.y + 8, rect.w - 16, rect.h - 16, 10);
      ctx.fill();
      ctx.fillStyle = '#fdf6e3';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 14, 30, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7a4a2b';
      ctx.fillRect(cx - 30, cy + 2, 12, 24);
      ctx.fillRect(cx + 18, cy + 2, 12, 24);
      // Umbrella.
      ctx.fillStyle = '#e07840';
      ctx.beginPath();
      ctx.moveTo(cx - 46, cy - 6);
      ctx.quadraticCurveTo(cx, cy - 52, cx + 46, cy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fdf6e3';
      ctx.beginPath();
      ctx.moveTo(cx - 15, cy - 6);
      ctx.quadraticCurveTo(cx, cy - 46, cx + 15, cy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7a4a2b';
      ctx.fillRect(cx - 1, cy - 6, 2, 34);
      // Potted plants.
      ctx.fillStyle = '#c25a7a';
      ctx.fillRect(rect.x + 14, rect.y + rect.h - 34, 14, 12);
      ctx.fillStyle = '#3d9b8f';
      ctx.fillRect(rect.x + rect.w - 28, rect.y + rect.h - 34, 14, 12);
      if (level === 2) drawStar(cx + 52, cy - 40, 10, PALETTE.gold);
    } else if (type === 'flowers') {
      // A stall with an awning and three bright bouquets.
      ctx.fillStyle = '#8a6fc2';
      ctx.beginPath();
      ctx.moveTo(cx - 58, cy - 42);
      ctx.lineTo(cx + 58, cy - 42);
      ctx.lineTo(cx + 48, cy - 20);
      ctx.lineTo(cx - 48, cy - 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fdf6e3';
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy - 42);
      ctx.lineTo(cx + 20, cy - 42);
      ctx.lineTo(cx + 16, cy - 20);
      ctx.lineTo(cx - 16, cy - 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7a4a2b';
      ctx.fillRect(cx - 52, cy - 18, 104, 8);
      const colors = ['#c25a7a', '#f2c94c', '#e07840'];
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = colors[i];
        for (let p = 0; p < 5; p += 1) {
          ctx.beginPath();
          ctx.arc(cx - 36 + i * 36 + (p - 2) * 5, cy - 26 - Math.abs(p - 2) * -4, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#7fb069';
        ctx.fillRect(cx - 38 + i * 36, cy - 14, 4, 12);
      }
      if (level === 2) drawStar(cx + 48, cy - 48, 10, PALETTE.gold);
    }
  }

  function drawStar(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = x + Math.cos(angle) * rad;
      const py = y + Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawStaff(state) {
    for (const m of state.staff) {
      const bob = m.state === 'serving' ? Math.sin(Date.now() / 90) * 1.5 : 0;
      ctx.fillStyle = '#2f4f3e';
      ctx.beginPath();
      ctx.arc(m.x, m.y + 12 + bob, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2c9a0';
      ctx.beginPath();
      ctx.arc(m.x, m.y - 6 + bob, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fdf6e3';
      ctx.beginPath();
      ctx.arc(m.x, m.y - 10 + bob, 9, Math.PI, 0);
      ctx.fill();
      text(m.name, m.x, m.y + 34, 11, PALETTE.text, '700', 'center');
      if (m.state === 'serving') {
        const total = SERVICE_SECONDS;
        const frac = Math.max(0, m.serveT / total);
        ctx.fillStyle = 'rgba(51, 38, 26, 0.7)';
        roundRect(m.x - 20, m.y - 30, 40, 6, 3);
        ctx.fill();
        ctx.fillStyle = PALETTE.gold;
        roundRect(m.x - 20, m.y - 30, 40 * (1 - frac), 6, 3);
        ctx.fill();
      }
    }
  }

  function drawCustomers(state) {
    for (const c of state.customers) {
      const bob = Math.abs(Math.sin(c.bob)) * 2;
      const y = c.y - (c.phase === 'enter' || c.phase === 'leave' ? bob : 0);
      // Body and head.
      ctx.fillStyle = c.shirt;
      ctx.beginPath();
      ctx.arc(c.x, y + 10, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2c9a0';
      ctx.beginPath();
      ctx.arc(c.x, y - 6, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.hair;
      ctx.beginPath();
      ctx.arc(c.x, y - 9, 9, Math.PI, 0);
      ctx.fill();
      // Mood: a smile for happy guests, a red mark for angry ones.
      if (c.mood === 'angry') {
        text('!', c.x, y - 24, 16, '#c0392b', '800', 'center');
      } else if (c.mood === 'happy') {
        ctx.strokeStyle = '#33261a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(c.x, y - 7, 4, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
      // Order bubble while queuing or being served.
      if (c.phase === 'queue' || c.phase === 'service') {
        drawOrderBubble(c.x + 14, y - 34, c.order);
      }
      // Patience ring while waiting in line.
      if (c.phase === 'queue') {
        const frac = Math.max(0, c.patience / 26);
        ctx.strokeStyle = frac > 0.5 ? '#7fb069' : frac > 0.25 ? '#e0a458' : '#c0392b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(c.x, y - 6, 16, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        ctx.stroke();
      }
      // Names only when the guest has room: a packed queue would print over itself.
      const crowded = state.customers.some(
        (o) => o !== c && Math.abs(o.x - c.x) < 30 && Math.abs(o.y - c.y) < 24,
      );
      if (!crowded) text(c.name, c.x, y + 30, 10, PALETTE.text, '600', 'center');
    }
  }

  /** A small speech bubble showing what the customer wants: cup, pastry, boba or flower. */
  function drawOrderBubble(x, y, product) {
    ctx.fillStyle = '#fdf6e3';
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.stroke();
    if (product === 'coffee') {
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(x - 5, y - 4, 10, 9);
      ctx.fillStyle = '#fdf6e3';
      ctx.fillRect(x - 5, y - 6, 10, 3);
    } else if (product === 'pastry') {
      ctx.fillStyle = '#e0a458';
      ctx.beginPath();
      ctx.arc(x, y + 2, 7, Math.PI, 0);
      ctx.fill();
    } else if (product === 'tea') {
      ctx.fillStyle = '#f7d774';
      ctx.fillRect(x - 5, y - 6, 10, 12);
      ctx.fillStyle = '#5b3a1e';
      ctx.beginPath();
      ctx.arc(x - 2, y + 2, 2, 0, Math.PI * 2);
      ctx.arc(x + 3, y + 3, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#c25a7a';
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f2c94c';
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(state) {
    for (const coin of state.coins) {
      ctx.globalAlpha = Math.max(0, coin.life);
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(coin.x, coin.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a1762a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(coin.x, coin.y, 9, 0, Math.PI * 2);
      ctx.stroke();
      text('$', coin.x, coin.y + 4, 11, '#7a5a10', '800', 'center');
      ctx.globalAlpha = 1;
    }
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      text(f.text, f.x, f.y, 14, f.color, '800', 'center');
      ctx.globalAlpha = 1;
    }
  }

  function drawPanel(state, ui) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
    ctx.stroke();
    const px = PANEL.x + 16;
    const pw = PANEL.w - 32;
    if (ui.selectedPlot >= 0) {
      const plot = state.plots[ui.selectedPlot];
      if (!plot.building) {
        text(`BUILD ON PLOT ${ui.selectedPlot + 1}`, px, PANEL.y + 30, 17, PALETTE.text, '800');
        text('Pick a building — it opens at once.', px, PANEL.y + 52, 13, PALETTE.muted, '600');
        let y = PANEL.y + 66;
        for (const key of BUILD_ORDER) {
          const def = BUILDINGS[key];
          const afford = state.money >= def.cost;
          const h = 72;
          ctx.fillStyle = afford ? '#ffffff' : '#efe6d2';
          roundRect(px, y, pw, h, 10);
          ctx.fill();
          ctx.strokeStyle = afford ? PALETTE.panelEdge : '#d8cbb2';
          ctx.lineWidth = 1.5;
          roundRect(px, y, pw, h, 10);
          ctx.stroke();
          text(def.name, px + 12, y + 22, 16, afford ? PALETTE.text : PALETTE.muted, '800');
          text(`$${def.cost}  ·  upkeep $${def.upkeep}/day  ·  appeal +${def.appeal}`, px + 12, y + 42, 12, PALETTE.muted, '600');
          text(def.blurb, px + 12, y + 60, 11, PALETTE.muted, '600');
          y += h + 8;
        }
        text('Click a card to build it. Esc closes.', px, y + 8, 12, PALETTE.muted, '600');
      } else {
        const def = BUILDINGS[plot.building.type];
        text(def.name.toUpperCase(), px, PANEL.y + 30, 17, PALETTE.text, '800');
        text(plot.building.level === 2 ? 'Level 2 — fully upgraded' : 'Level 1', px, PANEL.y + 52, 13, PALETTE.muted, '600');
        text(def.blurb, px, PANEL.y + 76, 13, PALETTE.text, '600');
        let y = PANEL.y + 104;
        text(`Upkeep  $${def.upkeep} / day`, px, y, 14, PALETTE.text, '700');
        y += 24;
        text(`Appeal  +${def.appeal + (plot.building.level === 2 ? 2 : 0)}`, px, y, 14, PALETTE.text, '700');
        y += 24;
        if (def.seats) text(`Seats  ${def.seats * (plot.building.level === 2 ? 2 : 1)} guests`, px, y, 14, PALETTE.text, '700');
        else text(`Sells  ${PRODUCTS[def.product].name} for $${state.prices[def.product]}`, px, y, 14, PALETTE.text, '700');
        y += 44;
        if (plot.building.level === 1) {
          drawButton(px, y, pw, 40, `⬆ Upgrade — $${def.level2Cost}`, state.money >= def.level2Cost, 'upgrade');
          y += 52;
        }
        drawButton(px, y, pw, 40, `Sell — get $${Math.floor((def.cost + (plot.building.level === 2 ? def.level2Cost : 0)) / 2)} back`, true, 'sell');
        y += 60;
        text('Tip: seats let guests linger and order', px, y, 12, PALETTE.muted, '600');
        text('a second drink. Upgrades serve faster.', px, y + 18, 12, PALETTE.muted, '600');
      }
      return;
    }
    // No plot selected: the cafe overview — staff, prices and the day's costs.
    text('YOUR CAFÉ', px, PANEL.y + 30, 17, PALETTE.text, '800');
    text(`${state.staff.length} staff · ${state.plots.filter((p) => p.building).length} buildings · ${state.customers.length} guests inside`, px, PANEL.y + 52, 12, PALETTE.muted, '600');
    let y = PANEL.y + 72;
    text('STAFF', px, y, 13, PALETTE.muted, '800');
    y += 22;
    for (const m of state.staff) {
      text(`• ${m.name}${m.owner ? ' (you, the owner)' : ''} — ${m.state === 'serving' ? 'serving…' : 'ready'}`, px, y, 14, PALETTE.text, '600');
      y += 22;
    }
    if (state.staff.length < 5) {
      drawButton(px, y, pw, 38, `+ Hire barista — $25 fee, $${BARISTA_WAGE}/day`, state.money >= 25, 'hire');
      y += 50;
    } else {
      text('Full team — 4 baristas plus you.', px, y, 13, PALETTE.muted, '600');
      y += 30;
    }
    y += 8;
    text('MENU PRICES', px, y, 13, PALETTE.muted, '800');
    y += 24;
    for (const key of Object.keys(PRODUCTS)) {
      const product = PRODUCTS[key];
      text(`${product.name}`, px, y + 15, 14, PALETTE.text, '700');
      text(`$${state.prices[key]}`, px + 150, y + 15, 14, PALETTE.text, '800');
      drawSmallButton(px + 190, y, 34, 26, '−', 'price:' + key + ':-1');
      drawSmallButton(px + 230, y, 34, 26, '+', 'price:' + key + ':+1');
      y += 34;
    }
    y += 6;
    text('DAILY COSTS', px, y, 13, PALETTE.muted, '800');
    y += 22;
    const upkeep = state.plots.reduce((sum, p) => sum + (p.building ? BUILDINGS[p.building.type].upkeep : 0), 0);
    const wages = state.staff.filter((m) => !m.owner).length * BARISTA_WAGE;
    text(`Upkeep $${upkeep}  ·  Wages $${wages}  ·  Rent $${RENT_PER_DAY}`, px, y, 13, PALETTE.text, '600');
    y += 24;
    text(`Today: ${state.today.served} served, ${state.today.lost} walked out`, px, y, 13, PALETTE.text, '600');
    y += 24;
    text(`Revenue today ${money(state.today.revenue)}`, px, y, 13, moneyColor(state.today.revenue), '700');
    y += 30;
    text('Click a plot on the floor to build.', px, y, 12, PALETTE.muted, '600');
    text('Weekends are busy — staff up!', px, y + 18, 12, PALETTE.muted, '600');
  }

  function moneyColor(n) {
    return n >= 0 ? PALETTE.money : PALETTE.danger;
  }

  function drawButton(x, y, w, h, label, enabled, id) {
    ctx.fillStyle = enabled ? PALETTE.button : '#b9ac96';
    roundRect(x, y, w, h, 9);
    ctx.fill();
    text(label, x + w / 2, y + h / 2 + 5, 14, PALETTE.buttonText, '700', 'center');
  }

  function drawSmallButton(x, y, w, h, label, id) {
    ctx.fillStyle = PALETTE.button;
    roundRect(x, y, w, h, 7);
    ctx.fill();
    text(label, x + w / 2, y + h / 2 + 5, 15, PALETTE.buttonText, '800', 'center');
  }

  function drawBottomBar(state, ui) {
    ctx.fillStyle = '#e8d5ae';
    ctx.fillRect(BOTTOM.x, BOTTOM.y, BOTTOM.w, BOTTOM.h);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 640, 1280, 2);
    const labels = ['⏸ Pause', '▶ 1×', '▶▶ 2×', '▶▶▶ 3×'];
    let x = 20;
    for (let i = 0; i < 4; i += 1) {
      const active = (i === 0 && ui.speed === 0) || (i > 0 && ui.speed === i);
      ctx.fillStyle = active ? PALETTE.button : '#fdf6e3';
      roundRect(x, 656, 92, 40, 9);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 1.5;
      roundRect(x, 656, 92, 40, 9);
      ctx.stroke();
      text(labels[i], x + 46, 681, 14, active ? PALETTE.buttonText : PALETTE.text, '700', 'center');
      x += 100;
    }
    // End Day and sound.
    ctx.fillStyle = '#c25a3a';
    roundRect(440, 656, 120, 40, 9);
    ctx.fill();
    text('🌙 End Day (N)', 500, 681, 14, '#fdf6e3', '700', 'center');
    ctx.fillStyle = '#fdf6e3';
    roundRect(580, 656, 60, 40, 9);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(580, 656, 60, 40, 9);
    ctx.stroke();
    text(ui.muted ? '🔇' : '🔊', 610, 681, 16, PALETTE.text, '700', 'center');
    text('Click a plot to build  ·  B build menu  ·  Space pause  ·  M sound', 680, 681, 14, PALETTE.muted, '600');
  }

  function drawTitle(state, best) {
    drawFloor(state, { selectedPlot: -1, speed: 1, muted: false });
    ctx.fillStyle = 'rgba(28, 20, 12, 0.55)';
    ctx.fillRect(0, 56, 1280, 664);
    ctx.fillStyle = PALETTE.panel;
    roundRect(290, 130, 700, 440, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(290, 130, 700, 440, 18);
    ctx.stroke();
    text('☕', 640, 220, 54, PALETTE.text, '800', 'center');
    text('BEAN & BLOOM', 640, 280, 54, PALETTE.text, '800', 'center');
    text('A cozy café tycoon', 640, 316, 24, PALETTE.accent, '700', 'center');
    text('Open a little café. Build espresso bars, pastry cases and', 640, 366, 17, PALETTE.text, '600', 'center');
    text('garden patios. Serve a queue of hungry guests, hire baristas,', 640, 390, 17, PALETTE.text, '600', 'center');
    text('set your prices — and reach $3,000 by the end of Day 14.', 640, 414, 17, PALETTE.text, '600', 'center');
    text('Rainy days are slow. Weekends are packed. A food critic', 640, 448, 15, PALETTE.muted, '600', 'center');
    text('may drop by — happy guests tip extra.', 640, 470, 15, PALETTE.muted, '600', 'center');
    ctx.fillStyle = PALETTE.button;
    roundRect(490, 492, 300, 52, 12);
    ctx.fill();
    text('▶  OPEN THE CAFÉ', 640, 525, 20, PALETTE.buttonText, '800', 'center');
    if (best > 0) text(`Best final profit so far: $${best.toLocaleString('en-US')}`, 640, 556, 14, PALETTE.muted, '600', 'center');
  }

  function ledgerRow(label, value, y, bold, color) {
    text(label, 420, y, 17, PALETTE.text, bold ? '800' : '600');
    text(value, 860, y, 17, color ?? PALETTE.text, bold ? '800' : '600', 'right');
  }

  function drawDayEnd(state) {
    drawFloor(state, { selectedPlot: -1, speed: 0, muted: false });
    ctx.fillStyle = 'rgba(28, 20, 12, 0.55)';
    ctx.fillRect(0, 56, 1280, 664);
    const l = state.dayEnded;
    ctx.fillStyle = PALETTE.panel;
    roundRect(340, 110, 600, 470, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(340, 110, 600, 470, 18);
    ctx.stroke();
    text(`DAY ${l.day} — PROFIT & LOSS`, 640, 160, 26, PALETTE.text, '800', 'center');
    text(isWeekend(l.day) ? 'A busy weekend day.' : 'The cafe is closed for the night.', 640, 188, 14, PALETTE.muted, '600', 'center');
    let y = 232;
    ledgerRow('Guests served', `${l.served}  ·  ${l.lost} walked out`, y, false);
    y += 36;
    ledgerRow('Revenue', money(l.revenue), y, false, PALETTE.money);
    y += 36;
    ledgerRow('Ingredients', `− ${money(l.ingredients)}`, y, false, PALETTE.danger);
    y += 36;
    ledgerRow('Building upkeep', `− ${money(l.upkeep)}`, y, false, PALETTE.danger);
    y += 36;
    ledgerRow('Staff wages', `− ${money(l.wages)}`, y, false, PALETTE.danger);
    y += 36;
    ledgerRow('Rent', `− ${money(l.rent)}`, y, false, PALETTE.danger);
    y += 40;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(420, y - 14);
    ctx.lineTo(860, y - 14);
    ctx.stroke();
    ledgerRow(`Day ${l.day} profit`, `${l.profit >= 0 ? '+' : '−'} ${money(Math.abs(l.profit))}`, y, true, moneyColor(l.profit));
    y += 40;
    ledgerRow('Cash in the till', money(l.money), y, true, l.money < 0 ? PALETTE.danger : PALETTE.text);
    y += 40;
    const toGoal = Math.max(0, GOAL_MONEY - l.money);
    text(toGoal === 0 ? 'Goal reached — the café is a hit!' : `${money(toGoal)} to go until the $3,000 goal`, 640, y, 15, PALETTE.accent, '700', 'center');
    ctx.fillStyle = PALETTE.button;
    roundRect(490, 516, 300, 48, 12);
    ctx.fill();
    text(l.day >= TOTAL_DAYS ? 'SEE THE FINAL RESULT' : `▶  START DAY ${l.day + 1}`, 640, 547, 17, PALETTE.buttonText, '800', 'center');
  }

  function drawOver(state, best) {
    drawFloor(state, { selectedPlot: -1, speed: 0, muted: false });
    ctx.fillStyle = 'rgba(28, 20, 12, 0.6)';
    ctx.fillRect(0, 56, 1280, 664);
    ctx.fillStyle = PALETTE.panel;
    roundRect(320, 140, 640, 420, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(320, 140, 640, 420, 18);
    ctx.stroke();
    if (state.gameOver === 'win') {
      text('🏆', 640, 230, 54, PALETTE.text, '800', 'center');
      text('CAFÉ TYCOON!', 640, 292, 44, PALETTE.text, '800', 'center');
      text(`You reached ${money(state.money)} by Day 14 — Bean & Bloom is the`, 640, 336, 17, PALETTE.text, '600', 'center');
      text('talk of the town. The little café made it big.', 640, 360, 17, PALETTE.text, '600', 'center');
    } else if (state.gameOver === 'bankrupt') {
      text('💸', 640, 230, 54, PALETTE.text, '800', 'center');
      text('THE CAFÉ CLOSED', 640, 292, 40, PALETTE.text, '800', 'center');
      text('The till ran dry and the landlord changed the locks.', 640, 336, 17, PALETTE.text, '600', 'center');
      text('A cheaper start — fewer buildings, more baristas — goes further.', 640, 360, 17, PALETTE.text, '600', 'center');
    } else {
      text('🌙', 640, 230, 54, PALETTE.text, '800', 'center');
      text('DAY 14 IS OVER', 640, 292, 40, PALETTE.text, '800', 'center');
      text(`The café made ${money(state.money)} — short of the $3,000 goal.`, 640, 336, 17, PALETTE.text, '600', 'center');
      text('Build earlier, staff the rush hours, and mind the prices.', 640, 360, 17, PALETTE.text, '600', 'center');
    }
    text(`Guests served: ${state.stats.served}  ·  Walked out: ${state.stats.lost}  ·  Buildings: ${state.plots.filter((p) => p.building).length}`, 640, 404, 15, PALETTE.muted, '600', 'center');
    if (best > 0) text(`Best final profit so far: $${best.toLocaleString('en-US')}`, 640, 432, 14, PALETTE.muted, '600', 'center');
    ctx.fillStyle = PALETTE.button;
    roundRect(490, 468, 300, 52, 12);
    ctx.fill();
    text('↻  PLAY AGAIN', 640, 501, 19, PALETTE.buttonText, '800', 'center');
  }

  /** Every clickable rectangle on the current screen, in the coordinates it is drawn. */
  function regionsFor(state, ui) {
    const regions = [];
    if (ui.screen === SCREEN_TITLE) {
      regions.push({ id: 'start', x: 0, y: 0, w: 1280, h: 720 });
      return regions;
    }
    if (ui.screen === SCREEN_DAY_END) {
      regions.push({ id: 'continue', x: 490, y: 516, w: 300, h: 48 });
      return regions;
    }
    if (ui.screen === SCREEN_OVER) {
      regions.push({ id: 'restart', x: 490, y: 468, w: 300, h: 52 });
      return regions;
    }
    // Play and paused: plots, panel buttons and the bottom bar.
    state.plots.forEach((plot, i) => {
      regions.push({ id: `plot:${i}`, x: PLOTS[i].x, y: PLOTS[i].y, w: PLOTS[i].w, h: PLOTS[i].h });
    });
    if (ui.selectedPlot >= 0) {
      const plot = state.plots[ui.selectedPlot];
      const px = PANEL.x + 16;
      const pw = PANEL.w - 32;
      if (!plot.building) {
        let y = PANEL.y + 66;
        for (const key of BUILD_ORDER) {
          regions.push({ id: `build:${key}`, x: px, y, w: pw, h: 72 });
          y += 80;
        }
      } else {
        const def = BUILDINGS[plot.building.type];
        let y = PANEL.y + 148;
        if (plot.building.level === 1) {
          regions.push({ id: 'upgrade', x: px, y, w: pw, h: 40 });
          y += 52;
        }
        regions.push({ id: 'sell', x: px, y, w: pw, h: 40 });
      }
    } else {
      const px = PANEL.x + 16;
      const pw = PANEL.w - 32;
      let y = PANEL.y + 72;
      y += 22;
      y += state.staff.length * 22;
      if (state.staff.length < 5) {
        regions.push({ id: 'hire', x: px, y, w: pw, h: 38 });
        y += 50;
      } else {
        y += 30;
      }
      y += 8 + 24;
      for (const key of Object.keys(PRODUCTS)) {
        regions.push({ id: `price:${key}:-1`, x: px + 190, y, w: 34, h: 26 });
        regions.push({ id: `price:${key}:+1`, x: px + 230, y, w: 34, h: 26 });
        y += 34;
      }
    }
    regions.push({ id: 'speed:0', x: 20, y: 656, w: 92, h: 40 });
    regions.push({ id: 'speed:1', x: 120, y: 656, w: 92, h: 40 });
    regions.push({ id: 'speed:2', x: 220, y: 656, w: 92, h: 40 });
    regions.push({ id: 'speed:3', x: 320, y: 656, w: 92, h: 40 });
    regions.push({ id: 'endday', x: 440, y: 656, w: 120, h: 40 });
    regions.push({ id: 'sound', x: 580, y: 656, w: 60, h: 40 });
    return regions;
  }

  return {
    resize,
    toLogical,
    regionsFor,
    draw(state, screen, best, ui) {
      resize();
      const scale = canvas.width / FIELD.width;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = PALETTE.topbar;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      if (screen === SCREEN_TITLE) {
        drawTitle(state, best);
      } else if (screen === SCREEN_DAY_END) {
        drawTopBar(state);
        drawDayEnd(state);
      } else if (screen === SCREEN_OVER) {
        drawTopBar(state);
        drawOver(state, best);
      } else {
        drawTopBar(state);
        drawFloor(state, ui);
        drawPanel(state, ui);
        drawBottomBar(state, ui);
        if (screen === SCREEN_PAUSED) {
          ctx.fillStyle = 'rgba(28, 20, 12, 0.45)';
          ctx.fillRect(0, 56, 1280, 584);
          text('⏸ PAUSED', 640, 360, 44, '#fdf6e3', '800', 'center');
          text('Space or P to keep serving', 640, 396, 17, '#fdf6e3', '600', 'center');
        }
      }
    },
  };
}
