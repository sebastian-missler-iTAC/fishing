// Wren's tour: the objective card in the HUD and her talk dialog (greeting, hints, skip, goodbye).
// Pure view: callers pass what happened in (step data) and callbacks out; the game decides what each choice does.
import { GUIDE, JOURNEY, SPECIES_COUNT, STEP_IDS } from "../game/tutorial.js";
import { LAKE_ORDER } from "../game/content.js";
import { HUNTER } from "../game/huntTour.js";
import { ICONS } from "./icons.js";

const $ = id => document.getElementById(id);
const isTouch = () => document.body.classList.contains("touch");
const escapeHtml = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const coins = n => `<span class="value"><span class="coin-icon" aria-hidden="true"></span>${n.toLocaleString("en")}</span>`;
const key = k => `<span class="key">${k}</span>`;

/** Wren's portrait: sou'wester, ginger hair, rosy cheeks. */
export const GUIDE_PORTRAIT = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <circle cx="32" cy="32" r="30" fill="#cfe6e4"/>
  <path d="M14 52c2-9 9-13 18-13s16 4 18 13Z" fill="#f0bf3a" stroke="#c99422" stroke-width="1.5"/>
  <path d="M25 41c3 3 11 3 14 0l-1 5h-12Z" fill="#3f8f8a"/>
  <path d="M19 29c-2 6-1 13 2 16" fill="none" stroke="#c8642e" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="32" cy="30" rx="12" ry="12.5" fill="#f0c9a0"/>
  <circle cx="27.5" cy="30" r="1.9" fill="#2a211c"/><circle cx="36.5" cy="30" r="1.9" fill="#2a211c"/>
  <circle cx="24.5" cy="34.5" r="2.2" fill="#eaa38c" opacity="0.8"/><circle cx="39.5" cy="34.5" r="2.2" fill="#eaa38c" opacity="0.8"/>
  <path d="M29 36c1.8 1.6 4.2 1.6 6 0" fill="none" stroke="#2a211c" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M21 26c2-5 7-7 11-7s9 2 11 7c-4-2-7-2-11-2s-7 0-11 2Z" fill="#c8642e"/>
  <path d="M20 23c0-8 5.5-13 12-13s12 5 12 13Z" fill="#f0bf3a" stroke="#c99422" stroke-width="1.4"/>
  <path d="M20 22.5h24" stroke="#3f8f8a" stroke-width="2.6"/>
  <path d="M10 25c6-3 14-3.5 22-3.5s16 .5 22 3.5c-1 2-4 3-6 2.6-5-1.2-10-1.6-16-1.6s-11 .4-16 1.6c-2 .4-5-.6-6-2.6Z" fill="#f0bf3a" stroke="#c99422" stroke-width="1.4" stroke-linejoin="round"/>
</svg>`;

/** Hugo's portrait: green felt hat with a feather, grey-brown beard, fern jacket. */
export const HUNTER_PORTRAIT = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <circle cx="32" cy="32" r="30" fill="#dfe6cf"/>
  <path d="M13 53c2-10 9-14 19-14s17 4 19 14Z" fill="#5f7d44" stroke="#4a6334" stroke-width="1.5"/>
  <path d="M28 40h8l-1 6h-6Z" fill="#c9a77a"/>
  <ellipse cx="32" cy="31" rx="12" ry="12.5" fill="#e3b48c"/>
  <path d="M20 32c0 10 5 14 12 14s12-4 12-14c-3 3-7 4-12 4s-9-1-12-4Z" fill="#8a6a4f"/>
  <path d="M27 37c3-1.6 7-1.6 10 0" fill="none" stroke="#6b5039" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="27.5" cy="29.5" r="1.9" fill="#2a211c"/><circle cx="36.5" cy="29.5" r="1.9" fill="#2a211c"/>
  <path d="M24.5 26.4l5-1M34.5 25.4l5 1" stroke="#6b5039" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M19 22c0-7 6-11 13-11s13 4 13 11Z" fill="#6f8a4a" stroke="#4f6533" stroke-width="1.4"/>
  <path d="M19.5 21.5h25" stroke="#b5633a" stroke-width="2.4"/>
  <path d="M11 24c6-3 14-3.4 21-3.4s15 .4 21 3.4c-1 2-4 2.8-6 2.4-5-1-10-1.4-15-1.4s-10 .4-15 1.4c-2 .4-5-.4-6-2.4Z" fill="#6f8a4a" stroke="#4f6533" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M42 21c3-5 7-8 11-9-2 4-5 8-10 10Z" fill="#e8d9a8" stroke="#b59c5d" stroke-width="1"/>
</svg>`;

export function createGuide({ onOpened, onClosed, onSkipRequest, npcPortrait }) {
  const el = {
    card: $("tour-card"), ico: $("tour-ico"), step: $("tour-step"), title: $("tour-title"), tip: $("tour-tip"), skip: $("tour-skip"),
    dialog: $("guide-dialog"), heading: $("guide-title"), body: $("guide-body"), actions: $("guide-actions"),
  };
  const portrait = $("guide-portrait");
  // The 3D-model photo when WebGL gave us one, else the hand-drawn SVG.
  const setPortrait = hunter => {
    const src = npcPortrait?.(hunter ? "hugo" : "guide");
    portrait.innerHTML = src ? `<img src="${src}" alt="" draggable="false">` : hunter ? HUNTER_PORTRAIT : GUIDE_PORTRAIT;
  };
  setPortrait(false);
  el.skip.innerHTML = ICONS.close;
  el.skip.addEventListener("pointerdown", e => e.stopPropagation());
  el.skip.addEventListener("click", () => onSkipRequest());
  el.dialog.addEventListener("click", e => { if (e.target === el.dialog || e.target.closest("[data-close]")) el.dialog.close(); });
  el.dialog.addEventListener("close", () => { flow = null; onClosed(); });
  el.actions.addEventListener("click", e => {
    const b = e.target.closest("button[data-act]");
    if (b && flow) run(b.dataset.act);
  });

  let flow = null; // { pages, index, onFinish, onSkip }
  let openedAt = 0;
  const last = {};

  function render() {
    const page = flow.pages[flow.index];
    el.heading.textContent = page.title;
    el.body.innerHTML = page.html;
    const dots = flow.pages.length > 1
      ? `<span class="guide-dots" aria-hidden="true">${flow.pages.map((_, i) => `<i class="${i === flow.index ? "on" : ""}"></i>`).join("")}</span>` : "<span></span>";
    el.actions.innerHTML = `${dots}<span class="guide-buttons">${page.secondary ? `<button type="button" class="secondary" data-act="${page.secondary.act}">${page.secondary.label}</button>` : ""}`
      + `<button type="button" class="primary" data-act="${page.primary.act}">${page.primary.label} ${key("E")}</button></span>`;
    openedAt = performance.now();
    el.actions.querySelector(".primary").focus({ preventScroll: true });
  }

  function run(act) {
    if (act === "next") { flow.index++; render(); return; }
    if (act === "ask-skip") { flow.pages = [flow.skipPage?.() ?? skipPage()]; flow.index = 0; render(); return; }
    // Swap pages in place: closing and reopening would let the old dialog's close event reset the new one.
    if (act === "replay") { flow = { pages: introPages(true), index: 0, onFinish: flow.onReplay }; render(); return; }
    const { onFinish, onSkip } = flow;
    if (act === "back") { const resume = flow.resume; flow.pages = resume.pages; flow.index = resume.index; render(); return; }
    el.dialog.close();
    if (act === "finish") onFinish?.();
    if (act === "skip") onSkip?.();
  }

  function open(pages, { onFinish, onSkip, onReplay, hunter = false, orderClaimed = false } = {}) {
    if (el.dialog.open) return;
    flow = { pages, index: 0, onFinish, onSkip, onReplay, orderClaimed };
    setPortrait(hunter);
    render();
    el.dialog.showModal();
    el.actions.querySelector(".primary").focus({ preventScroll: true });
    openedAt = performance.now();
    onOpened();
  }

  function skipPage() {
    // "Keep touring" goes back to where the player was in the dialog (or closes it when skip came from the HUD card).
    if (flow && flow.pages[flow.index] && !flow.pages[flow.index].isSkip) flow.resume = { pages: flow.pages, index: flow.index };
    return {
      isSkip: true, title: "Skip the tour?",
      html: `<p class="guide-lead">No problem! You can explore on your own.</p>
        <div class="guide-rows">${row("pin", flow?.orderClaimed ? "Nell's notice board has fresh village orders every day." : `Nell's first order waits at the notice board: ${LAKE_ORDER.count} lake fish for ${coins(LAKE_ORDER.coins)}.`)}</div>`,
      secondary: { label: "Keep touring", act: flow?.resume ? "back" : "close" },
      primary: { label: "Skip tour", act: "skip" },
    };
  }

  function huntSkipPage() {
    if (flow && flow.pages[flow.index] && !flow.pages[flow.index].isSkip) flow.resume = { pages: flow.pages, index: flow.index };
    return {
      isSkip: true, title: "Skip the hunting tour?",
      html: `<p class="guide-lead">Fair enough, you know your way around a bow.</p>
        <div class="guide-rows">${row("paw", "The Whispering Woods are right behind my lodge. Bring me what you find.")}</div>`,
      secondary: { label: "Keep going", act: flow?.resume ? "back" : "close" },
      primary: { label: "Skip tour", act: "skip" },
    };
  }

  const row = (icon, html) => `<div class="guide-row">${ICONS[icon]}<span>${html}</span></div>`;

  function introPages(replay = false) {
    const touch = isTouch();
    const out = replay ? { label: "Not now", act: "close" } : { label: "Skip tour", act: "ask-skip" };
    const journey = JOURNEY.map(j => `<span class="journey-stop" role="listitem">${ICONS[j.icon]}<b>${j.label}</b>${j.coins ? coins(j.coins) : "<small>start</small>"}</span>`).join("");
    return [
      {
        title: `Hi, I'm ${GUIDE.name}!`,
        html: `<p class="guide-lead">Welcome to Driftwood Cove! I help newcomers settle in.</p>
          <p>The waters around the village are full of fish. Let me show you how things work here.</p>`,
        secondary: out, primary: { label: "Next", act: "next" },
      },
      {
        title: "Your fishing journey",
        html: `<div class="journey" role="list">${journey}</div>
          <p>Aim with the mouse and hold the button to cast, sell your catch to Mira and buy fishing permits for new waters at the Permit Office. Later a boat and an old trawler take you out to sea.</p>`,
        secondary: out, primary: { label: "Next", act: "next" },
      },
      {
        title: "Grow as you go",
        html: `<div class="guide-rows">
          ${row("coin", "Coins buy rods, reels and lines at Hook & Reel, and bait there or at kiosks.")}
          ${row("sprout", `Fish give XP. A skill point every level, and a bonus point every fifth (${touch ? "Skills button" : key("K")}).`)}
          ${row("board", `${SPECIES_COUNT} creatures to collect, some only in rain, fog or storms.`)}
          ${row("pin", "Nell's village orders pay better than the market.")}
        </div>`,
        secondary: out, primary: { label: "Show me around", act: "finish" },
      },
    ];
  }

  return {
    /** Outside the tour: tips for right now, or the tour again. */
    help(tips, { onReplay }) {
      open([
        {
          title: GUIDE.name,
          html: `<p class="guide-lead">Need a hand?</p><p>I can share a few tips, or show you around once more.</p>`,
          secondary: { label: "Replay tour", act: "replay" }, primary: { label: "Show tips", act: "next" },
        },
        {
          title: "Tips for you",
          html: `<div class="guide-rows">${tips.map(t => row(t.icon, escapeHtml(t.text))).join("")}</div>`,
          primary: { label: "Thanks!", act: "close" },
        },
      ], { onReplay });
    },
    dialogOpen: () => el.dialog.open,
    /** E inside the dialog: the highlighted button (after a short guard against double presses). */
    primary() {
      if (!el.dialog.open || performance.now() - openedAt < 350) return;
      el.actions.querySelector(".primary")?.click();
    },
    intro: handlers => open(introPages(), handlers),
    /** Mid-tour chat: the current objective again, with a way out. */
    talk(step, tip, handlers) {
      open([{
        title: GUIDE.name,
        html: `<p class="guide-lead">Next stop:</p><div class="guide-rows">${row(step.icon, `<b>${escapeHtml(step.title)}</b><br>${escapeHtml(tip)}`)}</div>`,
        secondary: { label: "Skip tour", act: "ask-skip" }, primary: { label: "Got it", act: "close" },
      }], handlers);
    },
    confirmSkip(handlers) {
      if (el.dialog.open) return;
      flow = null;
      open([skipPage()], handlers);
    },
    finish(handlers) {
      const touch = isTouch();
      open([{
        title: "You're all set!",
        html: `<p class="guide-lead">That's the cove! A few last tips:</p>
          <div class="guide-rows">
            ${row("pin", handlers.orderClaimed ? "Nell's notice board posts fresh village orders every day." : `Nell's welcome order: ${LAKE_ORDER.count} lake fish for ${coins(LAKE_ORDER.coins)}.`)}
            ${row("bag", touch ? "Your bag and skills are in the buttons at the top right." : `${key("I")} opens your bag, ${key("K")} your skills.`)}
            ${row("house", "Sleep in your bed to skip to any time of day.")}
            ${row("book", touch ? "The menu button opens the pause menu. Save Game writes the save." : `${key("Esc")} opens the menu. Choose Save Game to save.`)}
          </div>
          <p>Need me again? I'll be on the lake path with tips.</p>`,
        primary: { label: "Happy fishing!", act: "finish" },
      }], handlers);
    },

    /** Hugo, right after buying a weapon: what hunting is, then the first objective. */
    huntIntro(weapon, firstStep, firstTip, handlers) {
      const touch = isTouch();
      const pages = weapon === "rifle" ? [{
        title: "A rifle, eh?",
        html: `<p class="guide-lead">She reaches far, but she's loud.</p>
          <div class="guide-rows">
            ${row("target", "More than twice the bow's range. Open ground is where she shines.")}
            ${row("paw", "Every shot scares off everything nearby, and the area stays quiet for a minute.")}
            ${row("compass", touch ? "The tool button switches between rod, bow and rifle." : `${key("Q")} switches between rod, bow and rifle.`)}
          </div>`,
        primary: { label: "Let's try it", act: "finish" },
      }] : [{
        title: `I'm ${HUNTER.name}`,
        html: `<p class="guide-lead">A fine first bow! Let me show you how we hunt around here.</p>
          <div class="guide-rows">
            ${row("paw", "Animals live in the hunting grounds, starting with the Whispering Woods behind the lodge.")}
            ${row("bow", touch ? "The tool button switches between rod and bow. The cast button becomes your shoot button." : `${key("Q")} switches between rod and bow. Arrows are free.`)}
            ${row("bag", "Animals go into the same bag as your fish. I pay full price for them.")}
          </div>`,
        secondary: { label: "I know how", act: "ask-skip" }, primary: { label: "Next", act: "next" },
      }, {
        title: "Your first hunt",
        html: `<div class="guide-rows">
            ${row("feather", touch ? "Move slowly. Animals notice you by distance and noise." : `Hold ${key("Shift")} to sneak. Animals notice you by distance and noise.`)}
            ${row("target", touch ? "Hold the shoot button: the circle shrinks while you stand still. Let go to shoot." : "Point with the mouse, hold the button or Space to steady the circle, let go to shoot.")}
            ${row("pin", `<b>First:</b> ${escapeHtml(firstStep.title)}. ${escapeHtml(firstTip)}`)}
          </div>`,
        secondary: { label: "I know how", act: "ask-skip" }, primary: { label: "Off I go", act: "finish" },
      }];
      open(pages, { ...handlers, hunter: true });
      flow.skipPage = huntSkipPage;
    },
    huntTalk(step, tip, handlers) {
      open([{
        title: HUNTER.name,
        html: `<p class="guide-lead">Next:</p><div class="guide-rows">${row(step.icon, `<b>${escapeHtml(step.title)}</b><br>${escapeHtml(tip)}`)}</div>`,
        secondary: { label: "Skip tour", act: "ask-skip" }, primary: { label: "Got it", act: "close" },
      }], { ...handlers, hunter: true });
      flow.skipPage = huntSkipPage;
    },
    confirmHuntSkip(handlers) {
      if (el.dialog.open) return;
      flow = null;
      open([huntSkipPage()], { ...handlers, hunter: true });
    },
    huntFinish(weapon) {
      const touch = isTouch();
      open([{
        title: "That's hunting!",
        html: `<p class="guide-lead">${weapon === "rifle" ? "Clean work at that distance." : "Well done, hunter! A few last words:"}</p>
          <div class="guide-rows">
            ${row("compass", "Wind drifts arrows a little, more in rain and storms. Running animals need a little lead.")}
            ${row("target", "Clean chest shots are worth more than wounded animals.")}
            ${row("sprout", "Hunting gives XP on the same bar as fishing.")}
            ${row("bag", touch ? "Sell animals to me at full price, or at Mira's and the kiosks for 90%." : `${key("I")} shows your bag. I pay full price for animals, Mira and the kiosks 90%.`)}
          </div>`,
        primary: { label: "Good hunting!", act: "close" },
      }], { hunter: true });
    },

    /** HUD objective card. view: null, or { step, tip, n?, total?, label? } while a tour runs. */
    updateCard(view) {
      document.body.classList.toggle("tour-hotbar", view?.step.id === "hotbar");
      const sig = view ? `${view.step.id}|${view.tip}|${isTouch()}` : "";
      if (last.sig === sig) return;
      const advanced = view && last.stepId && last.stepId !== view.step.id;
      last.sig = sig;
      last.stepId = view?.step.id ?? null;
      el.card.hidden = !view;
      if (!view) return;
      const n = view.n ?? STEP_IDS.indexOf(view.step.id) + 1;
      el.ico.innerHTML = ICONS[view.step.icon];
      el.step.textContent = `${view.label ?? "Tour"} · ${n} / ${view.total ?? STEP_IDS.length}`;
      el.title.textContent = view.step.title;
      el.tip.textContent = view.tip;
      if (advanced) {
        el.card.classList.remove("advance");
        void el.card.offsetWidth; // restart the animation
        el.card.classList.add("advance");
      }
    },
  };
}
