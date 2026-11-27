// Langit Nusa — keyboard and mouse input.
// One job: turn key presses and canvas clicks into one tidy state the game reads each
// frame. Edge-triggered actions (turn, pause, restart) fire once per press.

export function makeInput(canvas) {
  const held = new Set();
  const just = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

  function toCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    just.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointerdown', (event) => {
    const p = toCanvas(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
    mouse.clicked = true;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toCanvas(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
  });

  return {
    mouse,
    read() {
      const state = {
        pitchUp: held.has('ArrowUp') || held.has('KeyW'),
        pitchDown: held.has('ArrowDown') || held.has('KeyS'),
        throttleUp: held.has('ArrowRight') || held.has('KeyD'),
        throttleDown: held.has('ArrowLeft') || held.has('KeyA'),
        flaps: held.has('Space'),
        turnPressed: just.has('KeyT') || just.has('KeyQ'),
        pausePressed: just.has('KeyP') || just.has('Escape'),
        restartPressed: just.has('KeyR'),
        mutePressed: just.has('KeyM'),
        backPressed: just.has('Escape'),
        enterPressed: just.has('Enter'),
        missionKey:
          just.has('Digit1') ? 0 : just.has('Digit2') ? 1 : just.has('Digit3') ? 2 : -1,
        anyPressed: just.size > 0,
      };
      return state;
    },
    endFrame() {
      just.clear();
      mouse.clicked = false;
    },
  };
}
