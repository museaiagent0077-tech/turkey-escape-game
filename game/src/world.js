// The game's rules and state, with no drawing and no browser in it: the
// player's turkey, the farmer who chases it, the hay bales it can hide
// behind, the falling knives, the corn, the kitchen ovens, the escape
// distance, score, lives and level. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after
// createWorld returns.
import {
  CORN, DISTANCE_RATE, ESCAPE_DISTANCE, FARMER, FIELD, HAY, KNIFE, LEVEL,
  LIVES, OVEN, PLAYER, POOL_SIZE, STAGES,
} from './config.js';

export const KIND_KNIFE = 0;
export const KIND_CORN = 1;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_DASH = 16;
export const EVENT_SPOTTED = 32;
export const EVENT_HIDE = 64;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function centreX(box) {
  return box.x + box.width / 2;
}

function centreY(box) {
  return box.y + box.height / 2;
}

function distance(a, b) {
  const dx = centreX(a) - centreX(b);
  const dy = centreY(a) - centreY(b);
  return Math.sqrt(dx * dx + dy * dy);
}

/** The stage name for a level: the farmyard, the barn, then the kitchen. */
export function stageName(level) {
  let name = STAGES[0].name;
  for (const stage of STAGES) if (level >= stage.firstLevel) name = stage.name;
  return name;
}

export function createWorld(random) {
  const player = {
    x: 0, y: 0, width: PLAYER.width, height: PLAYER.height,
    invulnerable: 0, dashTimer: 0, dashCooldown: 0, facing: 1, moving: false,
  };
  const farmer = {
    x: 0, y: 0, width: FARMER.width, height: FARMER.height,
    mode: 'patrol', targetX: 0, targetY: 0, searchTimer: 0, spotted: false,
    chaseTimer: 0,
  };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_KNIFE, x: 0, y: 0, width: 0, height: 0, speed: 0 });
  }
  const ovens = [];
  for (let index = 0; index < OVEN.max; index += 1) {
    ovens.push({ active: false, x: 0, y: FIELD.groundY - OVEN.height, width: OVEN.width, height: OVEN.height });
  }
  const state = {
    player, farmer, items, ovens,
    score: 0, lives: LIVES, level: 1, elapsed: 0,
    distance: 0, escaped: false, hidden: false,
    knifeTimer: 0, cornTimer: 0,
  };
  let wasHidden = false;

  function reset() {
    player.x = (FIELD.width - player.width) / 2;
    player.y = FIELD.groundY - player.height - 8;
    player.invulnerable = 0;
    player.dashTimer = 0;
    player.dashCooldown = 0;
    player.facing = 1;
    player.moving = false;
    farmer.x = 40;
    farmer.y = FIELD.groundY - farmer.height;
    farmer.mode = 'patrol';
    farmer.targetX = FIELD.width - 200;
    farmer.targetY = FIELD.groundY - farmer.height;
    farmer.searchTimer = 0;
    farmer.spotted = false;
    farmer.chaseTimer = 0;
    for (const item of items) item.active = false;
    for (const oven of ovens) oven.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.distance = 0;
    state.escaped = false;
    state.hidden = false;
    state.knifeTimer = KNIFE.interval;
    state.cornTimer = CORN.interval;
    wasHidden = false;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function spawnKnife() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_KNIFE;
    item.width = KNIFE.minWidth + random() * (KNIFE.maxWidth - KNIFE.minWidth);
    item.height = KNIFE.height;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    // Fairness: half the time, a knife that would fall straight onto the
    // turkey is nudged to one side, so a narrow escape is always possible.
    if (random() < 0.5 && item.x < player.x + player.width && item.x + item.width > player.x) {
      item.x = player.x + player.width + 40 < FIELD.width - item.width
        ? player.x + player.width + 40
        : Math.max(0, player.x - item.width - 40);
    }
    item.speed = KNIFE.speed + KNIFE.speedPerLevel * (state.level - 1) + random() * KNIFE.speedJitter;
  }

  function spawnCorn() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_CORN;
    item.width = CORN.size;
    item.height = CORN.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = CORN.speed + CORN.speedPerLevel * (state.level - 1);
  }

  function knifeInterval() {
    return Math.max(KNIFE.minInterval, KNIFE.interval * KNIFE.intervalScale ** (state.level - 1));
  }

  /** Lay the kitchen ovens out once the run reaches the kitchen stage. */
  function placeOvens() {
    if (state.level < OVEN.firstLevel) return;
    const spots = [180, FIELD.width - 180 - OVEN.width];
    for (let index = 0; index < ovens.length; index += 1) {
      ovens[index].active = true;
      ovens[index].x = spots[index];
    }
  }

  /** Lose a life to a knife, the farmer or an oven; returns true when the run ends. */
  function applyHit(events) {
    if (player.invulnerable > 0 || player.dashTimer > 0) return events;
    state.lives -= 1;
    player.invulnerable = PLAYER.invulnerable;
    events |= EVENT_HIT;
    // The farmer stomps back to the fence, giving the turkey room to recover.
    farmer.x = 40;
    farmer.y = FIELD.groundY - farmer.height;
    farmer.mode = 'patrol';
    farmer.targetX = FIELD.width - 200;
    if (state.lives === 0) events |= EVENT_OVER;
    return events;
  }

  function moveToward(box, tx, ty, speed, dt) {
    const dx = tx - centreX(box);
    const dy = ty - centreY(box);
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length < 4) return true;
    const step = Math.min(length, speed * dt);
    box.x += (dx / length) * step;
    box.y += (dy / length) * step;
    box.x = Math.min(FIELD.width - box.width, Math.max(0, box.x));
    box.y = Math.min(FIELD.groundY - box.height, Math.max(FIELD.topY, box.y));
    return length - step < 4;
  }

  /**
   * One fixed step. `move` is { x, y, pointer }: a keyboard direction vector,
   * or a pointer target point to run toward. `dash` asks for a dash this step.
   * With `harmless` set (the title screen's backdrop) things move but nothing
   * touches the player and nothing scores.
   */
  function step(dt, move, dash, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
    placeOvens();

    // --- the turkey ---
    if (dash && player.dashCooldown <= 0 && !harmless) {
      player.dashTimer = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      events |= EVENT_DASH;
    }
    if (player.dashTimer > 0) player.dashTimer = Math.max(0, player.dashTimer - dt);
    if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    const speed = player.dashTimer > 0 ? PLAYER.dashSpeed : PLAYER.speed;
    let dx = move.x;
    let dy = move.y;
    if (move.pointer) {
      dx = centreX(player) < move.x - 8 ? 1 : centreX(player) > move.x + 8 ? -1 : 0;
      dy = centreY(player) < move.y - 8 ? 1 : centreY(player) > move.y + 8 ? -1 : 0;
    }
    const length = Math.sqrt(dx * dx + dy * dy);
    player.moving = length > 0;
    if (length > 0) {
      if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
      player.x += (dx / length) * speed * dt;
      player.y += (dy / length) * speed * dt;
    }
    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x));
    player.y = Math.min(FIELD.groundY - player.height, Math.max(FIELD.topY, player.y));

    // --- hiding: tucked behind a hay bale, the farmer loses the trail ---
    state.hidden = false;
    for (const bale of HAY) {
      if (overlaps(player, bale) && distance(player, farmer) > 140) {
        state.hidden = true;
        break;
      }
    }
    if (state.hidden && !wasHidden) events |= EVENT_HIDE;
    wasHidden = state.hidden;

    // --- the escape distance ---
    if (!harmless) {
      state.distance += DISTANCE_RATE * dt;
      if (state.distance >= ESCAPE_DISTANCE && !state.escaped) {
        state.escaped = true;
        state.score += 100;
        events |= EVENT_WIN;
        return events;
      }
    }

    // --- the farmer: chases when he sees the turkey, searches when he loses it ---
    const farmerSpeed = FARMER.speed + FARMER.speedPerLevel * (state.level - 1);
    if (!harmless) {
      const seen = !state.hidden && distance(player, farmer) < FARMER.sight;
      if (seen) {
        if (farmer.mode !== 'chase') {
          farmer.mode = 'chase';
          farmer.chaseTimer = FARMER.chaseTime;
          events |= EVENT_SPOTTED;
        }
        farmer.spotted = true;
      } else {
        farmer.spotted = false;
        if (farmer.mode === 'chase') {
          farmer.mode = 'search';
          farmer.searchTimer = FARMER.searchTime;
          farmer.targetX = centreX(player);
          farmer.targetY = centreY(player);
        }
      }
      if (farmer.mode === 'chase') {
        farmer.chaseTimer -= dt;
        moveToward(farmer, centreX(player), centreY(player), farmerSpeed, dt);
        if (distance(player, farmer) < FARMER.catchRadius) {
          events = applyHit(events);
          if (events & EVENT_OVER) return events;
        } else if (farmer.chaseTimer <= 0) {
          // Six seconds of chasing with no catch: the farmer gives up,
          // searches where he last saw the turkey, and wanders off.
          farmer.mode = 'search';
          farmer.searchTimer = FARMER.searchTime;
          farmer.targetX = centreX(player);
          farmer.targetY = centreY(player);
        }
      } else if (farmer.mode === 'search') {
        farmer.searchTimer -= dt;
        const arrived = moveToward(farmer, farmer.targetX, farmer.targetY, farmerSpeed * 0.8, dt);
        if (arrived || farmer.searchTimer <= 0) {
          farmer.mode = 'patrol';
          farmer.targetX = random.range(100, FIELD.width - 100);
          farmer.targetY = random.range(FIELD.topY + 40, FIELD.groundY - 120);
        }
      } else {
        const arrived = moveToward(farmer, farmer.targetX, farmer.targetY, farmerSpeed * 0.45, dt);
        if (arrived) {
          farmer.targetX = random.range(100, FIELD.width - 100);
          farmer.targetY = random.range(FIELD.topY + 40, FIELD.groundY - 120);
        }
      }
    }

    // --- falling knives and corn ---
    state.knifeTimer -= dt;
    if (state.knifeTimer <= 0) {
      spawnKnife();
      state.knifeTimer += knifeInterval();
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCorn();
      state.cornTimer += CORN.interval + random() * CORN.intervalJitter;
    }
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.y += item.speed * dt;
      if (item.y > FIELD.groundY) {
        item.active = false;
        if (item.kind === KIND_KNIFE && !harmless) state.score += KNIFE.dodgePoints;
        continue;
      }
      if (harmless || !overlaps(item, player)) continue;
      if (item.kind === KIND_CORN) {
        item.active = false;
        state.score += CORN.points;
        events |= EVENT_CORN;
      } else {
        const before = events;
        events = applyHit(events);
        if (events !== before) item.active = false;
        if (events & EVENT_OVER) return events;
      }
    }

    // --- kitchen ovens: standing in one's glow burns ---
    if (!harmless) {
      for (const oven of ovens) {
        if (!oven.active || !overlaps(player, oven)) continue;
        const before = events;
        events = applyHit(events);
        if (events & EVENT_OVER) return events;
        if (events !== before) break;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
