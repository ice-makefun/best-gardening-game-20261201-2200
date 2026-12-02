// Keyboard and mouse input. The game reads it once a frame: held keys for
// movement, pressed keys for one-shot actions, and the mouse position plus
// clicks for pointing at beds.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SLEEP = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;
export const ACTION_REFILL = 32;

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, down: false };

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
    mouse.clicked = true;
  }
  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    mouse,
    // Movement held this frame: -1, 0 or 1 on each axis.
    move() {
      let x = 0;
      let y = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
      return { x, y };
    },
    // One-shot actions pressed since the last frame.
    takeActions() {
      let actions = 0;
      if (pressed.has('Enter') || pressed.has('Space')) actions |= ACTION_CONFIRM;
      if (pressed.has('KeyP') || pressed.has('Escape')) actions |= ACTION_PAUSE;
      if (pressed.has('KeyN')) actions |= ACTION_SLEEP;
      if (pressed.has('KeyM')) actions |= ACTION_MUTE;
      if (pressed.has('KeyR')) actions |= ACTION_RESTART;
      if (pressed.has('KeyE')) actions |= ACTION_REFILL;
      pressed.clear();
      return actions;
    },
    // The seed / tool number key pressed since the last frame, or -1.
    takeToolKey() {
      for (let i = 0; i < 5; i += 1) {
        if (pressed.has(`Digit${i + 1}`)) {
          pressed.delete(`Digit${i + 1}`);
          return i;
        }
      }
      return -1;
    },
    // True while the mouse button is held over the canvas.
    mouseDown() {
      return mouse.down;
    },
    // True once, on the frame the mouse was clicked.
    takeClick() {
      const was = mouse.clicked;
      mouse.clicked = false;
      return was;
    },
    // The key that was pressed, for the help line. Empty when none.
    takeAnyKey() {
      if (pressed.size === 0) return '';
      const first = pressed.values().next().value;
      pressed.clear();
      return first;
    },
  };
}
