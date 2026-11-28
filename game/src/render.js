// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the
// margin filled with the backdrop colour. Flat autumn shapes: a turkey, the
// farmer, hay bales, ovens, carving knives and corn cobs, canvas text for
// the HUD and the panels. Text that holds a number is rebuilt only when the
// number changes, so a frame allocates nothing.
import { ESCAPE_DISTANCE, FIELD, FONT, HAY, LIVES, PALETTE } from './config.js';
import { KIND_CORN, stageName } from './world.js';
import { DASH_BUTTON } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 134, line: 34, bottom: 70 };
const HEART = 22;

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

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const levelLabel = cachedLabel('Level ');
  const distanceLabel = cachedLabel('');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  let bob = 0;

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

  /** Map a screen pixel to a playfield point (for pointer steering). */
  function toField(clientX, clientY) {
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) * ratio - view.x) / view.scale,
      y: ((clientY - rect.top) * ratio - view.y) / view.scale,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  /** A falling carving knife, point down: a flat blade over a brown handle, as wide as its box. */
  function drawKnife(item) {
    const handle = item.height * 0.35;
    context.fillStyle = PALETTE.handle;
    context.fillRect(item.x + item.width * 0.4, item.y, item.width * 0.2, handle);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(item.x, item.y + handle);
    context.lineTo(item.x + item.width, item.y + handle);
    context.lineTo(item.x + item.width / 2, item.y + item.height);
    context.closePath();
    context.fill();
  }

  /** A corn cob: a yellow ellipse with kernel rows. */
  function drawCorn(item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(cx, cy, item.width / 3, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#c9971f';
    context.fillRect(cx - 1, cy - item.height / 2 + 3, 2, item.height - 6);
  }

  /** The turkey: a flat brown body under a fan of three tail colours, a small head and a red wattle. */
  function drawTurkey(player) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const bounce = player.moving ? Math.sin(bob * 10) * 2 : 0;
    for (let index = 0; index < 3; index += 1) {
      context.fillStyle = PALETTE.tail[index];
      context.beginPath();
      context.arc(cx, base - 12 + bounce, player.width * (0.62 - index * 0.12), Math.PI, 0);
      context.fill();
    }
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.ellipse(cx, base - 14 + bounce, player.width * 0.32, player.height * 0.42, 0, 0, Math.PI * 2);
    context.fill();
    // Head on the side the turkey faces, with a beak and a red wattle.
    const headX = cx + player.facing * 14;
    context.fillStyle = PALETTE.head;
    context.fillRect(headX - 7, base - 52 + bounce, 14, 18);
    context.fillStyle = '#e8a33c';
    context.beginPath();
    context.moveTo(headX + player.facing * 7, base - 44 + bounce);
    context.lineTo(headX + player.facing * 17, base - 40 + bounce);
    context.lineTo(headX + player.facing * 7, base - 36 + bounce);
    context.closePath();
    context.fill();
    context.fillStyle = '#222';
    context.fillRect(headX + player.facing * 2 - 2, base - 48 + bounce, 4, 4);
    context.fillStyle = PALETTE.wattle;
    context.fillRect(headX + player.facing * 2, base - 34 + bounce, 6, 10);
    // Legs, mid-stride while running.
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 4;
    const stride = player.moving ? Math.sin(bob * 10) * 6 : 0;
    context.beginPath();
    context.moveTo(cx - 8, base - 4);
    context.lineTo(cx - 8 + stride, base + 8);
    context.moveTo(cx + 8, base - 4);
    context.lineTo(cx + 8 - stride, base + 8);
    context.stroke();
    // Dash streaks while dashing.
    if (player.dashTimer > 0) {
      context.strokeStyle = 'rgba(255,255,255,0.7)';
      context.lineWidth = 3;
      for (let index = 0; index < 3; index += 1) {
        const y = base - 20 - index * 12;
        context.beginPath();
        context.moveTo(cx - player.facing * 30, y);
        context.lineTo(cx - player.facing * 58, y);
        context.stroke();
      }
    }
  }

  /** The farmer: straw hat, red shirt, blue overalls, and an angry glare. */
  function drawFarmer(farmer) {
    const cx = farmer.x + farmer.width / 2;
    const base = farmer.y + farmer.height;
    const facing = 1;
    // Legs.
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(cx - 16, base - 34, 13, 34);
    context.fillRect(cx + 3, base - 34, 13, 34);
    // Body: overalls over a red shirt.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(cx - 22, base - 66, 44, 34);
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(cx - 18, base - 66, 36, 26);
    context.fillStyle = '#d9b36a';
    context.fillRect(cx - 4, base - 66, 8, 8);
    // Arms reaching forward, holding a carving fork.
    context.fillStyle = PALETTE.farmerSkin;
    context.fillRect(cx + facing * 14, base - 58, 22, 10);
    context.strokeStyle = '#c9ced6';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(cx + facing * 36, base - 53);
    context.lineTo(cx + facing * 52, base - 53);
    context.moveTo(cx + facing * 52, base - 58);
    context.lineTo(cx + facing * 52, base - 48);
    context.stroke();
    // Head with a straw hat and angry brows.
    context.fillStyle = PALETTE.farmerSkin;
    context.fillRect(cx - 13, base - 88, 26, 24);
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(cx - 20, base - 92, 40, 6);
    context.fillRect(cx - 12, base - 104, 24, 12);
    context.fillStyle = '#222';
    context.fillRect(cx - 8, base - 80, 5, 4);
    context.fillRect(cx + 3, base - 80, 5, 4);
    context.strokeStyle = '#222';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(cx - 10, base - 86);
    context.lineTo(cx - 3, base - 83);
    context.moveTo(cx + 10, base - 86);
    context.lineTo(cx + 3, base - 83);
    context.stroke();
    // "!" when the farmer has spotted the turkey.
    if (farmer.spotted) {
      text('!', cx + 34, base - 104, 40, PALETTE.danger, 'center');
    }
  }

  /** A round hay bale with twine rings. */
  function drawHay(bale) {
    const cx = bale.x + bale.width / 2;
    const cy = bale.y + bale.height / 2;
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.ellipse(cx, cy, bale.width / 2, bale.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b98f2e';
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(cx, cy, bale.width / 2 - 12, bale.height / 2 - 12, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.ellipse(cx, cy, bale.width / 2 - 26, bale.height / 2 - 24, 0, 0, Math.PI * 2);
    context.stroke();
  }

  /** A hot kitchen oven: dark box, glowing door, chimney smoke. */
  function drawOven(oven, time) {
    context.fillStyle = PALETTE.oven;
    context.fillRect(oven.x, oven.y, oven.width, oven.height);
    context.fillStyle = PALETTE.ovenGlow;
    context.fillRect(oven.x + 18, oven.y + 22, oven.width - 36, oven.height - 34);
    context.fillStyle = '#ffd23e';
    context.fillRect(oven.x + 26, oven.y + 30, oven.width - 52, 10 + Math.sin(time * 6) * 3);
    context.fillStyle = '#222';
    context.fillRect(oven.x + oven.width - 30, oven.y - 22, 14, 24);
    context.fillStyle = 'rgba(200,200,200,0.5)';
    context.beginPath();
    context.arc(oven.x + oven.width - 23, oven.y - 34 - Math.sin(time * 2) * 4, 8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(oven.x + oven.width / 2 - 34, oven.y - 24, 68, 22);
    text('HOT!', oven.x + oven.width / 2, oven.y - 4, 18, PALETTE.danger, 'center');
  }

  function drawField(state, time) {
    const stage = Math.min(2, Math.floor((state.level - 1) / 2));
    context.fillStyle = PALETTE.sky[stage];
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun and clouds in the farmyard; beams in the barn; tiles in the kitchen.
    if (stage === 0) {
      context.fillStyle = '#ffd97a';
      context.beginPath();
      context.arc(1120, 90, 44, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.75)';
      context.beginPath();
      context.ellipse(300, 80, 90, 22, 0, 0, Math.PI * 2);
      context.ellipse(700, 60, 70, 18, 0, 0, Math.PI * 2);
      context.fill();
      // A red barn and a pumpkin patch on the horizon.
      context.fillStyle = '#a33327';
      context.fillRect(80, FIELD.topY + 8, 120, 70);
      context.fillStyle = '#7a241b';
      context.beginPath();
      context.moveTo(70, FIELD.topY + 10);
      context.lineTo(140, FIELD.topY - 22);
      context.lineTo(210, FIELD.topY + 10);
      context.closePath();
      context.fill();
      context.fillStyle = '#e8862e';
      for (let index = 0; index < 5; index += 1) {
        context.beginPath();
        context.arc(1080 + index * 34, FIELD.topY + 62, 13, 0, Math.PI * 2);
        context.fill();
      }
    } else if (stage === 1) {
      context.fillStyle = 'rgba(0,0,0,0.25)';
      for (let index = 0; index < 5; index += 1) context.fillRect(index * 280, 0, 18, FIELD.height);
      context.fillStyle = '#f2c94c';
      context.beginPath();
      context.arc(640, 70, 26, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = 'rgba(255,255,255,0.35)';
      for (let index = 0; index < 8; index += 1) {
        context.fillRect(0, 30 + index * 80, FIELD.width, 2);
        context.fillRect(index * 160, 0, 2, FIELD.topY);
      }
    }
    // Fence line across the top of the yard.
    context.fillStyle = PALETTE.fence;
    context.fillRect(0, FIELD.topY - 8, FIELD.width, 8);
    for (let x = 20; x < FIELD.width; x += 90) context.fillRect(x, FIELD.topY - 34, 10, 34);
    // Ground.
    context.fillStyle = PALETTE.ground[stage];
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    if (stage === 2) {
      context.fillStyle = 'rgba(0,0,0,0.2)';
      for (let x = 0; x < FIELD.width; x += 80) context.fillRect(x, FIELD.groundY, 2, FIELD.height - FIELD.groundY);
    }

    for (const bale of HAY) drawHay(bale);
    for (const oven of state.ovens) if (oven.active) drawOven(oven, time);

    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_CORN) drawCorn(item);
      else drawKnife(item);
    }

    // The farmer walks behind the turkey when the turkey hides in the hay.
    if (state.hidden) drawFarmer(state.farmer);
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) drawTurkey(player);
    if (!state.hidden) drawFarmer(state.farmer);

    if (state.hidden) {
      context.fillStyle = 'rgba(0,0,0,0.55)';
      context.fillRect(player.x + player.width / 2 - 42, player.y - 36, 84, 24);
      text('HIDDEN', player.x + player.width / 2, player.y - 14, 20, PALETTE.safe, 'center');
    }
  }

  function drawHeart(x, y, filled) {
    context.fillStyle = filled ? '#ff5a4e' : 'rgba(255,255,255,0.25)';
    context.beginPath();
    context.moveTo(x + HEART / 2, y + HEART * 0.85);
    context.bezierCurveTo(x, y + HEART * 0.4, x + HEART * 0.2, y, x + HEART / 2, y + HEART * 0.3);
    context.bezierCurveTo(x + HEART * 0.8, y, x + HEART, y + HEART * 0.4, x + HEART / 2, y + HEART * 0.85);
    context.fill();
  }

  function drawHud(state) {
    // A dark strip behind the HUD keeps the white text readable on every
    // stage, including the pale kitchen.
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(0, 0, FIELD.width, 104);
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 16, 28, PALETTE.text, 'left');
    text(levelLabel(state.level) + ' · ' + stageName(state.level), FIELD.width / 2, 16, 24, PALETTE.text, 'center');
    const firstHeart = FIELD.width - 24 - LIVES * (HEART + 8) + 8;
    for (let life = 0; life < LIVES; life += 1) drawHeart(firstHeart + life * (HEART + 8), 18, life < state.lives);
    // Escape progress: a bar to the forest gate.
    const barX = 24;
    const barY = 56;
    const barWidth = 420;
    const barHeight = 16;
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(barX, barY, barWidth, barHeight);
    context.fillStyle = PALETTE.safe;
    context.fillRect(barX, barY, barWidth * Math.min(1, state.distance / ESCAPE_DISTANCE), barHeight);
    context.strokeStyle = PALETTE.text;
    context.lineWidth = 2;
    context.strokeRect(barX, barY, barWidth, barHeight);
    text(distanceLabel(Math.floor(state.distance)) + 'm / ' + ESCAPE_DISTANCE + 'm to the forest', barX, barY + 22, 18, PALETTE.text, 'left');
    // Dash cooldown.
    const dashReady = state.player.dashCooldown <= 0;
    const dashX = DASH_BUTTON.x;
    const dashY = DASH_BUTTON.y;
    context.fillStyle = dashReady ? PALETTE.corn : 'rgba(0,0,0,0.55)';
    context.fillRect(dashX, dashY, DASH_BUTTON.width, DASH_BUTTON.height);
    context.strokeStyle = PALETTE.text;
    context.lineWidth = 2;
    context.strokeRect(dashX, dashY, DASH_BUTTON.width, DASH_BUTTON.height);
    text('DASH', dashX + DASH_BUTTON.width / 2, dashY + 30, 26, dashReady ? '#241d18' : PALETTE.muted, 'center');
    text(dashReady ? 'Space / tap' : Math.ceil(state.player.dashCooldown * 10) / 10 + 's', dashX + DASH_BUTTON.width / 2, dashY + 62, 16, dashReady ? '#241d18' : PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.corn;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is coming. The farmer wants you for dinner.',
    'Run 1000m to the forest gate. Dodge knives, grab corn,',
    'hide in the hay when the farmer closes in, dash to escape.',
    'Move: WASD / arrows / drag.',
    'Dash: Space / tap DASH. Pause: P.',
    '',
  ];
  const PAUSED_LINES = ['The knives will wait for you. The farmer will not.'];
  const OVER_LINES = ['', ''];
  const WIN_LINES = ['', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, time) {
    bob += 1 / 60;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, time);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('Turkey Run', TITLE_LINES, 'Press Enter or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score) + ' · ' + Math.floor(state.distance) + 'm run';
      OVER_LINES[1] = bestLabel(best);
      drawPanel('Caught for dinner', OVER_LINES, 'Press Enter or click to play again');
    } else if (screen === SCREEN_WIN) {
      WIN_LINES[0] = finalLabel(state.score) + ' · escaped in ' + Math.floor(state.elapsed) + 's';
      WIN_LINES[1] = bestLabel(best);
      drawPanel('ESCAPED!', WIN_LINES, 'Press Enter or click to run again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
