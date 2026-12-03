// Bean & Bloom Cafe — every tuning number, building definition and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window, so no
// rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A day runs 07:00 to 21:00. At 1x speed a day lasts DAY_SECONDS real seconds. */
export const DAY_SECONDS = 75;
export const DAY_START_HOUR = 7;
export const DAY_END_HOUR = 21;
export const TOTAL_DAYS = 14;

/** Money. The cafe starts with this much cash and wins by reaching GOAL_MONEY by Day 14. */
export const START_MONEY = 500;
export const GOAL_MONEY = 3000;
export const RENT_PER_DAY = 15;

/** The owner works the counter for free; hired baristas cost a wage every dawn. */
export const BARISTA_WAGE = 30;
export const MAX_BARISTAS = 4;

/** How long a barista takes to serve one order, in seconds, before upgrades. */
export const SERVICE_SECONDS = 4.5;
/** How long a customer waits in the queue before giving up and storming out. */
export const PATIENCE_SECONDS = 26;
/** How long a seated customer lingers before leaving (and maybe ordering again). */
export const SIT_SECONDS = 26;
/** Chance a seated customer orders a second drink while they sit. */
export const SECOND_ORDER_CHANCE = 0.35;

/** Names the customers and the staff are drawn from. */
export const FIRST_NAMES = [
  'Ayu', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fitri', 'Gilang', 'Hana', 'Irfan', 'Joko',
  'Kirana', 'Lestari', 'Made', 'Nadia', 'Putri', 'Raka', 'Sari', 'Tono', 'Umi', 'Wulan',
  'Yoga', 'Zahra', 'Agus', 'Bella', 'Dimas', 'Eka', 'Fajar', 'Gita', 'Hendra', 'Intan',
];
export const STAFF_NAMES = ['Mira', 'Bram', 'Sella', 'Tomas', 'Wren', 'Nadia', 'Raka', 'Laras'];

/**
 * The six building types. cost: what it takes to build. upkeep: paid every dawn.
 * appeal: how much foot traffic it pulls in. seats: customers it can seat (0 = it serves
 * from the counter instead). product: what it sells, or null for seating/decor.
 * serveSeconds: how long its product takes to prepare (before the barista's speed).
 */
export const BUILDINGS = {
  table: {
    key: 'table', name: 'Comfy Table', short: 'Table', cost: 80, upkeep: 2, appeal: 2,
    seats: 2, product: null, serveSeconds: 0, level2Cost: 50,
    blurb: 'Two seats for lingering guests.',
  },
  espresso: {
    key: 'espresso', name: 'Espresso Bar', short: 'Espresso', cost: 150, upkeep: 5, appeal: 4,
    seats: 0, product: 'coffee', serveSeconds: 4.5, level2Cost: 90,
    blurb: 'The heart of the cafe. Best margin.',
  },
  pastry: {
    key: 'pastry', name: 'Pastry Case', short: 'Pastry', cost: 200, upkeep: 6, appeal: 4,
    seats: 0, product: 'pastry', serveSeconds: 5.5, level2Cost: 120,
    blurb: 'Croissants and cakes in a glass case.',
  },
  tea: {
    key: 'tea', name: 'Bubble Tea Cart', short: 'Tea Cart', cost: 170, upkeep: 5, appeal: 3,
    seats: 0, product: 'tea', serveSeconds: 4, level2Cost: 100,
    blurb: 'Iced bubble tea. Fast to serve.',
  },
  patio: {
    key: 'patio', name: 'Garden Patio', short: 'Patio', cost: 260, upkeep: 8, appeal: 6,
    seats: 4, product: null, serveSeconds: 0, level2Cost: 150,
    blurb: 'Seats four. Umbrellas draw a crowd.',
  },
  flowers: {
    key: 'flowers', name: 'Flower Stall', short: 'Flowers', cost: 120, upkeep: 3, appeal: 3,
    seats: 0, product: 'bouquet', serveSeconds: 3, level2Cost: 70,
    blurb: 'Fresh bouquets by the door.',
  },
};

/** The order the build menu lists the buildings in. */
export const BUILD_ORDER = ['table', 'espresso', 'pastry', 'tea', 'patio', 'flowers'];

/** The menu: base price, ingredient cost and the price the player may set it between. */
export const PRODUCTS = {
  coffee: { name: 'Coffee', basePrice: 6, cost: 1, minPrice: 4, maxPrice: 9, icon: 'cup' },
  pastry: { name: 'Pastry', basePrice: 8, cost: 2, minPrice: 6, maxPrice: 12, icon: 'croissant' },
  tea: { name: 'Bubble Tea', basePrice: 5, cost: 1, minPrice: 4, maxPrice: 8, icon: 'boba' },
  bouquet: { name: 'Bouquet', basePrice: 10, cost: 3, minPrice: 7, maxPrice: 14, icon: 'flower' },
};

/** Eight buildable plots on the cafe floor: two rows of four. */
export const PLOTS = [
  { x: 66, y: 178, w: 196, h: 158 },
  { x: 288, y: 178, w: 196, h: 158 },
  { x: 510, y: 178, w: 196, h: 158 },
  { x: 732, y: 178, w: 196, h: 158 },
  { x: 66, y: 372, w: 196, h: 158 },
  { x: 288, y: 372, w: 196, h: 158 },
  { x: 510, y: 372, w: 196, h: 158 },
  { x: 732, y: 372, w: 196, h: 158 },
];

/** The service counter along the top of the floor, where baristas stand and the queue forms. */
export const COUNTER = { x: 60, y: 96, w: 480, h: 52 };
/** The door customers walk in and out of, at the bottom of the floor. */
export const DOOR = { x: 96, y: 626, w: 90, h: 14 };

/** Traffic: how the world decides a new customer walks in. */
export const TRAFFIC = {
  baseIntervalSeconds: 3.4,
  morningRush: { from: 8, to: 11, mult: 1.45 },
  lunchRush: { from: 12, to: 14, mult: 1.3 },
  eveningRush: { from: 17, to: 20, mult: 1.2 },
  weekendMult: 1.3,
  happinessLow: 0.7,
  happinessHigh: 1.15,
};

/** Weather rolled each dawn, and its effect on foot traffic. */
export const WEATHER = {
  sunny: { name: 'Sunny', mult: 1.0, sky: '#ffe9a8' },
  cloudy: { name: 'Cloudy', mult: 0.82, sky: '#dfe6ea' },
  rainy: { name: 'Rainy', mult: 0.65, sky: '#b9c9d6' },
};

/** Dawn events: a festival, a critic, or a bean shortage — good or bad luck for the day. */
export const EVENTS = [
  { key: 'none', name: '', text: '' },
  { key: 'festival', name: 'Street Festival!', text: 'A street festival outside — the whole town is strolling past. Traffic way up!' },
  { key: 'critic', name: 'Food Critic Visit', text: 'A food critic is in town today. Every happy guest tips extra!' },
  { key: 'shortage', name: 'Bean Shortage', text: 'The bean delivery is late — ingredients cost double today.' },
];

export const PALETTE = {
  wall: '#f3e3c2',
  wallTrim: '#d9b98a',
  floor: '#b98a5a',
  floorDark: '#a1764a',
  counter: '#7a4a2b',
  counterTop: '#a9713f',
  topbar: '#2f4f3e',
  topbarText: '#fdf6e3',
  panel: '#fdf6e3',
  panelEdge: '#c9a86a',
  text: '#33261a',
  muted: '#7a6a58',
  money: '#1d7a3d',
  danger: '#c0392b',
  accent: '#e07840',
  gold: '#f2c94c',
  plotEmpty: '#e8d5ae',
  plotEdge: '#8a6a42',
  button: '#2f4f3e',
  buttonText: '#fdf6e3',
  sky: '#ffe9a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best final profit is kept between visits (this browser only). */
export const BEST_KEY = 'bean-and-bloom.best';
