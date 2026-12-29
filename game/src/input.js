// LAST STONE input: drag to aim and throw, A/D for curl, hold SPACE
// (or the mouse) to sweep while a stone slides. Enter starts, P pauses,
// R restarts the match.
import { HACK } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas) {
  let actions = 0;
  let spin = 0;
  let sweepHeld = false;
  let pendingThrow = null;
  let dragging = false;
  let dragX = 0;
  let dragY = 0;
  let dragStartX = 0;
  let dragStartY = 0;
  let phase = 'aim'; // main.js tells the input which phase it is in
  let playerTurn = true; // main.js tells the input whose throw it is

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPos(event);
    if (phase === 'aim' && playerTurn) {
      dragging = true;
      dragStartX = p.x;
      dragStartY = p.y;
      dragX = p.x;
      dragY = p.y;
    } else if (phase === 'sliding') {
      sweepHeld = true;
    } else if (phase !== 'aim') {
      actions |= ACTION_CONFIRM;
    }
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const p = canvasPos(event);
    dragX = p.x;
    dragY = p.y;
  });
  canvas.addEventListener('pointerup', (event) => {
    if (dragging) {
      dragging = false;
      const dx = dragX - dragStartX;
      const dy = dragY - dragStartY;
      const len = Math.hypot(dx, dy);
      // A real drag (not a tap) is a throw: direction is the drag,
      // power is its length. A drag made on the AI's turn is dropped,
      // never queued for the player's next throw.
      if (playerTurn && len > 24) {
        pendingThrow = { angle: Math.atan2(dy, dx), power: Math.min(1, len / 300) };
      } else if (len <= 24) {
        actions |= ACTION_CONFIRM;
      }
    }
    sweepHeld = false;
  });
  canvas.addEventListener('pointercancel', () => {
    dragging = false;
    sweepHeld = false;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'Enter' || event.code === 'Space') {
      if (event.code === 'Enter') actions |= ACTION_CONFIRM;
      if (event.code === 'Space') {
        sweepHeld = true;
        event.preventDefault();
      }
    } else if (event.code === 'KeyP') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else if (event.code === 'KeyA' || event.code === 'ArrowLeft') spin = -1;
    else if (event.code === 'KeyD' || event.code === 'ArrowRight') spin = 1;
    else if (event.code === 'KeyS') spin = 0;
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') sweepHeld = false;
  });

  return {
    setPhase(value) {
      phase = value;
      if (value !== 'aim') dragging = false;
    },
    setPlayerTurn(value) {
      playerTurn = value;
      if (!value) {
        dragging = false;
        pendingThrow = null;
      }
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeThrow() {
      const taken = pendingThrow;
      pendingThrow = null;
      return taken;
    },
    get spin() {
      return spin;
    },
    get sweepHeld() {
      return sweepHeld;
    },
    /** Live aim preview while dragging: { angle, power } or null. */
    getAim() {
      if (!dragging) return null;
      const dx = dragX - dragStartX;
      const dy = dragY - dragStartY;
      const len = Math.hypot(dx, dy);
      if (len < 8) return null;
      return { angle: Math.atan2(dy, dx), power: Math.min(1, len / 300) };
    },
    get hack() {
      return HACK;
    },
  };
}
