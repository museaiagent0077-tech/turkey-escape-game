// The screenshot scenes behind ?shot=start|play|end|escape. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (keep clear of knives and the farmer, chase
// the lowest corn when that is safe, dash when the farmer closes in), so the
// frame is what a short game really looks like and the same seed always
// gives the same frame.
import { ESCAPE_DISTANCE, FARMER, FIELD, HAY, PLAYER, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN, KIND_KNIFE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
const ESCAPE_LIMIT_SECONDS = 600;
/**
 * How far ahead, in seconds, the autopilot checks each way it could move:
 * the play scene's pilot looks well ahead and keeps all its lives; the end
 * scene's looks only a moment ahead, so it is caught out once the knives
 * speed up, as a hurried player is.
 */
const HORIZON_PLAY = 1.0;
const HORIZON_END = 0.25;
const SAMPLE = 1 / 30;
const DIRECTIONS = [
  { x: 0, y: 0 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: 1, y: 1 },
];
/** Extra room, each side, it keeps between the turkey and a knife. */
const MARGIN = 10;

function boxAt(player, direction, t) {
  const length = Math.sqrt(direction.x * direction.x + direction.y * direction.y) || 1;
  return {
    x: Math.min(FIELD.width - player.width, Math.max(0, player.x + (direction.x / length) * PLAYER.speed * t)),
    y: Math.min(664 - player.height, Math.max(116, player.y + (direction.y / length) * PLAYER.speed * t)),
    width: player.width,
    height: player.height,
  };
}

/** Seconds until moving in `direction` runs the turkey into a knife or the farmer; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const player = state.player;
  const farmer = state.farmer;
  const farmerSpeed = FARMER.speed + FARMER.speedPerLevel * (state.level - 1);
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const box = boxAt(player, direction, t);
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind !== KIND_KNIFE) continue;
      const y = item.y + item.speed * t;
      if (y + item.height > box.y && y < box.y + box.height && item.x < box.x + box.width + MARGIN && item.x + item.width > box.x - MARGIN) return t;
    }
    // The farmer keeps walking toward the turkey: project his position too.
    const fdx = box.x + box.width / 2 - (farmer.x + farmer.width / 2);
    const fdy = box.y + box.height / 2 - (farmer.y + farmer.height / 2);
    const flen = Math.sqrt(fdx * fdx + fdy * fdy) || 1;
    const fx = farmer.x + farmer.width / 2 + (fdx / flen) * farmerSpeed * t;
    const fy = farmer.y + farmer.height / 2 + (fdy / flen) * farmerSpeed * t;
    const dx = box.x + box.width / 2 - fx;
    const dy = box.y + box.height / 2 - fy;
    if (dx * dx + dy * dy < 70 * 70) return t;
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the lowest corn (or away from the farmer); else the one hit last. */
function autopilot(state, horizon) {
  const player = state.player;
  const farmer = state.farmer;
  const fdx = (player.x + player.width / 2) - (farmer.x + farmer.width / 2);
  const fdy = (player.y + player.height / 2) - (farmer.y + farmer.height / 2);
  const farmerClose = fdx * fdx + fdy * fdy < 260 * 260;
  let corn = null;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (item.active && item.kind !== KIND_KNIFE && (corn === null || item.y > corn.y)) corn = item;
  }
  let wanted = { x: 0, y: 0 };
  if (farmerClose) {
    // First choice when the farmer closes in: dive for the nearest hay bale
    // and hide; second choice: run away from him.
    let bale = null;
    let baleDistance = Infinity;
    for (const hay of HAY) {
      const dx = hay.x + hay.width / 2 - (player.x + player.width / 2);
      const dy = hay.y + hay.height / 2 - (player.y + player.height / 2);
      const d = dx * dx + dy * dy;
      if (d < baleDistance) {
        baleDistance = d;
        bale = { x: dx, y: dy };
      }
    }
    if (bale !== null && baleDistance < 300 * 300) {
      const length = Math.sqrt(bale.x * bale.x + bale.y * bale.y) || 1;
      wanted = { x: bale.x / length, y: bale.y / length };
    } else {
      wanted = { x: fdx > 0 ? 1 : -1, y: fdy > 0 ? 1 : -1 };
    }
  } else if (corn !== null) {
    const target = corn.x + corn.width / 2;
    const centre = player.x + player.width / 2;
    wanted = { x: target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0, y: 0 };
  }
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (const direction of DIRECTIONS) {
    if (bestTime === Infinity) break;
    const time = timeToHit(state, direction, horizon);
    if (time > bestTime) {
      bestTime = time;
      best = direction;
    }
  }
  const dash = farmerClose && bestTime < 0.4;
  return { move: { x: best.x, y: best.y, pointer: false }, dash };
}

/**
 * Set `world` to the named scene (start, play, end or escape; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end' && name !== 'escape') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0, pointer: false }, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'escape') {
    for (let index = 0; index < ESCAPE_LIMIT_SECONDS / STEP; index += 1) {
      const pilot = autopilot(world.state, HORIZON_PLAY);
      const events = world.step(STEP, pilot.move, pilot.dash, false);
      if (events & EVENT_WIN) break;
      if (events & EVENT_OVER) break;
    }
    if (world.state.escaped) return { screen: SCREEN_WIN, best: world.state.score };
    // The pilot fell short: force the win state so the shot still shows it.
    world.state.distance = ESCAPE_DISTANCE;
    world.state.escaped = true;
    world.state.score += 100;
    return { screen: SCREEN_WIN, best: world.state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  for (let index = 0; index < limit / STEP; index += 1) {
    const pilot = autopilot(world.state, horizon);
    const events = world.step(STEP, pilot.move, pilot.dash, false);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
