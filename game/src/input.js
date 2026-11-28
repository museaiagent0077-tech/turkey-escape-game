// Keyboard, mouse and touch input. Held keys give a steering vector;
// one-shot presses (start or restart, pause, dash, mute) are queued as bit
// flags and taken once by the loop, so a press between two frames is never
// lost and never counted twice. On a pointer device, dragging steers the
// turkey toward the pointer and tapping the on-screen DASH button dashes.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;
export const ACTION_MUTE = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const DASH = new Set(['Space', 'ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

/** The dash button's rectangle in field coordinates (drawn by the renderer). */
export const DASH_BUTTON = { x: 1116, y: 596, width: 140, height: 96 };

export function createInput(target) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  /** Pointer steering target in field coordinates, or null when not steering. */
  let steer = null;
  /** Converts a pointer event's client position to field coordinates. */
  let toField = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (DASH.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DASH;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
    steer = null;
  });

  function point(event) {
    return toField ? toField(event.clientX, event.clientY) : null;
  }
  target.addEventListener('pointerdown', (event) => {
    const p = point(event);
    if (p === null) {
      actions |= ACTION_CONFIRM;
      return;
    }
    if (p.x >= DASH_BUTTON.x && p.x <= DASH_BUTTON.x + DASH_BUTTON.width && p.y >= DASH_BUTTON.y && p.y <= DASH_BUTTON.y + DASH_BUTTON.height) {
      actions |= ACTION_DASH;
      return;
    }
    steer = p;
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    if (steer !== null) steer = point(event);
  });
  target.addEventListener('pointerup', () => {
    steer = null;
  });
  target.addEventListener('pointercancel', () => {
    steer = null;
  });

  return {
    /** Lets the renderer tell input how to map screen pixels to field points. */
    setFieldMapper(mapper) {
      toField = mapper;
    },
    /** The steering vector { x, y } with each component in [-1, 1]. */
    move() {
      if (steer !== null) return { x: steer.x, y: steer.y, pointer: true };
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0), pointer: false };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
