// Keyboard, mouse, touch and virtual joystick normalized into the same game actions:
//   move {x, y} (screen space, y = up), interact (E/Enter/action button, edge),
//   hook (Space/click edge), reel (Space/pointer held), taps (screen points),
//   cast { down (edge), held, cancel, viaButton } (Space or the on-screen cast button: hold to charge, release to cast; with the rod the held mouse button charges too),
//   pointer { x, y, at } (last mouse position over the world, for the hunting reticle and the rod's cast direction), mouseHeld, sneak (Shift)
const MOVE_KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const INTERACT_KEYS = new Set(["KeyE", "Enter"]);

export function createInput({ canvas, joystick, knob, reelPad, castButton }) {
  const keys = new Set();
  let interactQueued = false;
  let hookQueued = false;
  let pointerReel = false;
  let castDown = false, castCancel = false, castPointer = null; // castPointer: the pointer holding the cast button
  let taps = [];
  const pointer = { x: 0, y: 0, at: -Infinity, over: false }; // over: the mouse is on the canvas
  const stick = { id: null, x: 0, y: 0 };

  const isTyping = e => e.target instanceof HTMLElement && e.target.closest("input, textarea, select");
  // Inside an open dialog, Space/Enter belong to its buttons and form controls.
  const inDialog = e => !!document.querySelector("dialog[open]") ||
    (e.target instanceof Element && !!e.target.closest("dialog[open]"));
  // A HUD / catch-card button that kept focus after a mouse click must not eat gameplay keys.
  // Enter still clicks a button the player reached by tabbing (keyboard accessibility).
  const keyboardFocusedButton = e => e.target instanceof HTMLButtonElement && e.target.matches(":focus-visible");

  addEventListener("keydown", e => {
    if (isTyping(e)) return;
    const dialog = inDialog(e);
    if (MOVE_KEYS[e.code]) e.preventDefault();
    // Outside dialogs Space is always the hook/reel key: never scroll or activate a focused button.
    if (e.code === "Space" && !dialog) e.preventDefault();
    if (e.code === "Enter" && !dialog && e.target instanceof HTMLButtonElement && !keyboardFocusedButton(e)) e.preventDefault();
    if (!e.repeat && INTERACT_KEYS.has(e.code)) {
      // Enter on a focused button (in a dialog, or tabbed to) clicks that button, not the world.
      const clicksButton = e.code === "Enter" && e.target instanceof HTMLButtonElement && (dialog || keyboardFocusedButton(e));
      if (!clicksButton) interactQueued = true;
    }
    if (!e.repeat && e.code === "Space" && !dialog) { hookQueued = true; castDown = true; }
    keys.add(e.code);
  });
  // Buttons activate on Space keyup (Firefox) — block that outside dialogs too.
  addEventListener("keyup", e => {
    keys.delete(e.code);
    if (e.code === "Space" && !isTyping(e) && !inDialog(e)) e.preventDefault();
  });
  // Missed keyups/pointerups (alt-tab, tab switch, focus stolen) must not leave anything held.
  const releaseAll = () => {
    castCancel = castCancel || keys.has("Space") || castPointer !== null || pointerReel;
    castPointer = null; castDown = false;
    keys.clear();
    pointerReel = false;
    hookQueued = interactQueued = false;
    taps = [];
    stick.id = null; stick.x = stick.y = 0;
    knob.style.transform = "";
  };
  addEventListener("blur", releaseAll);
  document.addEventListener("visibilitychange", () => { if (document.hidden) releaseAll(); });

  // World canvas: tap/click = move target, hook or reel.
  canvas.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    pointerReel = true;
    const mouse = e.pointerType === "mouse";
    if (mouse) Object.assign(pointer, { x: e.clientX, y: e.clientY, at: performance.now() });
    taps.push({ x: e.clientX, y: e.clientY, mouse });
  });
  canvas.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") Object.assign(pointer, { x: e.clientX, y: e.clientY, at: performance.now(), over: true });
  });
  canvas.addEventListener("pointerleave", () => { pointer.over = false; });
  reelPad.addEventListener("pointerdown", e => {
    e.preventDefault();
    pointerReel = true;
    taps.push({ x: e.clientX, y: e.clientY, pad: true });
  });
  const release = () => { pointerReel = false; };
  // Cast button (touch, and the mouse): holding it is the same as holding Space.
  castButton.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    castPointer = e.pointerId;
    castDown = true;
    try { castButton.setPointerCapture(e.pointerId); } catch { /* capture is a nicety */ }
  });
  const endCast = e => { if (e.pointerId === castPointer) castPointer = null; };
  castButton.addEventListener("pointerup", endCast);
  castButton.addEventListener("pointercancel", e => { if (e.pointerId === castPointer) { castPointer = null; castCancel = true; } });
  castButton.addEventListener("contextmenu", e => e.preventDefault());
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);

  // Virtual joystick.
  const RADIUS = 46;
  const updateStick = e => {
    const r = joystick.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) { dx *= RADIUS / len; dy *= RADIUS / len; }
    stick.x = dx / RADIUS;
    stick.y = -dy / RADIUS;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  joystick.addEventListener("pointerdown", e => {
    e.preventDefault();
    stick.id = e.pointerId;
    try { joystick.setPointerCapture(e.pointerId); } catch { /* capture is a nicety */ }
    updateStick(e);
  });
  joystick.addEventListener("pointermove", e => { if (e.pointerId === stick.id) updateStick(e); });
  const endStick = e => {
    if (e.pointerId !== stick.id) return;
    stick.id = null;
    stick.x = stick.y = 0;
    knob.style.transform = "";
  };
  joystick.addEventListener("pointerup", endStick);
  joystick.addEventListener("pointercancel", endStick);

  return {
    releaseAll,
    queueInteract() { interactQueued = true; },
    /** Drop a queued interact (when a keypress was already consumed by a dialog). */
    cancelInteract() { interactQueued = false; },
    poll() {
      let x = 0, y = 0;
      for (const code of keys) {
        const m = MOVE_KEYS[code];
        if (m) { x += m[0]; y += m[1]; }
      }
      if (stick.id !== null && Math.hypot(stick.x, stick.y) > 0.15) { x += stick.x; y += stick.y; }
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      const actions = {
        move: { x, y },
        interact: interactQueued,
        hook: hookQueued || taps.length > 0,
        reel: pointerReel || keys.has("Space"),
        taps,
        cast: { down: castDown, held: keys.has("Space") || castPointer !== null, cancel: castCancel, viaButton: castPointer !== null },
        pointer, mouseHeld: pointerReel, sneak: keys.has("ShiftLeft") || keys.has("ShiftRight"),
      };
      castDown = castCancel = false;
      interactQueued = false;
      hookQueued = false;
      taps = [];
      return actions;
    },
  };
}
