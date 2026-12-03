// Bean & Bloom Cafe — the world: money, days, weather, customers, staff, buildings and the
// ledger. Pure simulation, no DOM and no canvas: the renderer draws `state`, main.js drives
// the loop, and a Node play-test can run the same world headlessly.
//
// A day runs 07:00–21:00. Customers walk in, queue at the counter, order from a serving
// building, get served by a barista, pay, then sit down if a seat is free (and may order
// again) or head home. Every dawn the ledger is settled: revenue minus ingredients, upkeep,
// wages and rent. Reach $3,000 by the end of Day 14 to win; run out of money and the cafe
// closes.

import {
  BARISTA_WAGE, BUILDINGS, COUNTER, DAY_END_HOUR, DAY_SECONDS, DAY_START_HOUR, DOOR,
  EVENTS, FIRST_NAMES, GOAL_MONEY, MAX_BARISTAS, PATIENCE_SECONDS, PLOTS, PRODUCTS,
  RENT_PER_DAY, SECOND_ORDER_CHANCE, SERVICE_SECONDS, SIT_SECONDS, STAFF_NAMES,
  START_MONEY, TOTAL_DAYS, TRAFFIC, WEATHER,
} from './config.js';
import { pick } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_COIN = 1;
export const EVENT_ARRIVE = 2;
export const EVENT_LOST = 4;
export const EVENT_DAY_END = 8;
export const EVENT_OVER = 16;
export const EVENT_BUILD = 32;
export const EVENT_ERROR = 64;

/** Queue spots in front of the counter, first in line nearest the till. */
const QUEUE_SPOTS = Array.from({ length: 8 }, (_, i) => ({ x: 150 + i * 46, y: 176 }));
const WALK_SPEED = 78;
const STAFF_SPOTS = [110, 190, 270, 350, 430].map((x) => ({ x, y: 118 }));

const SHIRT_COLORS = ['#e07840', '#4f7ec2', '#7fb069', '#c25a7a', '#8a6fc2', '#3d9b8f', '#d9a441', '#5b7a99'];
const HAIR_COLORS = ['#33261a', '#5b3a1e', '#1c1c1c', '#8a6a42', '#b5533c', '#6e6e6e'];

/** The weekend days of a 14-day run that starts on a Monday. */
export function isWeekend(day) {
  return day % 7 === 6 || day % 7 === 0;
}

export function createWorld(random) {
  const world = {
    state: null,

    reset() {
      const state = {
        money: START_MONEY,
        day: 1,
        clock: 0,
        weather: 'sunny',
        event: 'none',
        eventText: '',
        happiness: 80,
        prices: { coffee: 6, pastry: 8, tea: 5, bouquet: 10 },
        plots: PLOTS.map(() => ({ building: null })),
        staff: [{ name: 'Mira', owner: true, state: 'idle', serveT: 0, customerId: -1, x: STAFF_SPOTS[0].x, y: STAFF_SPOTS[0].y }],
        customers: [],
        nextCustomerId: 1,
        spawnT: 2,
        coins: [],
        floats: [],
        today: freshDay(),
        history: [],
        dayEnded: null,
        gameOver: null,
        message: 'Welcome to Bean & Bloom! Build, serve, and reach $3,000 by Day 14.',
        messageT: 6,
        stats: { served: 0, lost: 0, earned: 0, spent: 0 },
      };
      // The cafe opens with an espresso bar and one table already in place.
      state.plots[0].building = { type: 'espresso', level: 1 };
      state.plots[4].building = { type: 'table', level: 1 };
      world.state = state;
      return state;
    },

    /** Total appeal: what pulls foot traffic through the door. */
    appeal() {
      const s = world.state;
      let appeal = 2;
      for (const plot of s.plots) {
        if (!plot.building) continue;
        const def = BUILDINGS[plot.building.type];
        appeal += def.appeal + (plot.building.level === 2 ? 2 : 0);
      }
      return appeal;
    },

    /** Seats the cafe offers, as {plot, index, x, y, takenBy} slots. */
    seatSlots() {
      const s = world.state;
      const slots = [];
      s.plots.forEach((plot, pi) => {
        if (!plot.building) return;
        const def = BUILDINGS[plot.building.type];
        const p = PLOTS[pi];
        const seats = def.seats * (plot.building.level === 2 ? 2 : 1);
        for (let i = 0; i < seats; i += 1) {
          const angle = (i / Math.max(seats, 1)) * Math.PI * 2 - Math.PI / 2;
          slots.push({
            plot: pi, index: i,
            x: p.x + p.w / 2 + Math.cos(angle) * (p.w / 2 - 26),
            y: p.y + p.h / 2 + Math.sin(angle) * (p.h / 2 - 24),
            takenBy: -1,
          });
        }
      });
      return slots;
    },

    /** Foot-traffic multiplier right now: weather, rush hour, weekend, mood, event. */
    trafficMult() {
      const s = world.state;
      const hour = DAY_START_HOUR + (s.clock / DAY_SECONDS) * (DAY_END_HOUR - DAY_START_HOUR);
      let mult = WEATHER[s.weather].mult;
      if (hour >= TRAFFIC.morningRush.from && hour < TRAFFIC.morningRush.to) mult *= TRAFFIC.morningRush.mult;
      else if (hour >= TRAFFIC.lunchRush.from && hour < TRAFFIC.lunchRush.to) mult *= TRAFFIC.lunchRush.mult;
      else if (hour >= TRAFFIC.eveningRush.from && hour < TRAFFIC.eveningRush.to) mult *= TRAFFIC.eveningRush.mult;
      if (isWeekend(s.day)) mult *= TRAFFIC.weekendMult;
      mult *= s.happiness < 50 ? TRAFFIC.happinessLow : s.happiness > 85 ? TRAFFIC.happinessHigh : 1;
      if (s.event === 'festival') mult *= 1.6;
      return mult;
    },

    /** A new customer walks in through the door. */
    spawnCustomer() {
      const s = world.state;
      const available = servingTypes(s);
      if (available.length === 0) return;
      const id = s.nextCustomerId;
      s.nextCustomerId += 1;
      const customer = {
        id, name: pick(random, FIRST_NAMES),
        shirt: pick(random, SHIRT_COLORS), hair: pick(random, HAIR_COLORS),
        x: DOOR.x + DOOR.w / 2 + (random() - 0.5) * 40, y: DOOR.y + 6,
        tx: DOOR.x + DOOR.w / 2, ty: 560, phase: 'enter',
        order: pick(random, weightedOrders(available)),
        patience: PATIENCE_SECONDS * (0.8 + random() * 0.5),
        sitT: 0, seat: null, secondOrdered: false,
        bob: random() * Math.PI * 2, speed: WALK_SPEED * (0.9 + random() * 0.25),
        served: false, mood: 'ok',
      };
      s.customers.push(customer);
      return EVENT_ARRIVE;
    },

    /** One fixed step of the simulation. Returns sound events for main.js. */
    step(dt) {
      const s = world.state;
      if (s.gameOver || s.dayEnded) return EVENT_NONE;
      let events = EVENT_NONE;
      s.clock += dt;
      if (s.messageT > 0) s.messageT -= dt;

      // New customers arrive while the cafe is open.
      s.spawnT -= dt * this.trafficMult() * appealFactor(this.appeal());
      if (s.spawnT <= 0) {
        s.spawnT = TRAFFIC.baseIntervalSeconds * (0.7 + random() * 0.6);
        events |= this.spawnCustomer() ?? EVENT_NONE;
      }

      // Move customers, run the queue, serve, seat and send home.
      events |= stepCustomers(world, dt, random);
      stepStaff(world, dt, random);
      stepParticles(s, dt);

      // The day ends at 21:00: settle the ledger and either open the next day or end the run.
      if (s.clock >= DAY_SECONDS) events |= this.endDay();
      return events;
    },

    /** Settle the day's books at 21:00. */
    endDay() {
      const s = world.state;
      const upkeep = s.plots.reduce((sum, p) => sum + (p.building ? BUILDINGS[p.building.type].upkeep : 0), 0);
      const wages = s.staff.filter((m) => !m.owner).length * BARISTA_WAGE;
      const costs = upkeep + wages + RENT_PER_DAY + s.today.ingredients;
      const profit = s.today.revenue - costs;
      s.money -= upkeep + wages + RENT_PER_DAY + s.today.ingredients;
      const ledger = {
        day: s.day, revenue: s.today.revenue, ingredients: s.today.ingredients,
        upkeep, wages, rent: RENT_PER_DAY, costs, profit,
        customers: s.today.customers, served: s.today.served, lost: s.today.lost,
        money: s.money,
      };
      s.history.push(ledger);
      s.dayEnded = ledger;
      s.customers = [];
      s.staff.forEach((m) => { m.state = 'idle'; m.serveT = 0; m.customerId = -1; });
      if (s.money < 0) {
        s.gameOver = 'bankrupt';
        return EVENT_DAY_END | EVENT_OVER;
      }
      if (s.day >= TOTAL_DAYS) {
        s.gameOver = s.money >= GOAL_MONEY ? 'win' : 'lost';
        return EVENT_DAY_END | EVENT_OVER;
      }
      return EVENT_DAY_END;
    },

    /** Open the next morning: new weather, maybe an event, fresh books. */
    beginDay() {
      const s = world.state;
      if (!s.dayEnded || s.gameOver) return;
      s.day += 1;
      s.clock = 0;
      s.dayEnded = null;
      s.today = freshDay();
      const roll = random();
      s.weather = roll < 0.5 ? 'sunny' : roll < 0.8 ? 'cloudy' : 'rainy';
      const eventRoll = random();
      if (eventRoll < 0.12) s.event = 'festival';
      else if (eventRoll < 0.22) s.event = 'critic';
      else if (eventRoll < 0.32) s.event = 'shortage';
      else s.event = 'none';
      const event = EVENTS.find((e) => e.key === s.event);
      s.eventText = event ? event.text : '';
      s.message = `Day ${s.day} — ${WEATHER[s.weather].name}${s.event !== 'none' ? ` · ${event.name}` : ''}. ${s.eventText}`;
      s.messageT = 7;
      s.spawnT = 1.5;
    },

    /** Skip to closing time (the End Day button): the day settles at once. */
    skipToClose() {
      const s = world.state;
      if (s.gameOver || s.dayEnded) return EVENT_NONE;
      s.clock = DAY_SECONDS;
      return this.endDay();
    },

    // ---- Player actions: each returns an event flag, or EVENT_ERROR when it cannot happen. ----

    buildAt(plotIndex, type) {
      const s = world.state;
      const plot = s.plots[plotIndex];
      if (!plot || plot.building) return EVENT_ERROR;
      const def = BUILDINGS[type];
      if (!def || s.money < def.cost) return EVENT_ERROR;
      s.money -= def.cost;
      s.stats.spent += def.cost;
      plot.building = { type, level: 1 };
      s.message = `${def.name} built for $${def.cost}.`;
      s.messageT = 4;
      return EVENT_BUILD;
    },

    upgradeAt(plotIndex) {
      const s = world.state;
      const plot = s.plots[plotIndex];
      if (!plot || !plot.building || plot.building.level === 2) return EVENT_ERROR;
      const def = BUILDINGS[plot.building.type];
      if (s.money < def.level2Cost) return EVENT_ERROR;
      s.money -= def.level2Cost;
      s.stats.spent += def.level2Cost;
      plot.building.level = 2;
      s.message = `${def.name} upgraded to Lv 2 for $${def.level2Cost}.`;
      s.messageT = 4;
      return EVENT_BUILD;
    },

    sellAt(plotIndex) {
      const s = world.state;
      const plot = s.plots[plotIndex];
      if (!plot || !plot.building) return EVENT_ERROR;
      const def = BUILDINGS[plot.building.type];
      const refund = Math.floor((def.cost + (plot.building.level === 2 ? def.level2Cost : 0)) / 2);
      s.money += refund;
      s.message = `${def.name} sold for $${refund}.`;
      s.messageT = 4;
      plot.building = null;
      return EVENT_BUILD;
    },

    hireBarista() {
      const s = world.state;
      if (s.staff.length >= MAX_BARISTAS + 1) return EVENT_ERROR;
      if (s.money < 25) return EVENT_ERROR;
      s.money -= 25;
      s.stats.spent += 25;
      const taken = new Set(s.staff.map((m) => m.name));
      const name = STAFF_NAMES.find((n) => !taken.has(n)) ?? `Barista ${s.staff.length}`;
      const spot = STAFF_SPOTS[Math.min(s.staff.length, STAFF_SPOTS.length - 1)];
      s.staff.push({ name, owner: false, state: 'idle', serveT: 0, customerId: -1, x: spot.x, y: spot.y });
      s.message = `${name} hired! $25 signing fee, $${BARISTA_WAGE} wage each dawn.`;
      s.messageT = 4;
      return EVENT_BUILD;
    },

    setPrice(product, delta) {
      const s = world.state;
      const def = PRODUCTS[product];
      if (!def) return EVENT_ERROR;
      s.prices[product] = Math.min(def.maxPrice, Math.max(def.minPrice, s.prices[product] + delta));
      return EVENT_NONE;
    },
  };

  world.reset();
  return world;
}

/** Fresh per-day books. */
function freshDay() {
  return { revenue: 0, ingredients: 0, customers: 0, served: 0, lost: 0, tips: 0 };
}

/** Appeal turns into foot traffic, with diminishing returns past a cosy cafe. */
function appealFactor(appeal) {
  return 0.55 + appeal * 0.09;
}

/** The product types the cafe can currently sell (it has a building for them). */
function servingTypes(state) {
  const types = new Set();
  for (const plot of state.plots) {
    if (plot.building) {
      const product = BUILDINGS[plot.building.type].product;
      if (product) types.add(product);
    }
  }
  return [...types];
}

/** What a customer orders, weighted toward coffee and pastries. */
function weightedOrders(available) {
  const weights = { coffee: 3, pastry: 2.5, tea: 2, bouquet: 1 };
  const bag = [];
  for (const type of available) {
    const count = Math.round(weights[type] * 2);
    for (let i = 0; i < count; i += 1) bag.push(type);
  }
  return bag;
}

/** Serve one customer: take their money, count the ingredients, show the coins. */
function serveCustomer(world, customer) {
  const s = world.state;
  const product = PRODUCTS[customer.order];
  const ingredientCost = product.cost * (s.event === 'shortage' ? 2 : 1);
  const tip = s.event === 'critic' ? 2 : 0;
  const price = s.prices[customer.order] + tip;
  s.money += price;
  s.today.revenue += price;
  s.today.ingredients += ingredientCost;
  s.today.tips += tip;
  s.today.served += 1;
  s.stats.served += 1;
  s.stats.earned += price;
  s.happiness = Math.min(100, s.happiness + 0.6);
  customer.served = true;
  customer.mood = 'happy';
  s.coins.push({ x: customer.x, y: customer.y - 34, vy: -46, life: 0.9 });
  s.floats.push({ x: customer.x, y: customer.y - 52, text: `+$${price}`, life: 1.1, color: '#1d7a3d' });
}

/** Move every customer through enter → queue → service → sit → leave. */
function stepCustomers(world, dt, random) {
  const s = world.state;
  let events = EVENT_NONE;
  const seats = world.seatSlots();

  for (const c of s.customers) {
    c.bob += dt * 6;
    if (c.phase === 'enter') {
      moveToward(c, c.tx, c.ty, dt);
      if (reached(c, c.tx, c.ty)) {
        c.phase = 'queue';
        c.tx = queueSpotFor(s, c).x;
        c.ty = queueSpotFor(s, c).y;
      }
    } else if (c.phase === 'queue') {
      const spot = queueSpotFor(s, c);
      moveToward(c, spot.x, spot.y, dt);
      c.patience -= dt;
      if (c.patience <= 0) {
        c.phase = 'leave';
        c.mood = 'angry';
        c.tx = DOOR.x + DOOR.w / 2;
        c.ty = DOOR.y + 6;
        s.today.lost += 1;
        s.stats.lost += 1;
        s.happiness = Math.max(0, s.happiness - 2);
        s.floats.push({ x: c.x, y: c.y - 52, text: 'Too slow!', life: 1.2, color: '#c0392b' });
        events |= EVENT_LOST;
      }
    } else if (c.phase === 'service') {
      // Stand at the counter while the barista works; the timer lives on the barista.
      moveToward(c, COUNTER.x + 60, COUNTER.y + COUNTER.h + 26, dt);
    } else if (c.phase === 'sit') {
      if (c.seat) moveToward(c, c.seat.x, c.seat.y, dt);
      c.sitT -= dt;
      // A lingering guest may order a second drink, brought to their table.
      if (!c.secondOrdered && c.sitT < SIT_SECONDS - 9 && random() < SECOND_ORDER_CHANCE * dt) {
        c.secondOrdered = true;
        serveCustomer(world, c);
        events |= EVENT_COIN;
      }
      if (c.sitT <= 0) {
        freeSeat(seats, c);
        c.phase = 'leave';
        c.tx = DOOR.x + DOOR.w / 2;
        c.ty = DOOR.y + 6;
      }
    } else if (c.phase === 'leave') {
      moveToward(c, c.tx, c.ty, dt);
    }
  }

  // Start service for the head of the queue when a barista is free.
  const queued = s.customers.filter((c) => c.phase === 'queue');
  queued.sort((a, b) => a.id - b.id);
  for (const c of queued) {
    const free = s.staff.find((m) => m.state === 'idle');
    if (!free) break;
    const building = servingBuildingFor(s, c.order);
    if (!building) break;
    free.state = 'serving';
    free.customerId = c.id;
    free.serveT = building.serveSeconds * (building.level === 2 ? 0.7 : 1);
    c.phase = 'service';
  }

  // Customers who reached the door walk out of the world.
  s.customers = s.customers.filter((c) => !(c.phase === 'leave' && reached(c, c.tx, c.ty) && c.y > 620));
  return events;
}

/** Baristas count down their service timer, then hand over the order. */
function stepStaff(world, dt, random) {
  const s = world.state;
  for (const m of s.staff) {
    if (m.state !== 'serving') continue;
    m.serveT -= dt;
    if (m.serveT > 0) continue;
    const c = s.customers.find((x) => x.id === m.customerId);
    m.state = 'idle';
    m.customerId = -1;
    if (!c || c.phase !== 'service') continue;
    serveCustomer(world, c);
    seatOrLeave(world, c, random);
  }
}

/** After paying, a guest sits if a seat is free, else heads for the door. */
function seatOrLeave(world, c, random) {
  const s = world.state;
  const seats = world.seatSlots();
  const free = seats.find((seat) => !s.customers.some(
    (x) => x.seat && x.seat.plot === seat.plot && x.seat.index === seat.index,
  ));
  // Only some guests sit: the rest take their order to go.
  if (free && random() < 0.6) {
    c.seat = free;
    c.phase = 'sit';
    c.sitT = SIT_SECONDS * (0.8 + random() * 0.5);
    c.tx = free.x;
    c.ty = free.y;
    return;
  }
  c.phase = 'leave';
  c.tx = DOOR.x + DOOR.w / 2;
  c.ty = DOOR.y + 6;
}

function freeSeat(seats, c) {
  if (c.seat) c.seat = null;
}

/** Where this customer stands in the queue: their place in line, front first. */
function queueSpotFor(state, customer) {
  const queued = state.customers.filter((c) => c.phase === 'queue').sort((a, b) => a.id - b.id);
  const index = Math.max(0, queued.findIndex((c) => c.id === customer.id));
  return QUEUE_SPOTS[Math.min(index, QUEUE_SPOTS.length - 1)];
}

/** The best (highest-level) building that sells this product. */
function servingBuildingFor(state, product) {
  let best = null;
  for (const plot of state.plots) {
    if (!plot.building) continue;
    const def = BUILDINGS[plot.building.type];
    if (def.product !== product) continue;
    const found = { serveSeconds: def.serveSeconds, level: plot.building.level };
    if (!best || found.level > best.level) best = found;
  }
  return best;
}

function moveToward(c, tx, ty, dt) {
  const dx = tx - c.x;
  const dy = ty - c.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;
  const step = Math.min(dist, c.speed * dt);
  c.x += (dx / dist) * step;
  c.y += (dy / dist) * step;
}

function reached(c, tx, ty) {
  return Math.hypot(tx - c.x, ty - c.y) < 4;
}

function stepParticles(state, dt) {
  for (const coin of state.coins) {
    coin.y += coin.vy * dt;
    coin.vy += 30 * dt;
    coin.life -= dt;
  }
  state.coins = state.coins.filter((c) => c.life > 0);
  for (const f of state.floats) {
    f.y -= 26 * dt;
    f.life -= dt;
  }
  state.floats = state.floats.filter((f) => f.life > 0);
}

/**
 * The autopilot: what a sensible owner does without thinking — one building a day at most
 * (keeping a $200 cushion), one hire a day at most and only when the queue really backs
 * up, and never touch the prices. The screenshot scenes and the Node play-test run it.
 */
export function autoManage(world) {
  const s = world.state;
  if (s.gameOver || s.dayEnded) return;
  if (!world._auto) world._auto = { buyDay: 0, hireDay: 0 };
  const auto = world._auto;
  const queueLength = s.customers.filter((c) => c.phase === 'queue').length;
  // Hire when the line is long, at most one a day, only with cash to spare.
  if (queueLength >= 4 && auto.hireDay !== s.day && s.staff.length < MAX_BARISTAS + 1 && s.money > 300) {
    world.hireBarista();
    auto.hireDay = s.day;
  }
  // Buy one building a day, in this order, keeping a $200 cushion for wages and rent.
  if (auto.buyDay !== s.day) {
    const order = ['pastry', 'tea', 'patio', 'flowers'];
    for (const type of order) {
      // One of each type is enough: a second serving counter adds nothing.
      if (s.plots.some((p) => p.building && p.building.type === type)) continue;
      const empty = s.plots.findIndex((p) => !p.building);
      if (empty === -1) break;
      const def = BUILDINGS[type];
      if (s.money - def.cost < 200) break;
      world.buildAt(empty, type);
      auto.buyDay = s.day;
      break;
    }
    // A second table once the cafe is established (day 4+), for lingering guests.
    if (auto.buyDay !== s.day && s.day >= 4) {
      const tables = s.plots.filter((p) => p.building && p.building.type === 'table').length;
      if (tables < 2) {
        const empty = s.plots.findIndex((p) => !p.building);
        if (empty !== -1 && s.money - BUILDINGS.table.cost >= 200) {
          world.buildAt(empty, 'table');
          auto.buyDay = s.day;
        }
      }
    }
  }
  // Upgrade the espresso bar once the cafe is comfortably ahead.
  if (s.money > 900) {
    const idx = s.plots.findIndex((p) => p.building && p.building.type === 'espresso' && p.building.level === 1);
    if (idx !== -1) world.upgradeAt(idx);
  }
}
