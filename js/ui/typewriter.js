// The typed-text effect shared by every talking dialog (cutscene talk box, villager speech, shop greeting).
// One typer types into one node at a time; a press finishes the line early (`finish()` returns true when it did).
const TYPE_MS = 24; // per character

export function createTyper({ reduced = matchMedia("(prefers-reduced-motion: reduce)").matches } = {}) {
  let run = null; // { node, text, i, timer, done }

  function finish() {
    if (!run) return false;
    const t = run;
    run = null;
    clearInterval(t.timer);
    t.node.textContent = t.text;
    t.done();
    return true;
  }
  /** Type `text` into `node`; resolves when it is complete (also when `finish()` ends it early). */
  function type(node, text) {
    finish();
    return new Promise(resolve => {
      node.textContent = "";
      if (reduced || !text) { node.textContent = text; resolve(); return; }
      const t = run = { node, text, i: 0, done: resolve, timer: 0 };
      t.timer = setInterval(() => {
        t.i++;
        node.textContent = text.slice(0, t.i);
        if (t.i >= text.length) finish();
      }, TYPE_MS);
    });
  }
  return { type, finish, get active() { return !!run; } };
}
