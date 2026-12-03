// Wren's tour: the objective card in the HUD and her talk dialog (greeting, hints, skip, goodbye).
// Pure view: callers pass what happened in (step data) and callbacks out; the game decides what each choice does.
import { GUIDE, JOURNEY, SPECIES_COUNT, STEP_IDS } from "../game/tutorial.js";
import { LAKE_ORDER } from "../game/content.js";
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

export function createGuide({ onOpened, onClosed, onSkipRequest }) {
  const el = {
    card: $("tour-card"), ico: $("tour-ico"), step: $("tour-step"), title: $("tour-title"), tip: $("tour-tip"), skip: $("tour-skip"),
    dialog: $("guide-dialog"), heading: $("guide-title"), body: $("guide-body"), actions: $("guide-actions"),
  };
  $("guide-portrait").innerHTML = GUIDE_PORTRAIT;
  el.skip.innerHTML = `${ICONS.compass}<span>Skip tour</span>`;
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
    if (act === "ask-skip") { flow.pages = [skipPage()]; flow.index = 0; render(); return; }
    // Swap pages in place: closing and reopening would let the old dialog's close event reset the new one.
    if (act === "replay") { flow = { pages: introPages(true), index: 0, onFinish: flow.onReplay }; render(); return; }
    const { onFinish, onSkip } = flow;
    if (act === "back") { const resume = flow.resume; flow.pages = resume.pages; flow.index = resume.index; render(); return; }
    el.dialog.close();
    if (act === "finish") onFinish?.();
    if (act === "skip") onSkip?.();
  }

  function open(pages, { onFinish, onSkip, onReplay } = {}) {
    if (el.dialog.open) return;
    flow = { pages, index: 0, onFinish, onSkip, onReplay };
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
        <div class="guide-rows">${row("pin", `Nell's first order waits at the notice board: ${LAKE_ORDER.count} lake fish for ${coins(LAKE_ORDER.coins)}.`)}</div>`,
      secondary: { label: "Keep touring", act: flow?.resume ? "back" : "close" },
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
          <p>Hold Space to cast, sell your catch to Mira and buy fishing permits for new waters at the Permit Office. Later a boat and an old trawler take you out to sea.</p>`,
        secondary: out, primary: { label: "Next", act: "next" },
      },
      {
        title: "Grow as you go",
        html: `<div class="guide-rows">
          ${row("coin", "Coins buy rods, reels and lines at Hook & Reel, and bait there or at kiosks.")}
          ${row("sprout", `Fish give XP. Every level is a skill point (${touch ? "Skills button" : key("K")}).`)}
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
            ${row("pin", `Nell's welcome order: ${LAKE_ORDER.count} lake fish for ${coins(LAKE_ORDER.coins)}.`)}
            ${row("bag", touch ? "Your bag and skills are in the buttons at the top right." : `${key("I")} opens your bag, ${key("K")} your skills.`)}
            ${row("house", "Sleep in your bed to skip to any time of day.")}
            ${row("book", touch ? "The menu button saves your game." : `${key("Esc")} pauses and saves your game.`)}
          </div>
          <p>Need me again? I'll be on the lake path with tips.</p>`,
        primary: { label: "Happy fishing!", act: "finish" },
      }], handlers);
    },

    /** HUD objective card. view: null, or { step, tip } while the tour runs. */
    updateCard(view) {
      const sig = view ? `${view.step.id}|${view.tip}|${isTouch()}` : "";
      if (last.sig === sig) return;
      const advanced = view && last.stepId && last.stepId !== view.step.id;
      last.sig = sig;
      last.stepId = view?.step.id ?? null;
      el.card.hidden = !view;
      if (!view) return;
      const n = STEP_IDS.indexOf(view.step.id) + 1;
      el.ico.innerHTML = ICONS[view.step.icon];
      el.step.textContent = `Tour · ${n} / ${STEP_IDS.length}`;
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
