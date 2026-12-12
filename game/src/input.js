// Keyboard and mouse, both first-class: arrows/WASD walk, a click charts a
// route and walks it, right-click chalks, and the tool keys sit under the
// left hand. Input only reports intent; the main loop decides what it means.

const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
};

const KEY_ACTIONS = {
  Space: 'pick',
  KeyC: 'chalk',
  KeyR: 'rope',
  KeyQ: 'compass',
  KeyM: 'mute',
  KeyP: 'pause',
  Escape: 'pause',
  Enter: 'confirm',
};

export function makeInput(canvas, handlers) {
  const held = new Set();
  let lastDir = null;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (KEY_DIRS[event.code]) event.preventDefault();
      return;
    }
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      held.add(event.code);
      lastDir = dir;
      handlers.onDirection(dir);
      return;
    }
    const action = KEY_ACTIONS[event.code];
    if (action) {
      event.preventDefault();
      handlers.onAction(action);
    }
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (KEY_DIRS[event.code] && held.size === 0) lastDir = null;
    else if (KEY_DIRS[event.code]) {
      const still = [...held].find((code) => KEY_DIRS[code]);
      lastDir = still ? KEY_DIRS[still] : null;
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * (canvas.width / rect.width);
    const py = (event.clientY - rect.top) * (canvas.height / rect.height);
    if (event.button === 2) handlers.onRightClick(px, py);
    else handlers.onClick(px, py);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    heldDirection() { return lastDir; },
    clearHeld() { held.clear(); lastDir = null; },
  };
}
