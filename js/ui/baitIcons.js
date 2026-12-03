// Full-color, 24 × 24 inventory icons. The surrounding control supplies the bait name.
const svg = body => `<svg viewBox="0 0 24 24" class="ico bait-ico" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const BAIT_ICONS = {
  worm: svg(`
    <path d="M3.3 7.7h17.4v10.2c0 2.1-3.9 3.6-8.7 3.6s-8.7-1.5-8.7-3.6Z" fill="#6f9c9b" stroke="#355958" stroke-width="1.2"/>
    <path d="M4.6 12c4.1 2.5 10.7 2.5 14.8 0v5.3c-3.5 2.4-11.3 2.4-14.8 0Z" fill="#eadebf"/>
    <ellipse cx="12" cy="7.7" rx="8.7" ry="3.9" fill="#c6d9cd" stroke="#355958" stroke-width="1.2"/>
    <path d="M7.5 8.3c1.3-3.5 4.2-3.4 4.2-1.5s4.1 1.8 4.6-.4" fill="none" stroke="#a9574c" stroke-width="2.1"/>
    <path d="M12.5 7.9l.3-1" stroke="#edb39c" stroke-width=".8"/>
  `),
  cricket: svg(`
    <path d="m3.3 7.2 4.2-3.6h13.2v15.2l-4.1 2H3.3Z" fill="#c4a376" stroke="#664930" stroke-width="1.2"/>
    <path d="M3.3 7.2h13.3l4.1-3.6m-4.1 3.6v13.6" fill="none" stroke="#664930" stroke-width="1.2"/>
    <path d="m17.1 7.4 3-2.7v13.7l-3 1.5Z" fill="#9d764e"/>
    <rect x="4.7" y="9" width="10.5" height="9.8" rx="1.2" fill="#e0e6bd"/>
    <path d="m8.6 15.1-2.1 1.7m4-1.7 2 1.6m-2.6-4.4 2.2-2.2m-2.1 2 0-2" fill="none" stroke="#4f6038" stroke-width=".9"/>
    <ellipse cx="9.5" cy="14" rx="1.5" ry="2.1" transform="rotate(39 9.5 14)" fill="#6c814c"/>
    <circle cx="11" cy="12.7" r=".9" fill="#4f6038"/>
    <path d="M8 5.3h1m2 0h1m2 0h1" stroke="#664930" stroke-width=".8"/>
  `),
  minnow: svg(`
    <path d="M5 8c0-7.5 14-7.5 14 0" fill="none" stroke="#66584d" stroke-width="1.4"/>
    <path d="M3.6 8.7h16.8l-1.9 10.4c-.5 2.7-12.5 2.7-13 0Z" fill="#719cae" stroke="#395965" stroke-width="1.2"/>
    <path d="M6.7 11.6l1.1 7.1" fill="none" stroke="#a9c8ce" stroke-width="1.2"/>
    <ellipse cx="12" cy="8.7" rx="8.4" ry="2.7" fill="#afd2d5" stroke="#395965" stroke-width="1.2"/>
    <path d="M8 15.9c1.7-2.3 4.9-2.4 6.4-.8l2.2-1.2v3.8l-2.2-1.2C12.8 18 9.6 18 8 15.9Z" fill="#eef1d9"/>
    <circle cx="10.1" cy="15.6" r=".55" fill="#395965"/>
  `),
  glowbait: svg(`
    <path d="M8 6.7h8v2l2.5 3.1v7.5c0 1.2-1 2.1-2.3 2.1H7.8c-1.3 0-2.3-.9-2.3-2.1v-7.5L8 8.7Z" fill="#88bdb0" stroke="#355a59" stroke-width="1.2"/>
    <path d="M7.2 12.6c2.8-1 5.9 1.6 9.6 0v6.5c0 .4-.4.7-.9.7H8.1c-.5 0-.9-.3-.9-.7Z" fill="#b9dd94"/>
    <path d="m12 11 .8 2.8L15 15l-2.2 1.1-.8 2.9-.9-2.9L9 15l2.1-1.2Z" fill="#fcf5b1"/>
    <rect x="7.2" y="3.3" width="9.6" height="3.5" rx=".8" fill="#bd925c" stroke="#664930" stroke-width="1.2"/>
    <path d="m3.3 7.7.7 1.7 1.6.7-1.6.6-.7 1.8-.6-1.8-1.5-.6 1.5-.7Zm17-3.5.6 1.4 1.5.6-1.5.5-.6 1.5-.5-1.5-1.4-.5 1.4-.6Z" fill="#709251"/>
  `),
  shrimp: svg(`
    <path d="M8.2 6.6C8.3 3.5 5.8 3.2 2.6 3.3m6.7 3.1c.2-2.2-1.4-3.9-3.4-4.1" fill="none" stroke="#915047" stroke-width="1"/>
    <path d="M4 10.4c.1-3.3 3.8-5.3 8-4.6 4.9.9 7.1 4.2 6 8.3-.7 2.7-2.5 4.3-5.9 4.4l-.8-3.2c2.8-.9 2.5-3.4.4-3.7-1.7-.2-3.6 1-5.6 1.2Z" fill="#e3987d" stroke="#915047" stroke-width="1.2"/>
    <path d="M12.1 18.5c-1.6 2.2-4.7 2.7-6.3 1.2l2.7-1.4-2.4-1.6c1.5-1.3 3.5-1.6 5.2-1.4Z" fill="#df785f" stroke="#915047" stroke-width="1.2"/>
    <path d="m12.2 6.2-1 4.8m5-2.8-2.4 3.9m3.9.1-3.4 1.7m2.6 2.1-3.5-.4" fill="none" stroke="#b96352" stroke-width=".9"/>
    <circle cx="7.4" cy="8.8" r="1" fill="#492e2b"/>
    <path d="M4.8 10.2 2.6 11l2.4.6" fill="#e3987d" stroke="#915047" stroke-width=".9"/>
  `),
  squidstrip: svg(`
    <path d="M8.2 3.2c4.1-.7 7.4 2.4 7 6.4-.2 2.3-1.7 4.3-1.2 6 .4 1.3 2.4 2 4.6 1.3-.5 3.9-4.4 5.3-7.3 3.5-3.8-2.3-2.9-5.6-2-8.5 1.1-3.7-.3-4.9-3.6-5Z" fill="#b8869e" stroke="#744e68" stroke-width="1.2"/>
    <path d="M8.5 4.5c3-.4 5.2 2.3 4.9 4.9-.3 2.9-2.3 4.4-1.4 7.2.5 1.4 2.4 2.4 4.6 2-1.4 1.7-3.3 1.5-4.6.7-2.6-1.6-2.3-4.2-1.2-7.4 1.1-3.3-.1-5.6-3.4-5.9Z" fill="#fae5d8"/>
    <path d="m12.2 7.3.8-.4m-.5 3.1 1 .1m-2.2 2.6 1.2.4m-1.7 2.1 1.2.1m-.5 2.2 1-.7" stroke="#bf8d9f" stroke-width=".8"/>
  `),
};

export function baitIcon(id) {
  return Object.hasOwn(BAIT_ICONS, id) ? BAIT_ICONS[id] : BAIT_ICONS.worm;
}

// Pass Infinity for worms. Keeping the badge separate lets callers place it beside or over the icon.
export function baitStackBadge(count) {
  const unlimited = count === Infinity;
  const amount = Number.isFinite(count) ? Math.min(999, Math.max(0, Math.trunc(count))) : 0;
  const label = unlimited ? "Unlimited bait" : `${amount} bait remaining`;
  return `<span class="badge bait-stack-badge" role="img" aria-label="${label}">${unlimited ? "∞" : amount}</span>`;
}