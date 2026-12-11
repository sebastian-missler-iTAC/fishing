// Cutscene view: letterbox bars, a typed story card, a typed talk box (portrait, name, lines, choices) and a dip to black, all inside one
// modal <dialog id="cine-dialog"> so the game underneath gets no input. Pure view: js/app/cutscene.js scripts it (camera, timing) and
// callers get promises back. E / Space / Enter / a tap advance (the first press only finishes the typing), Esc skips a story card.
import { JOURNEY } from "../game/tutorial.js";
import { ICONS } from "./icons.js";
import { GUIDE_PORTRAIT } from "./guide.js";

const $ = id => document.getElementById(id);
const escapeHtml = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const TYPE_MS = 24;     // per character
const GUARD_MS = 160;   // a press right after a line appeared only finishes it, never skips the next one
const DIP_MS = 520;     // fade to black and back (matches the CSS transition)

export function createCutsceneView({ npcPortrait, onOpened, onClosed, onAdvance }) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dlg = $("cine-dialog");
  const el = { card: $("cine-card"), skip: $("cine-skip"), say: $("cine-say"), portrait: $("cine-portrait"), name: $("cine-name"), text: $("cine-text"), extra: $("cine-extra"), choices: $("cine-choices"), dip: $("cine-dip") };
  dlg.tabIndex = -1;
  let typing = null;   // { node, text, i, timer, done }
  let pending = null;  // { resolve, kind: "card" | "line" | "choice", readyAt }
  let choiceIndex = 0, choiceList = [];

  const wait = ms => new Promise(r => setTimeout(r, ms));

  function finishTyping() {
    if (!typing) return false;
    const t = typing;
    typing = null;
    clearInterval(t.timer);
    t.node.textContent = t.text;
    t.done();
    return true;
  }
  /** Type `text` into `node`; resolves when it is complete (also when a press finishes it early). */
  function type(node, text) {
    finishTyping();
    return new Promise(resolve => {
      node.textContent = "";
      if (reduced || !text) { node.textContent = text; resolve(); return; }
      const t = typing = { node, text, i: 0, done: resolve, timer: 0 };
      t.timer = setInterval(() => {
        t.i++;
        node.textContent = text.slice(0, t.i);
        if (t.i >= text.length) finishTyping();
      }, TYPE_MS);
    });
  }
  /** Wait for the next advance press. */
  function press(kind) {
    return new Promise(resolve => { pending = { resolve, kind, readyAt: performance.now() + GUARD_MS }; });
  }
  function activate() {
    if (finishTyping()) { if (pending) pending.readyAt = performance.now() + GUARD_MS; return; }
    if (!pending || pending.kind === "choice" || performance.now() < pending.readyAt) return;
    const p = pending;
    pending = null;
    onAdvance?.();
    p.resolve("next");
  }
  function pick(index) {
    if (pending?.kind !== "choice" || !choiceList[index]) return;
    const p = pending;
    pending = null;
    onAdvance?.();
    p.resolve(choiceList[index].id);
  }
  function focusChoice(index) {
    choiceIndex = (index + choiceList.length) % choiceList.length;
    [...el.choices.children].forEach((b, n) => b.classList.toggle("on", n === choiceIndex));
    el.choices.children[choiceIndex]?.focus({ preventScroll: true });
  }
  function skip() {
    if (pending?.kind !== "card" || el.skip.hidden) return;
    const p = pending;
    pending = null;
    finishTyping();
    p.resolve("skip");
  }

  function onKey(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const choosing = pending?.kind === "choice";
    if (e.code === "Escape") {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.repeat) { if (!el.skip.hidden) skip(); else finishTyping(); }
      return;
    }
    if (["KeyE", "Space", "Enter", "NumpadEnter"].includes(e.code)) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      if (choosing && !typing) pick(choiceIndex); else activate();
      return;
    }
    if (choosing && /^(Arrow(Up|Down|Left|Right)|Key[WSAD])$/.test(e.code)) {
      e.preventDefault(); e.stopImmediatePropagation();
      focusChoice(choiceIndex + (/Up|Left|KeyW|KeyA/.test(e.code) ? -1 : 1));
      return;
    }
    if (choosing && /^Digit[1-9]$/.test(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); pick(Number(e.code.slice(5)) - 1); }
  }
  dlg.addEventListener("cancel", e => e.preventDefault()); // Esc skips the story, it never closes the dialog
  dlg.addEventListener("click", e => { if (!e.target.closest("button")) activate(); });
  el.skip.addEventListener("click", skip);
  el.choices.addEventListener("click", e => {
    const b = e.target.closest("button[data-choice]");
    if (b) pick(Number(b.dataset.choice));
  });
  el.choices.addEventListener("pointermove", e => {
    const b = e.target.closest("button[data-choice]");
    if (b && pending?.kind === "choice") focusChoice(Number(b.dataset.choice));
  });

  function journeyHtml() {
    const coins = n => `<span class="value"><span class="coin-icon" aria-hidden="true"></span>${n.toLocaleString("en")}</span>`;
    return `<div class="journey" role="list">${JOURNEY.map(j => `<span class="journey-stop" role="listitem">${ICONS[j.icon]}<b>${escapeHtml(j.label)}</b>${j.coins ? coins(j.coins) : "<small>start</small>"}</span>`).join("")}</div>`;
  }

  return {
    dialogOpen: () => dlg.open,
    /** E from the game's own dialog path (the capture handler below normally gets there first). */
    primary: activate,
    open() {
      if (dlg.open) return;
      dlg.showModal();
      dlg.focus({ preventScroll: true });
      addEventListener("keydown", onKey, true);
      onOpened?.();
    },
    close() {
      if (!dlg.open) return;
      finishTyping();
      pending = null;
      removeEventListener("keydown", onKey, true);
      el.card.textContent = "";
      el.card.classList.remove("typed");
      el.say.hidden = true;
      el.skip.hidden = true;
      el.dip.classList.remove("on");
      dlg.dataset.bars = "none";
      dlg.close();
      onClosed?.();
    },
    /** "full" (story), "thin" (talking) or "none". */
    setBars(mode) { dlg.dataset.bars = mode; },
    /** Fade to black (true) or back (false); resolves once the screen is fully black or visible again. */
    dip(on) {
      el.dip.classList.toggle("on", on);
      return wait(reduced ? 80 : DIP_MS);
    },
    wait,
    /** Black (or clear) at once, without the fade. */
    dipNow(on) {
      el.dip.style.transition = "none";
      el.dip.classList.toggle("on", on);
      void el.dip.offsetWidth;
      el.dip.style.transition = "";
    },
    /** One story card: typed text in the lower bar. Resolves "next" or, if Skip / Esc was used, "skip". */
    async card(text, { skippable = true } = {}) {
      el.say.hidden = true;
      el.skip.hidden = !skippable;
      el.card.classList.remove("typed");
      const typed = type(el.card, text);
      const advance = press("card");
      typed.then(() => el.card.classList.add("typed"));
      const result = await advance;
      return result;
    },
    clearCard() { finishTyping(); el.card.textContent = ""; el.card.classList.remove("typed"); },
    /**
     * Wren (or anyone) talks: each line is its own screen, typed. With `choices` the last line ends in buttons and the chosen id is
     * returned; without, null. `lines` are { text, journey? }.
     */
    async say({ name, outfit, lines, choices = null }) {
      el.skip.hidden = true;
      el.card.textContent = "";
      const src = outfit && npcPortrait?.(outfit);
      el.portrait.innerHTML = src ? `<img src="${src}" alt="" draggable="false">` : GUIDE_PORTRAIT;
      el.name.textContent = name;
      el.say.hidden = false;
      el.choices.replaceChildren();
      choiceList = [];
      for (let i = 0; i < lines.length; i++) {
        const last = i === lines.length - 1;
        el.choices.replaceChildren();
        choiceList = [];
        el.extra.innerHTML = lines[i].journey ? journeyHtml() : "";
        const typed = type(el.text, lines[i].text);
        const advance = last && choices ? null : press("line");
        if (advance) { await typed; await advance; continue; }
        await typed;
        choiceList = choices;
        el.choices.innerHTML = choices.map((c, n) => `<button type="button" class="${n ? "secondary" : "primary"} cine-choice" data-choice="${n}">${escapeHtml(c.label)} <span class="key" aria-hidden="true">${n + 1}</span></button>`).join("");
        focusChoice(0);
        return press("choice");
      }
      return null;
    },
    hideSay() { finishTyping(); pending = null; el.say.hidden = true; el.choices.replaceChildren(); el.extra.innerHTML = ""; },
  };
}
