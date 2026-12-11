// The Projects tab of Nell's notice board (the `O` panel): one card per village restoration project with its stage pips, a coin
// bar with pay buttons, and requirement slots that open a picker of matching catches from the cellar, the truck cooler (only with the
// truck parked near) and the bag, each tagged with where it sits, plus a fill-from-storage button. Reads state; calls handlers
// (payProject, handInProject, fillProject, projectSources) wired in main.js. Rules live in js/game/projects.js.
import { PROJECTS, LOCATION_LABELS, GROUND_NAMES, FISH_BY_ID, GAME_BY_ID } from "../game/content.js";
import { progressOf, candidates, coolerMatches } from "../game/projects.js";
import { reqText as reqLabel, pinKey, isPinned, MAX_PINS } from "../game/projectPins.js";
import { fishSvg } from "./fishArt.js";
import { gameSvg } from "./gameArt.js";
import { ICONS } from "./icons.js";
import { projectRewards } from "../game/wardrobe.js";

const coin = n => `<span class="value"><span class="coin-icon" aria-hidden="true"></span>${n.toLocaleString("en-US")}</span>`;
const PAY_STEPS = [100, 1000];

const SOURCE = { cellar: { icon: "cellar", label: "Cellar" }, cooler: { icon: "crate", label: "Truck cooler" }, bag: { icon: "bag", label: "Bag" } };
const itemName = item => (item.kind === "game" ? GAME_BY_ID[item.speciesId] : FISH_BY_ID[item.speciesId])?.name ?? "Catch";
const itemArt = item => (item.kind === "game" ? gameSvg(GAME_BY_ID[item.speciesId], { size: 56 }) : fishSvg(FISH_BY_ID[item.speciesId], { size: 56 }));

export function createProjectsTab({ root, getState, handlers }) {
  let picker = null; // { id, reqId, uid } while a requirement slot is open

  function pips(p) {
    const n = p.project.stages.length + 2; // stage 0 .. done
    return `<div class="proj-pips" role="img" aria-label="Stage ${p.stage + 1} of ${n}: ${p.project.stageNames[p.stage]}">${
      Array.from({ length: n }, (_, i) => `<i class="${i <= p.stage ? "on" : ""}${i === n - 1 ? " last" : ""}"></i>`).join("")}</div>`;
  }

  /** The pin toggle of one goal (a requirement id or "coins"). */
  function pinBtn(state, projectId, goalId, text) {
    const key = pinKey(projectId, goalId), on = isPinned(state, key);
    return `<button type="button" class="ui-icon-btn proj-pin ${on ? "on" : ""}" data-pin="${key}" aria-pressed="${on}" aria-label="${on ? "Unpin" : "Pin"} goal: ${text}" title="${on ? "Unpin from the HUD and map" : `Pin to the HUD and mark it on the map (up to ${MAX_PINS})`}">${ICONS.flag}</button>`;
  }

  function slotsHtml(state, p) {
    return p.reqs.map(req => {
      const { icon, text } = reqLabel(req);
      const slots = Array.from({ length: req.count }, (_, i) => {
        const filled = i < req.have;
        const isOpen = picker && picker.id === p.project.id && picker.reqId === req.id && i === req.have;
        return `<button type="button" class="ui-slot proj-slot ${filled ? "filled" : ""}" data-slot="${p.project.id}:${req.id}" aria-label="${text}${filled ? ", handed in" : ""}" aria-pressed="${!!isOpen}" ${filled ? "disabled" : ""}>${filled ? ICONS.check : ICONS[icon]}</button>`;
      }).join("");
      return `<div class="proj-req"><span class="proj-req-text">${ICONS[icon]} ${text}</span><span class="proj-slots">${slots}</span><span class="meta">${req.have} / ${req.count}</span>${req.have < req.count && p.status === "open" ? pinBtn(state, p.project.id, req.id, text) : ""}</div>`;
    }).join("");
  }

  function pickerHtml(state, p) {
    if (!picker || picker.id !== p.project.id) return "";
    const req = p.reqs.find(r => r.id === picker.reqId);
    if (!req || req.have >= req.count) return "";
    const sources = handlers.projectSources?.() ?? { cooler: false };
    const list = candidates(state, req, sources);
    const hidden = sources.cooler ? 0 : coolerMatches(state, req); // fitting catches in a truck that is too far away
    const far = hidden ? `<span class="meta proj-far">${ICONS.truck} ${hidden} more in the truck cooler: park the truck near the notice board.</span>` : "";
    if (!list.length) return `<div class="proj-picker empty">${ICONS.bag} Nothing in your bag${state.cellar.tier ? ", the cellar" : ""}${sources.cooler ? " or the truck cooler" : ""} fits yet. ${reqLabel(req).text} is needed.${far}</div>`;
    const chosen = list.find(c => c.item.uid === picker.uid);
    const need = req.count - req.have, fill = Math.min(need, list.length);
    return `<div class="proj-picker" role="group" aria-label="Choose a catch to hand in">
      <div class="proj-picker-grid">${list.map(({ item, source }) => `<button type="button" class="ui-slot proj-item" data-item="${item.uid}" aria-pressed="${item.uid === picker.uid}" title="${itemName(item)} · from the ${SOURCE[source].label.toLowerCase()}" aria-label="${itemName(item)}, worth ${item.value} coins, from the ${SOURCE[source].label.toLowerCase()}">
        ${itemArt(item)}<span class="proj-item-src" aria-hidden="true">${ICONS[SOURCE[source].icon]}</span><span class="proj-item-value">${coin(item.value)}</span></button>`).join("")}</div>
      <div class="proj-picker-actions">
        <button type="button" class="primary small proj-give" data-give ${chosen ? "" : "disabled"}>${ICONS.hammer} ${chosen ? `Hand over ${itemName(chosen.item)}` : "Pick a catch"}</button>
        <button type="button" class="secondary small proj-fill" data-fill title="Takes from the cellar first, then the truck cooler, then the bag">${ICONS.cellar} Fill ${fill > 1 ? `${fill} slots` : "slot"} from storage</button>
      </div>
      <span class="meta">${chosen ? `From the ${SOURCE[chosen.source].label.toLowerCase()}. ` : ""}The catch is used up. Cellar first, then cooler, then bag; cheapest first.</span>${far}</div>`;
  }

  function payHtml(state, p) {
    if (p.remaining < 1) return ""; // fully paid: nothing left to pay
    const can = state.coins >= 1 && p.remaining >= 1;
    const rest = Math.min(p.remaining, state.coins);
    const btn = (label, amount) => `<button type="button" class="secondary small proj-pay" data-pay="${p.project.id}:${amount}" ${can ? "" : "disabled"} aria-label="Pay ${amount} coins">${label}</button>`;
    return `<div class="proj-paybar"><span class="proj-pay-ico" aria-hidden="true">${ICONS.coin}</span>
      ${PAY_STEPS.map(a => btn(coin(Math.min(a, Math.max(1, p.remaining))), a)).join("")}
      ${btn(`${ICONS.gift} ${can ? coin(rest) : "All"}`, rest || 1)}</div>`;
  }

  /** The payoff of a project in a few lines (what it opens, which fish and outfits come with it). */
  function rewardsHtml(project, status) {
    const lines = projectRewards(project.id);
    return lines.length ? `<div class="proj-rewards"><b>${ICONS.gift} ${status === "done" ? "What it gave" : "Rewards"}</b><ul>${lines.map(l => `<li>${l}</li>`).join("")}</ul></div>` : "";
  }

  function cardHtml(state, p) {
    const { project, status } = p;
    const chip = status === "done" ? `<span class="ui-chip proj-chip done">${ICONS.check} Finished</span>`
      : status === "later" ? `<span class="ui-chip proj-chip later">${ICONS.calendar} Later</span>` : "";
    let body = "";
    if (status === "locked") {
      body = `<div class="proj-locked">${ICONS.lock} ${p.missing.map(m => `<span class="ui-chip">${ICONS[m.icon]} ${m.label}</span>`).join("")}</div>`;
    } else if (status === "later") {
      body = `<div class="proj-locked">${ICONS.lock} <span class="meta">Coming in a later update</span></div>`;
    } else {
      const bar = `<div class="proj-coins"><div class="ui-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${project.coins}" aria-valuenow="${p.paid}" aria-label="Coins paid"><span style="width:${Math.min(100, (p.paid / project.coins) * 100)}%"></span></div>
        <span class="meta">${coin(p.paid)} / ${coin(project.coins)}</span>${status === "open" && p.remaining >= 1 ? pinBtn(state, project.id, "coins", `Coins for ${project.name}`) : ""}</div>`;
      body = `${pips(p)}${bar}${slotsHtml(state, p)}${status === "done" ? "" : payHtml(state, p)}${pickerHtml(state, p)}`;
    }
    return `<article class="proj-card ${status}" data-project="${project.id}">
      <div class="proj-icon" aria-hidden="true">${ICONS[project.icon]}</div>
      <div class="proj-main"><header><strong>${project.name}</strong>${chip}</header>
        <span class="meta">${status === "done" ? project.stageNames.at(-1) : project.blurb}</span>${rewardsHtml(project, status)}${body}</div></article>`;
  }

  function render() {
    const state = getState();
    const rank = { open: 0, done: 2, locked: 1, later: 3 };
    const list = PROJECTS.map(pr => progressOf(state, pr.id)).sort((a, b) => rank[a.status] - rank[b.status] || PROJECTS.indexOf(a.project) - PROJECTS.indexOf(b.project));
    root.innerHTML = `<div class="proj-list">${list.map(p => cardHtml(state, p)).join("")}</div>`;
  }

  root.addEventListener("click", e => {
    const state = getState(), card = e.target.closest("[data-project]");
    const pin = e.target.closest("[data-pin]");
    if (pin) {
      const key = pin.dataset.pin;
      handlers.togglePin(key);
      render();
      root.querySelector(`[data-pin="${key}"]`)?.focus({ preventScroll: true });
      return;
    }
    const pay = e.target.closest("[data-pay]");
    if (pay && !pay.disabled) {
      const [id, amount] = pay.dataset.pay.split(":");
      handlers.payProject(id, Number(amount));
      return;
    }
    const slot = e.target.closest("[data-slot]");
    if (slot && !slot.disabled) {
      const [id, reqId] = slot.dataset.slot.split(":");
      picker = picker && picker.id === id && picker.reqId === reqId ? null : { id, reqId, uid: null };
      render();
      root.querySelector(`[data-slot="${id}:${reqId}"]:not(:disabled)`)?.focus({ preventScroll: true });
      return;
    }
    const item = e.target.closest("[data-item]");
    if (item && picker && card) {
      picker.uid = Number(item.dataset.item);
      render();
      root.querySelector(`[data-item="${picker.uid}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (e.target.closest("[data-fill]") && picker) {
      const { id, reqId } = picker;
      picker = null;
      handlers.fillProject(id, reqId);
      render();
      return;
    }
    if (e.target.closest("[data-give]") && picker?.uid != null) {
      const { id, reqId, uid } = picker;
      picker = null;
      handlers.handInProject(id, reqId, uid);
      render();
    }
  });

  return { render, closePicker() { picker = null; } };
}
