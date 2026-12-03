// Keyboard + touch input. Steering and throttle are read every frame; one-shot actions
// (confirm, pause, restart, mute) are queued and taken once by the loop.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  const touch = { left: false, right: false, gas: false, brake: false };

  function keyAction(code) {
    if (code === 'Space' || code === 'Enter') return ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') return ACTION_PAUSE;
    if (code === 'KeyR') return ACTION_RESTART;
    if (code === 'KeyM') return ACTION_MUTE;
    return 0;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) actions |= keyAction(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  // On-screen pedals for touch play: the buttons live in index.html.
  for (const [id, name] of [['btn-left', 'left'], ['btn-right', 'right'], ['btn-gas', 'gas'], ['btn-brake', 'brake']]) {
    const el = document.getElementById(id);
    if (!el) continue;
    const on = (event) => {
      event.preventDefault();
      touch[name] = true;
    };
    const off = (event) => {
      event.preventDefault();
      touch[name] = false;
    };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('click', (event) => event.preventDefault());
  }
  const gasBtn = document.getElementById('btn-gas');
  if (gasBtn) {
    gasBtn.addEventListener('pointerdown', () => {
      actions |= ACTION_CONFIRM;
    });
  }

  function steer() {
    let s = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA') || touch.left) s -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD') || touch.right) s += 1;
    return s;
  }

  function throttle() {
    let t = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW') || touch.gas) t += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS') || touch.brake) t -= 1;
    return t;
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { steer, throttle, takeActions };
}
