// The screenshot scenes behind ?shot=title|build|customers|profit. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by the autopilot
// (buy buildings when affordable, hire when the queue backs up), so the frame is what a real
// game looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { autoManage } from './world.js';
import { SCREEN_DAY_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Run the world forward `seconds` of game time, letting the autopilot manage the cafe. */
function runFor(world, seconds) {
  // A few extra steps: 1/60 s does not divide a day exactly in floating point, so a bare
  // count can stop a hair short of closing time.
  const steps = Math.floor(seconds / STEP) + 120;
  for (let i = 0; i < steps; i += 1) {
    if (i % 60 === 0) autoManage(world);
    world.step(STEP);
    if (world.state.dayEnded || world.state.gameOver) break;
  }
}

/** Run the world forward without the autopilot: the cafe stays exactly as staged. */
function runPlain(world, seconds) {
  const steps = Math.floor(seconds / STEP) + 5;
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP);
    if (world.state.dayEnded || world.state.gameOver) break;
  }
}

function richStart(world) {
  // A cafe already coming alive behind the title: a pastry case, a second table, a patio
  // and a flower stall, paid for out of a staging purse, then the till put back to $500.
  const s = world.state;
  s.money = 9999;
  world.buildAt(1, 'pastry');
  world.buildAt(2, 'table');
  world.buildAt(5, 'patio');
  world.buildAt(3, 'flowers');
  runFor(world, 9);
  s.money = 500;
  s.message = '';
  s.messageT = 0;
}

/**
 * Set `world` to the named scene and return the screen to draw and the UI state (which plot
 * is selected, which speed) the shot needs.
 */
export function stageShot(name, world) {
  world.reset();
  const ui = { selectedPlot: -1, speed: 1, muted: false };
  if (name === 'build') {
    const s = world.state;
    s.money = 9999;
    world.buildAt(1, 'pastry');
    world.buildAt(5, 'table');
    s.money = 620;
    // Plain stepping, no autopilot: plot 3 must stay empty for the build menu.
    runPlain(world, 6);
    // An empty plot selected, its build menu open with every cost on show.
    ui.selectedPlot = 2;
    return { screen: SCREEN_PLAY, best: 0, ui };
  }
  if (name === 'customers') {
    // Mid-morning on Day 1: the queue is moving, guests are seated, the till is climbing.
    runFor(world, 45);
    return { screen: SCREEN_PLAY, best: 0, ui };
  }
  if (name === 'profit') {
    runFor(world, 75);
    if (world.state.dayEnded) world.beginDay();
    runFor(world, 75);
    // The ledger of a full day, with real revenue and costs on it.
    return { screen: world.state.dayEnded ? SCREEN_DAY_END : SCREEN_PLAY, best: 0, ui };
  }
  richStart(world);
  return { screen: SCREEN_TITLE, best: 0, ui };
}
