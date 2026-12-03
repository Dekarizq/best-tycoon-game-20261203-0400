// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between five screens: title, play, paused, day-end ledger and game over.
//
// ?seed=N fixes the weather, events and customer flow. ?shot=title|build|customers|profit
// (with &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_ARRIVE, EVENT_BUILD, EVENT_COIN, EVENT_DAY_END, EVENT_ERROR, EVENT_LOST,
  EVENT_OVER, createWorld,
} from './world.js';
import {
  ACTION_BUILD, ACTION_CONFIRM, ACTION_MUTE, ACTION_NEXT_DAY, ACTION_PAUSE, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  SCREEN_DAY_END, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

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
    renderer.draw(world.state, scene.screen, scene.best, scene.ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (px, py, rectW, rectH) => renderer.toLogical(px, py, rectW, rectH));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  const ui = { selectedPlot: -1, speed: 1, muted: false };
  let arrivalsSinceBell = 0;
  // A handle for live play-tests (and curious players): the world, readable from the console.
  window.__beanbloom = world;

  function announce(message) {
    status.textContent = message;
  }

  function playEventSounds(events) {
    if (events & EVENT_COIN) audio.coin();
    if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_ERROR) audio.error();
    if (events & EVENT_LOST) audio.lost();
    if (events & EVENT_DAY_END) audio.dawn();
    if (events & EVENT_ARRIVE) {
      arrivalsSinceBell += 1;
      if (arrivalsSinceBell >= 5) {
        arrivalsSinceBell = 0;
        audio.bell();
      }
    }
  }

  function startGame() {
    world.reset();
    ui.selectedPlot = -1;
    ui.speed = 1;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Build on an empty plot, serve your guests, reach $3,000 by Day 14.');
  }

  function openDayEnd() {
    screen = SCREEN_DAY_END;
    const l = world.state.dayEnded;
    announce(`Day ${l.day} closed. Profit ${l.profit >= 0 ? 'plus' : 'minus'} $${Math.abs(l.profit)}. Cash $${l.money}.`);
  }

  function openGameOver() {
    screen = SCREEN_OVER;
    const money = world.state.money;
    if (money > best) {
      best = money;
      saveBest(best);
    }
    const outcome = world.state.gameOver === 'win' ? 'You won' : world.state.gameOver === 'bankrupt' ? 'Bankrupt' : 'Out of time';
    announce(`${outcome}. Final cash $${money}. Best $${best}.`);
    if (world.state.gameOver === 'win') audio.win();
  }

  function endDayOrOver() {
    if (world.state.gameOver) openGameOver();
    else if (world.state.dayEnded) openDayEnd();
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      const regions = renderer.regionsFor(world.state, { ...ui, screen });
      const hit = [...regions].reverse().find((r) => click.x >= r.x && click.x < r.x + r.w && click.y >= r.y && click.y < r.y + r.h);
      if (!hit) {
        ui.selectedPlot = -1;
        continue;
      }
      const [kind, arg] = hit.id.split(':');
      if (hit.id === 'start') startGame();
      else if (hit.id === 'continue') {
        if (world.state.day >= 14) openGameOver();
        else {
          world.beginDay();
          screen = SCREEN_PLAY;
          announce(`Day ${world.state.day}.`);
        }
      } else if (hit.id === 'restart') startGame();
      else if (kind === 'plot') {
        const index = Number(arg);
        ui.selectedPlot = ui.selectedPlot === index ? -1 : index;
        audio.click();
      } else if (kind === 'build') {
        const events = world.buildAt(ui.selectedPlot, arg);
        playEventSounds(events);
        if (!(events & EVENT_ERROR)) audio.pour();
      } else if (hit.id === 'upgrade') playEventSounds(world.upgradeAt(ui.selectedPlot));
      else if (hit.id === 'sell') {
        playEventSounds(world.sellAt(ui.selectedPlot));
        ui.selectedPlot = -1;
      } else if (hit.id === 'hire') playEventSounds(world.hireBarista());
      else if (kind === 'price') {
        const [, product, delta] = hit.id.split(':');
        world.setPrice(product, Number(delta));
        audio.click();
      } else if (kind === 'speed') {
        ui.speed = Number(arg);
        audio.click();
      } else if (hit.id === 'endday') {
        const events = world.skipToClose();
        playEventSounds(events);
        endDayOrOver();
      } else if (hit.id === 'sound') {
        ui.muted = !audio.toggle();
        audio.click();
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      ui.muted = !audio.toggle();
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_DAY_END) {
        if (world.state.day >= 14) openGameOver();
        else {
          world.beginDay();
          screen = SCREEN_PLAY;
        }
      } else if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen !== SCREEN_TITLE) {
        ui.selectedPlot = -1;
      }
    }
    if (actions & ACTION_BUILD && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      if (ui.selectedPlot >= 0) ui.selectedPlot = -1;
      else {
        const empty = world.state.plots.findIndex((p) => !p.building);
        if (empty !== -1) ui.selectedPlot = empty;
      }
      audio.click();
    }
    if (actions & ACTION_NEXT_DAY && screen === SCREEN_PLAY) {
      const events = world.skipToClose();
      playEventSounds(events);
      endDayOrOver();
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP * ui.speed);
    playEventSounds(events);
    if (events & EVENT_OVER) openGameOver();
    else if (events & EVENT_DAY_END) openDayEnd();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    if (screen === SCREEN_PLAY && ui.speed > 0) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) {
          accumulator = 0;
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, ui);
  }

  // Leaving the tab pauses a running game rather than letting guests walk out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Bean & Bloom Cafe. Press Space or click to open your cafe.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
