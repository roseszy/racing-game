// Keyboard and mouse: arrows/WASD to drive, Space to drift, Shift for
// nitro, P to pause, M to mute, R to restart, Enter to start, Esc back to
// the menu. The mouse clicks the title screen's cards and buttons; the
// renderer fills in their rectangles each frame it draws them, and this
// module reads them back.
import { SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE } from './render.js';

export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_MENU = 'menu';

const KEY_ACTIONS = {
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
  KeyR: ACTION_RESTART,
  Enter: ACTION_CONFIRM,
};

/**
 * Create the input state. `onAction` is called for one-shot keys (pause,
 * mute, restart, confirm, menu, car/track picks); driving keys are read from
 * `input.drive` every step.
 */
export function createInput(onAction) {
  const input = {
    drive: { throttle: 0, brake: 0, steer: 0, drift: false, nitro: false },
    keys: new Set(),
  };
  const held = new Set();

  function updateDrive() {
    const up = held.has('ArrowUp') || held.has('KeyW');
    const down = held.has('ArrowDown') || held.has('KeyS');
    const left = held.has('ArrowLeft') || held.has('KeyA');
    const right = held.has('ArrowRight') || held.has('KeyD');
    input.drive.throttle = up ? 1 : 0;
    input.drive.brake = down ? 1 : 0;
    input.drive.steer = (left ? -1 : 0) + (right ? 1 : 0);
    input.drive.drift = held.has('Space');
    input.drive.nitro = held.has('ShiftLeft') || held.has('ShiftRight');
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    updateDrive();
    const action = KEY_ACTIONS[event.code];
    if (action) onAction(action);
    // Number keys pick a car (1/2/3/4) or a track (7/8/9) on the title screen.
    if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3' || event.code === 'Digit4') {
      onAction('car', Number(event.code.slice(-1)) - 1);
    }
    if (event.code === 'Digit7' || event.code === 'Digit8' || event.code === 'Digit9') {
      onAction('track', Number(event.code.slice(-1)) - 7);
    }
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    updateDrive();
  });

  window.addEventListener('blur', () => {
    held.clear();
    updateDrive();
  });

  return input;
}

/** Wire a canvas click to `onClick(x, y)` in logical 1280x720 coordinates. */
export function attachClicks(canvas, onClick) {
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    onClick(x, y);
  });
}

/** Handle one action key for the current screen; returns nothing. */
export function handleAction(state, action, value, fns) {
  if (action === ACTION_MUTE) {
    state.muted = !state.muted;
    if (state.audio) state.audio.setMuted(state.muted);
    return;
  }
  if (action === 'car' && state.screen === SCREEN_TITLE) {
    state.selection.carIndex = value;
    return;
  }
  if (action === 'track' && state.screen === SCREEN_TITLE) {
    fns.loadTrack(state, value);
    return;
  }
  if (action === ACTION_PAUSE) {
    if (state.screen === SCREEN_RACE || state.screen === SCREEN_PAUSED) fns.togglePause(state);
    else if (state.screen === SCREEN_RESULTS) fns.backToTitle(state);
    return;
  }
  if (action === ACTION_RESTART) {
    if (state.screen !== SCREEN_TITLE) fns.startRace(state);
    return;
  }
  if (action === ACTION_CONFIRM) {
    if (state.screen === SCREEN_TITLE) fns.startRace(state);
    else if (state.screen === SCREEN_RESULTS) fns.startRace(state);
    return;
  }
  if (action === ACTION_MENU && state.screen === SCREEN_RESULTS) fns.backToTitle(state);
}

/** Handle a click for the current screen, using the renderer's click targets. */
export function handleClick(state, x, y, fns) {
  if (state.screen === SCREEN_TITLE) {
    for (const card of state.carCards || []) {
      if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) {
        state.selection.carIndex = card.index;
        return;
      }
    }
    for (const card of state.trackCards || []) {
      if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) {
        fns.loadTrack(state, card.index);
        return;
      }
    }
    const b = state.startButton;
    if (b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) fns.startRace(state);
    return;
  }
  if (state.screen === SCREEN_RESULTS) {
    const b = state.restartButton;
    if (b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) fns.startRace(state);
  }
}
