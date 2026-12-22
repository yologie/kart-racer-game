// input.js — keyboard state for driving, plus one-shot "pressed" events the
// race logic polls each frame (item use, pause, restart, respawn, mute, start).

const held = new Set();
const pressed = new Set();

const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyR', 'KeyP', 'KeyM',
  'ShiftLeft', 'ShiftRight', 'Enter', 'Escape',
]);

window.addEventListener('keydown', (e) => {
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  if (!e.repeat) pressed.add(e.code);
  held.add(e.code);
});
window.addEventListener('keyup', (e) => held.delete(e.code));
window.addEventListener('blur', () => held.clear());

const any = (...codes) => codes.some((c) => held.has(c));

export const keys = {
  get up() { return any('ArrowUp', 'KeyW'); },
  get down() { return any('ArrowDown', 'KeyS'); },
  get left() { return any('ArrowLeft', 'KeyA'); },
  get right() { return any('ArrowRight', 'KeyD'); },
  get drift() { return any('ShiftLeft', 'ShiftRight'); },
};

// True once per physical press; the press is consumed.
export function wasPressed(...codes) {
  let hit = false;
  for (const c of codes) if (pressed.delete(c)) hit = true;
  return hit;
}

export function clearPressed() { pressed.clear(); }
