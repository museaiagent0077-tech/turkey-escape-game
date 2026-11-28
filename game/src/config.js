// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size. The turkey runs in two dimensions
// across the yard: x along the fence, y between the fence line and the ground.

export const FIELD = { width: 1280, height: 720, groundY: 664, topY: 116 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 64,
  height: 56,
  speed: 350,
  dashSpeed: 760,
  dashTime: 0.28,
  dashCooldown: 1.6,
  invulnerable: 1.5,
};

export const LIVES = 3;

/** Metres of road to the forest gate: reach it and the turkey escapes. */
export const ESCAPE_DISTANCE = 1000;
/** Metres gained per second while the run is alive. */
export const DISTANCE_RATE = 12;

export const FARMER = {
  width: 64,
  height: 92,
  speed: 165,
  speedPerLevel: 12,
  catchRadius: 40,
  sight: 430,
  searchTime: 4,
  /** Seconds of chasing without a catch before the farmer gives up and searches. */
  chaseTime: 6,
};

export const HAY = [
  { x: 210, y: 470, width: 120, height: 96 },
  { x: 620, y: 300, width: 120, height: 96 },
  { x: 980, y: 500, width: 120, height: 96 },
];

export const KNIFE = {
  minWidth: 40,
  maxWidth: 90,
  height: 36,
  speed: 210,
  speedPerLevel: 26,
  speedJitter: 80,
  interval: 0.65,
  intervalScale: 0.9,
  minInterval: 0.2,
  dodgePoints: 1,
};

export const CORN = {
  size: 24,
  speed: 190,
  speedPerLevel: 14,
  interval: 1.4,
  intervalJitter: 0.8,
  points: 10,
};

export const OVEN = { width: 132, height: 78, firstLevel: 5, max: 2 };

/** Seconds of play per level, and the last level: speeds and spawn rates stop growing there. */
export const LEVEL = { seconds: 12, max: 12 };

/** How many falling things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 64;

/** Stages of the escape: the farmyard, the barn, then the kitchen. */
export const STAGES = [
  { name: 'The Farmyard', firstLevel: 1 },
  { name: 'The Barn', firstLevel: 3 },
  { name: 'The Kitchen', firstLevel: 5 },
];

export const PALETTE = {
  backdrop: '#171310',
  sky: ['#f2a35e', '#8a5a3b', '#e8dcc3'],
  ground: ['#7a9a4d', '#8a6a42', '#cbb89a'],
  fence: '#6b4a2f',
  player: '#8a5230',
  tail: ['#a0522d', '#d2691e', '#e8a33c'],
  head: '#c9d2e3',
  wattle: '#e5534b',
  knife: '#c9ced6',
  handle: '#7a4a26',
  corn: '#f2c94c',
  farmerShirt: '#c0392b',
  farmerOveralls: '#2e5fa3',
  farmerSkin: '#e8b98a',
  farmerHat: '#d9b36a',
  hay: '#e0b64f',
  oven: '#3a3a40',
  ovenGlow: '#ff7b2f',
  panel: '#241d18',
  text: '#fdf6e9',
  muted: '#c9b8a3',
  danger: '#ff5a4e',
  safe: '#7ed957',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
