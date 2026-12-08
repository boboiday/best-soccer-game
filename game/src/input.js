// Keyboard + mouse state. The game loop reads this object; the DOM
// wiring lives in attach() so Node tests can drive the same object
// directly without a browser.
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false, // Shift held
    passPressed: false, // Space, edge-triggered by the loop
    shootPressed: false, // Shift tap, edge-triggered by the loop
    confirmPressed: false, // Enter, edge-triggered
    restartPressed: false, // R, edge-triggered
    click: null, // {x, y} in canvas pixels, consumed by the loop
    mouse: { x: 0, y: 0 },
    // Facing the player last moved toward; used to pick a pass target.
    faceX: 1,
    faceY: 0,
  };
}

const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) {
      input[KEYMAP[e.code]] = true;
      e.preventDefault();
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (!input.sprint) input.shootPressed = true;
      input.sprint = true;
      e.preventDefault();
    }
    if (e.code === 'Space') {
      if (!e.repeat) input.passPressed = true;
      e.preventDefault();
    }
    if (e.code === 'Enter') input.confirmPressed = true;
    if (e.code === 'KeyR') input.restartPressed = true;
    if (e.code === 'KeyM') {
      // Mute toggle is handled by main.js through this flag.
      input.mutePressed = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.sprint = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.click = {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Direction the controlled player wants to move, normalised.
export function moveVector(input) {
  const x = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const y = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (x === 0 && y === 0) return { x: 0, y: 0 };
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}
