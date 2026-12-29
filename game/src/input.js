// input.js — keyboard and mouse state for Sundara Isles.
// Held keys are polled each frame; taps (E, M, I, H, P) queue as events
// the main loop drains, so no press is ever lost between frames.

export function createInput(canvas) {
  const held = new Set();
  const taps = [];
  const mouse = { x: 0, y: 0, clicked: null, wheel: 0 };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!event.repeat) taps.push(key);
    held.add(key);
  });
  window.addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousemove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  });
  canvas.addEventListener('mousedown', (event) => {
    mouse.clicked = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    mouse.wheel += Math.sign(event.deltaY);
  }, { passive: false });

  return {
    held,
    mouse,
    drainTaps() {
      return taps.splice(0, taps.length);
    },
    axis() {
      let x = 0;
      let y = 0;
      if (held.has('a') || held.has('arrowleft')) x -= 1;
      if (held.has('d') || held.has('arrowright')) x += 1;
      if (held.has('w') || held.has('arrowup')) y -= 1;
      if (held.has('s') || held.has('arrowdown')) y += 1;
      const len = Math.hypot(x, y);
      return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    running() {
      return held.has('shift');
    },
  };
}
