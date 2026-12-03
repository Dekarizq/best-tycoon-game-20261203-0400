// Keyboard and pointer input. One-shot presses (start, pause, build menu) are queued as bit
// flags and taken once by the loop, so a press between two frames is never lost or counted
// twice. Pointer clicks are queued with their logical coordinates for the loop to handle.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BUILD = 4;
export const ACTION_MUTE = 8;
export const ACTION_NEXT_DAY = 16;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const BUILD = new Set(['KeyB']);
const MUTE = new Set(['KeyM']);
const NEXT_DAY = new Set(['KeyN']);

export function createInput(target, toLogical) {
  let actions = 0;
  let clicks = [];

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (BUILD.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BUILD;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (NEXT_DAY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_NEXT_DAY;
    } else return;
    event.preventDefault();
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    const logical = toLogical(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
    clicks.push(logical);
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The pointer clicks since the last call, as {x, y} in logical coordinates. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
  };
}
