// Small illustrated UI icons (inline SVG, 24x24). Decorative unless given a label.
export const uiSvg = (body, cls = "") => `<svg viewBox="0 0 24 24" class="ico ${cls}" aria-hidden="true" focusable="false" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const svg = uiSvg;
const ink = `fill="none" stroke="currentColor"`;

export const ICONS = {
  flag: svg(`<path d="M6 21V3.500" fill="none" stroke="#754733"/><path d="M6 4.500c3.500-2 5.500 2 12 0v8c-6.500 2-8.500-2-12 0Z" fill="#dc7d62" stroke="#8c4a36"/>`),
  flashlight: svg(`<path d="M8 3.5h8l1 4-2 2v7l-2 4h-2l-2-4v-7l-2-2Z" fill="#f2d89e" stroke="#755232"/><path d="M8 7.5h8M10 10h4" stroke="#755232"/><path d="m10 17 2 2 2-2" fill="none" stroke="#d49a44"/>`),
  pencil: svg(`<path d="M4 20l1-4.5L16 4.5a2 2 0 0 1 3 0l.5.5a2 2 0 0 1 0 3L8.500 19ZM14 6.500l3.500 3.500" fill="none" stroke="currentColor"/>`),
  download: svg(`<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" ${ink}/>`),
  upload: svg(`<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14" ${ink}/>`),
  trash: svg(`<path d="M6 8h12l-1 12H7Z" fill="none" stroke="currentColor"/><path d="M4 7.5h16M9.5 7V4.5h5V7M10 11v6M14 11v6" fill="none" stroke="currentColor"/>`),
  close: svg(`<path d="m6 6 12 12M18 6 6 18" ${ink}/>`),
  menu: svg(`<rect x="4" y="4.5" width="16" height="15" rx="3" fill="#e9d2a8" stroke="#775235"/><path d="M8 9h8m-8 3h8m-8 3h8" stroke="#775235"/>`),
  longbow: svg(`<path d="M6 2.8c7 3 11 10 8 18.4L6 2.8Z" fill="#cea46d" stroke="#775235"/><path d="m4 16 15-7" stroke="#775235"/><path d="m17 8 3.6.1-2.2 2.8Z" fill="#aec4bd" stroke="#775235"/>`),
  scale: svg(`<path d="m8 16 8-8m-5 0h5v5M5 11V5h6m2 14h6v-6" ${ink}/>`),
  bottle: svg(`<path d="M4 10c0-2 2-3 5-3h7l1.5 2h3v6h-3L16 17H9c-3 0-5-1-5-3Z" fill="#b9d5d0" stroke="#516c60"/><path d="m7 13 3 2h5l1-2m-5-5v5m0-4 3 3h-3" stroke="#516c60" fill="#f3d9a8"/>`),
  fossil: svg(`<path d="m4 8 7-5 8 3 2 9-5 6-10-2-3-5Z" fill="#cfb790" stroke="#79664d"/><path d="m7 13 9-1 2-2v4l-2-2m-5-3-1 4 2 3m2-6-1 3 2 2" fill="none" stroke="#79664d"/><circle cx="7" cy="12.8" r="1.2" fill="#79664d"/>`),
  lantern: svg(`<path d="M9 8V5a3 3 0 0 1 6 0v3" fill="none" stroke="#654834"/><path d="M6 9h12l1 11H5Z" fill="#eed58d" stroke="#654834"/><path d="M4.5 8h15m-15 12.5h15m-7.5-9v5.5" stroke="#654834"/><circle cx="12" cy="16" r="2" fill="#d78a51"/>`),
  // Gear slots (full colour)
  rod: svg(`<path d="m4 20 3-5L18.5 3.5l1 1L8 16 5 21Z" fill="#c59b6a" stroke="#67472f"/><path d="M19 4.5c2 4 2 7 0 11" fill="none" stroke="#67472f"/><circle cx="18.2" cy="17" r="1.6" fill="#c3604d" stroke="#67472f"/><circle cx="9.5" cy="16.5" r="2" fill="#b0bfc0" stroke="#67472f"/>`),
  reel: svg(`<circle cx="11" cy="13" r="7" fill="#9aa0a6" stroke="#5f656b"/><circle cx="11" cy="13" r="3.6" fill="#c9ced3" stroke="#5f656b"/><circle cx="11" cy="13" r="1.2" fill="#5f656b"/><path d="M11 13 19 6" stroke="#5f656b"/><circle cx="19.5" cy="5.5" r="2" fill="#c8a070" stroke="#8a6242"/>`),
  line: svg(`<ellipse cx="12" cy="12" rx="8" ry="8" fill="#4f86c6"/><ellipse cx="12" cy="12" rx="3" ry="3" fill="#f7efdf"/><path d="M5 9c3 1 11 1 14 0M4.5 13c3 1 12 1 15 0M6 17c3 1 9 1 12 0" stroke="#bfe0ff" fill="none"/><path d="M19 7c2 3 2 9 0 14" stroke="#3b3129" fill="none"/>`),
  boat: svg(`<path d="M3 14h18l-3 5H6Z" fill="#e9e1cf" stroke="#3f6e8c"/><path d="M12 3v11" stroke="#7a5638"/><path d="M12 4l6 8h-6Z" fill="#f5ecd8" stroke="#b8a888"/><path d="M2 21c2-1 4-1 6 0s4 1 6 0 4-1 6 0" stroke="#4f86c6" fill="none"/>`),
  bike: svg(`<circle cx="5.5" cy="16.5" r="4" fill="#f7efdf" stroke="#3d3630"/><circle cx="18.5" cy="16.5" r="4" fill="#f7efdf" stroke="#3d3630"/><path d="m5.5 16.5 3.2-6.3h7l-4.1 6.3H5.5m6.1 0L8.7 10.2 7.5 7m11 9.5-3-9.5 1-2H19" fill="none" stroke="#337e73"/><path d="M5.5 7h4" stroke="#8a6242"/>`),
  truck: svg(`<path d="M2 11h8V6.5h6.2l3 4.5H22v6H2Z" fill="#b45945" stroke="#753f34"/><path d="M11.5 8h4l2 3.5h-6Z" fill="#adc8cb" stroke="#753f34"/><path d="M2.5 11h7M19.5 13h2" stroke="#e9b880"/><circle cx="6" cy="17" r="2.7" fill="#3d3630"/><circle cx="18" cy="17" r="2.7" fill="#3d3630"/><circle cx="6" cy="17" r="1" fill="#e9dcc3"/><circle cx="18" cy="17" r="1" fill="#e9dcc3"/>`),
  // Hunting (full colour)
  bow: svg(`<path d="M6 3c7 3 10 10 7 18" fill="none" stroke="#7a5638"/><path d="M6 3 13 21" stroke="#efe6d4"/><path d="M4 16 20 6" stroke="#8a6242"/><path d="M20 6l-3.4.4 1.4 2Z" fill="#9aa0a6" stroke="#5f656b"/><path d="M4 16l1.6-2.6M4 16l2.8-.7" stroke="#d4463a"/>`),
  rifle: svg(`<path d="M3 15.5 14 9.2l1.4 2.4L4.6 18.4Z" fill="#8a5a36" stroke="#5a3a22"/><path d="M12.6 10 21 5.2" stroke="#5f656b"/><path d="M9.2 13.2l1.6 2.8" stroke="#5f656b"/><rect x="13.2" y="6.6" width="4.4" height="1.8" rx=".9" transform="rotate(-30 15.4 7.5)" fill="#3d3630"/>`),
  paw: svg(`<ellipse cx="12" cy="15.5" rx="4.6" ry="3.8" fill="#9b5a2e"/><ellipse cx="6" cy="10.5" rx="1.9" ry="2.4" fill="#b9854a"/><ellipse cx="9.6" cy="6.6" rx="1.9" ry="2.5" fill="#b9854a"/><ellipse cx="14.4" cy="6.6" rx="1.9" ry="2.5" fill="#b9854a"/><ellipse cx="18" cy="10.5" rx="1.9" ry="2.4" fill="#b9854a"/>`),
  feather: svg(`<path d="M18.5 3.5C11 4 6 9.5 6 17l-1.5 3.5" fill="none" stroke="#6b4a2e"/><path d="M18.5 3.5C19 11 14 17 6.5 17.5 6 10 11 4.5 18.5 3.5Z" fill="#c98b4a" stroke="#8a5a2e"/><path d="M9 14l4-1M10.5 11l4.5-1.2M12.5 8l3.5-1.2" stroke="#efe4cc"/>`),
  target: svg(`<circle cx="12" cy="12" r="8.5" ${ink}/><circle cx="12" cy="12" r="4.5" ${ink}/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>`),
  barrier: svg(`<path d="M5 9v12M19 9v12" stroke="#a8784e"/><rect x="2.5" y="8" width="19" height="5" rx="1" fill="#f4efe4" stroke="#8a6242"/><path d="M6 8l-3 5M11 8l-3 5M16 8l-3 5M21 8l-3 5" stroke="#d4463a"/><path d="M12 2.5 15 7H9Z" fill="#ec7a2c"/><circle cx="12" cy="3" r="1.3" fill="#ffb347"/>`),
  fish: svg(`<path d="M3 12c3-5 10-6 14-1l4-3v8l-4-3c-4 5-11 4-14-1Z" fill="#6fa3c9" stroke="#3d6688"/><circle cx="7" cy="11" r="1" fill="#1d1a18"/>`),
  bag: svg(`<path d="M6 8.5h12l1.5 11h-15Z" fill="#d4aa71" stroke="#694930"/><path d="M9 8.5v-2a3 3 0 0 1 6 0v2m-5.5 5.5h5v3h-5z" fill="#f3d9a8" stroke="#694930"/>`),
  board: svg(`<rect x="3" y="4" width="18" height="14" rx="1.5" fill="#b98a58" stroke="#6b4a2e"/><rect x="5.5" y="6.5" width="5" height="4" rx="1" fill="#fbf4e4"/><rect x="13.5" y="6.5" width="5" height="4" rx="1" fill="#fbf4e4"/><rect x="5.5" y="12" width="5" height="4" rx="1" fill="#fbf4e4"/><rect x="13.5" y="12" width="5" height="4" rx="1" fill="#d9ccb4"/><path d="M8 18v3M16 18v3" stroke="#6b4a2e"/>`),
  gear: svg(`<path d="M10.3 2.5h3.4l.5 2.6a7.5 7.5 0 0 1 1.9 1.1l2.5-.9 1.7 2.9-2 1.7a7.6 7.6 0 0 1 0 2.2l2 1.7-1.7 2.9-2.5-.9a7.5 7.5 0 0 1-1.9 1.1l-.5 2.6h-3.4l-.5-2.6a7.5 7.5 0 0 1-1.9-1.1l-2.5.9-1.7-2.9 2-1.7a7.6 7.6 0 0 1 0-2.2l-2-1.7 1.7-2.9 2.5.9a7.5 7.5 0 0 1 1.9-1.1Z" ${ink}/><circle cx="12" cy="12" r="3" ${ink}/>`),
  music: svg(`<path d="M9 18V6l11-2v12" ${ink}/><circle cx="6.5" cy="18" r="2.5" ${ink}/><circle cx="17.5" cy="16" r="2.5" ${ink}/>`),
  speaker: svg(`<path d="M4 9h4l5-4v14l-5-4H4Z" ${ink}/><path d="M16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11" ${ink}/>`),
  bird: svg(`<path d="M2.500 12c3-4 7-4.500 9.500 0 2.500-4.500 6.500-4 9.500 0" ${ink}/><path d="M7 17.500c2-1.500 3.500-1.500 5 0 1.500-1.500 3-1.500 5 0" ${ink} opacity=".55"/>`),
  leaf: svg(`<path d="M5 19C5 10 10 5 20 4c0 10-6 15-15 15Z" ${ink}/><path d="M5 19 13 11" ${ink}/>`),
  door: svg(`<path d="M6 21V4.500h9V21" ${ink}/><path d="M3.500 21h17" ${ink}/><circle cx="12.500" cy="13" r=".8" fill="currentColor"/><path d="M17 9.500l3 2.500-3 2.500M20 12h-5" ${ink}/>`),
  fullscreen: svg(`<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" ${ink}/>`),
  mute: svg(`<path d="M4 9h4l5-4v14l-5-4H4Z" ${ink}/><path d="M16 9l5 6M21 9l-5 6" ${ink}/>`),

  // Weather (full colour)
  wx_clear: svg(`<circle cx="12" cy="12" r="4.6" fill="#ffcf5a" stroke="#d99a24"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" stroke="#e6a62c"/>`),
  wx_rain: svg(`<path d="M7 15.5a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 8a3.8 3.8 0 0 1 .5 7.5Z" fill="#e9eef3" stroke="#7d8c9a"/><path d="M8 18l-1 2.5M12 18l-1 2.5M16 18l-1 2.5" stroke="#4f86c6"/>`),
  wx_fog: svg(`<path d="M7 11a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 3.5a3.8 3.8 0 0 1 .5 7.5Z" fill="#eeeeea" stroke="#9a968e" transform="translate(0 2)"/><path d="M3.5 16h13M6.5 19h14M3 22h11" stroke="#9a968e"/>`),
  wx_storm: svg(`<path d="M7 14a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 6.5a3.8 3.8 0 0 1 .5 7.5Z" fill="#8f8aa8" stroke="#4a3d86"/><path d="M12.5 12.5 9.5 17.5h3l-1.5 4.5 4.5-6h-3l1.5-3.5Z" fill="#ffd34a" stroke="#c9962a"/>`),

  // Stat glyphs (inherit text colour)
  width: svg(`<path d="M3 12h18M6 9l-3 3 3 3M18 9l3 3-3 3" ${ink}/><path d="M8 5v14M16 5v14" ${ink} stroke-dasharray="2 2.5"/>`),
  speed: svg(`<path d="M13 3 5 13h6l-1 8 8-10h-6Z" ${ink}/>`),
  recovery: svg(`<path d="M20 12a8 8 0 1 1-2.4-5.7" ${ink}/><path d="M20 4v5h-5" ${ink}/>`),
  tension: svg(`<path d="M4 20c4-2 4-6 8-8s4-6 8-8" ${ink}/><path d="M9 14l2 2M13 8l2 2" ${ink}/>`),
  timer: svg(`<circle cx="12" cy="13" r="7.5" ${ink}/><path d="M12 13V9M10 2h4M12 2v3" ${ink}/>`),
  smooth: svg(`<path d="M3 15c3-6 6-6 9 0s6 6 9 0" ${ink}/>`),
  burst: svg(`<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" ${ink}/>`),
  gem: svg(`<path d="M6 4h12l3 5-9 11L3 9Z" ${ink}/><path d="M3 9h18M9 4l3 16 3-16" ${ink}/>`),
  wait: svg(`<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" ${ink}/>`),
  net: svg(`<path d="M4 4l6 6" stroke="#8a6242"/><ellipse cx="14.5" cy="14.5" rx="6.5" ry="6.5" fill="#e8f3e0" stroke="#4f7a44"/><path d="M10 11l9 9M11 18l7-7M14.5 8v13M8 14.5h13" stroke="#6f9a5a"/>`),
  line2: svg(`<path d="M4 5c6 0 7 13 16 14" fill="none" stroke="#835d3c"/><circle cx="4" cy="5" r="2" fill="#c8a576" stroke="#835d3c"/><circle cx="20" cy="19" r="2" fill="#cc765c" stroke="#835d3c"/>`),
  zigzag: svg(`<path d="M3 16l4-8 4 8 4-8 4 8 2-4" ${ink}/>`),
  weight: svg(`<path d="M9 7a3 3 0 1 1 6 0" ${ink}/><path d="M6 9h12l2 11H4Z" ${ink}/>`),
  flame: svg(`<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 2 4 1-2 1-4 1-7Z" ${ink}/>`),
  sleep: svg(`<path d="M4 8h5l-5 6h5M13 5h4l-4 5h4M16 14h4l-4 5h4" ${ink}/>`),
  bobber: svg(`<path d="M12 2v5" stroke="#3b3129"/><circle cx="12" cy="12" r="5.5" fill="#f6f1e6" stroke="#8a7f70"/><path d="M6.5 12a5.5 5.5 0 0 0 11 0Z" fill="#d8443a"/><path d="M2 20c2.5-1.5 5-1.5 7.5 0s5 1.5 7.5 0 3.5-1 5-.5" stroke="#4f86c6" fill="none"/>`),
  alert: svg(`<circle cx="12" cy="12" r="9" fill="#c45b4d" stroke="#803e32"/><path d="M12 6.5v7" stroke="#fff5df"/><circle cx="12" cy="17" r="1.2" fill="#fff5df"/>`),
  star: svg(`<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9Z" fill="#f2cf5b" stroke="#c9962a"/>`),
  mouse: svg(`<rect x="6" y="3" width="12" height="18" rx="6" ${ink}/><path d="M12 3v6" ${ink}/><path d="M6.5 9h5.5V3.5A6 6 0 0 0 6.5 9Z" fill="currentColor" opacity="0.5"/>`),
  check: svg(`<path d="M5 12l4.5 4.5L19 7" ${ink}/>`),

  // Skill tree
  coin: svg(`<circle cx="12" cy="12" r="8.5" fill="#e6b83f" stroke="#b88a20"/><circle cx="12" cy="12" r="5.6" fill="none" stroke="#fff2b0" opacity="0.8"/><path d="M12 8.5v7M10 10.2c0-1 4-1.3 4 .3s-4 1-4 2.8 4 1.4 4 .3" fill="none" stroke="#8a6414"/>`),
  sprout: svg(`<path d="M12 21v-9" stroke="#6b4a2e"/><path d="M12 13C12 8 8.5 5.5 4 6c0 4.5 3.5 7 8 7Z" fill="#8cc46a" stroke="#4f7a44"/><path d="M12 11c0-4.5 3-7 7.5-7 0 4.5-3 7-7.5 7Z" fill="#a9d88a" stroke="#4f7a44"/><path d="M7 21h10" stroke="#a8784e"/>`),
  eye: svg(`<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" ${ink}/><circle cx="12" cy="12" r="3.2" ${ink}/><path d="M17 3.5l1.5-1.5M20 6.5l1.5-.5" ${ink}/>`),
  book: svg(`<path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5Z" ${ink}/><path d="M12 6v13.5M7 9.5c1-.4 2-.4 3 0M14 9.5c1-.4 2-.4 3 0" ${ink}/>`),
  moon: svg(`<path d="M19 15.5A8 8 0 0 1 8.5 5a8 8 0 1 0 10.5 10.5Z" ${ink}/><path d="M17 3v3M15.5 4.5h3" ${ink}/>`),
  letter: svg(`<path d="M3.500 6.500h17v11h-17Z" fill="#f8deb4" stroke="#8a5a3a"/><path d="M3.800 7l8.200 6.200L20.200 7" fill="none" stroke="#8a5a3a"/><circle cx="12" cy="13" r="1.700" fill="#a34739"/>`),
  whisper: svg(`<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-6 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" fill="#eed79d" stroke="#795333"/><path d="M7 9h10m-10 4h6" stroke="#795333"/>`),
  ruler: svg(`<rect x="2.5" y="8" width="19" height="8" rx="1.5" ${ink}/><path d="M6.5 8v3M10.5 8v4.5M14.5 8v3M18.5 8v4.5" ${ink}/>`),
  cellar: svg(`<path d="M3.500 18.500 6.500 7h11l3 11.500Z" fill="#a9794a" stroke="#5f3f26"/><path d="M8.200 10.800h7.600M7 14.600h10" stroke="#5f3f26"/><circle cx="12" cy="12.700" r="1.800" fill="none" stroke="#e1bd63" stroke-width="1.700"/><path d="M3.500 18.500h17" stroke="#5f3f26"/>`),
  crate: svg(`<rect x="3.5" y="7" width="17" height="13" rx="2" fill="#afcbc6" stroke="#4c6257"/><path d="M3.5 12h17M9 7V4.5h6V7" fill="none" stroke="#4c6257"/><rect x="10" y="10.5" width="4" height="3" rx=".7" fill="#f0dfb8" stroke="#4c6257"/>`),
  trophy: svg(`<path d="M8 4h8v5a4 4 0 0 1-8 0Z" ${ink}/><path d="M8 6H5c0 3 1.5 4.5 3.5 4.5M16 6h3c0 3-1.5 4.5-3.5 4.5M12 13v4M8.5 20h7M10 17h4" ${ink}/>`),
  ink: svg(`<path d="M12 3c2 4 5 6.5 5 10a5 5 0 0 1-10 0c0-3.5 3-6 5-10Z" ${ink}/><path d="M9.5 13.5a2.5 2.5 0 0 0 2.5 2.5" ${ink}/>`),
  jelly: svg(`<path d="M5 12a7 7 0 0 1 14 0c-1.2 1-2.3-.4-3.5.6S13.2 11 12 12s-2.3-.4-3.5.6S6.2 11 5 12Z" ${ink}/><path d="M8.5 14c-1 2 1 3 0 6M12 14c-1 2 1 3 0 6M15.5 14c-1 2 1 3 0 6" ${ink}/>`),
  tentacle: svg(`<path d="M5 21c0-7 3-12 8-14 4-1.5 7 1 6 4-.8 2.4-4 2.6-4.6.6-.4-1.2.6-2 1.6-1.6" ${ink}/><circle cx="9" cy="15.5" r="1" fill="currentColor"/><circle cx="11" cy="11.5" r="1" fill="currentColor"/>`),
  bolt: svg(`<path d="M13.5 2.5 5.5 13.5h6l-1 8 8-11h-6Z" ${ink}/>`),
  gift: svg(`<rect x="4" y="10" width="16" height="10" rx="1.5" fill="#f2cf5b" stroke="#a8711a"/><rect x="3" y="7" width="18" height="4" rx="1" fill="#e2a83a" stroke="#a8711a"/><path d="M12 7v13" stroke="#c9463d"/><path d="M12 7c-2-4-6-4-6-1.5S10 7 12 7c2 0 6-1 6-1.5S14 3 12 7Z" fill="none" stroke="#c9463d"/>`),
  harpoon: svg(`<path d="M4 20 17.5 6.5" stroke="#7a5638"/><path d="M16 4.5 21 3l-1.5 5-2 .5-2-2Z" fill="#9aa0a6" stroke="#5f656b"/><path d="M15.5 9.5l-1-2.5M14.5 8.5l-2.5-1" stroke="#5f656b"/><path d="M3 18c1.5 0 2 1.5 1 3" fill="none" stroke="#cdb58a"/>`),
  whale: svg(`<path d="M2.5 13c0-4 4-6 9-6 5.5 0 8 3 8 6.5 0 2-1.5 3.5-4 3.5H7c-2.5 0-4.5-1.5-4.5-4Z" fill="#5a6c86" stroke="#2e3848"/><path d="M19.5 11.5c1-1.5 2.2-2 2.5-3.5-1.5.4-2.2 1-2.8 2" fill="#5a6c86" stroke="#2e3848"/><path d="M5 14.5c2 1.3 6 1.6 10 1" fill="none" stroke="#dfe4ea"/><circle cx="6.5" cy="11.5" r="1" fill="#15130f"/><path d="M9 6c0-1.5-.8-2.5-1.8-3M9 6c0-1.5.8-2.5 1.8-3" fill="none" stroke="#9fd0ee"/>`),
  trawler: svg(`<path d="M2 14h20l-3 5.5H5Z" fill="#8a3a30" stroke="#4a1e18"/><path d="M2.5 15.5h19" stroke="#e9e1cf"/><rect x="6" y="8" width="7" height="6" fill="#e9e1cf" stroke="#4a4a4a"/><rect x="7" y="9" width="5" height="2" fill="#46586a"/><path d="M9.5 8V3.5M8 4.5h3" stroke="#2a2c30"/><rect x="14.5" y="10" width="2" height="4" fill="#8a3a30" stroke="#4a1e18"/>`),
  hanger: svg(`<path d="M12 8.500V7a2 2 0 1 1 2 2M12 8.500 3.500 15a1.500 1.500 0 0 0 1 2.700h15a1.500 1.500 0 0 0 1-2.700Z" ${ink}/>`),
  lock: svg(`<rect x="5" y="10.5" width="14" height="10" rx="2" ${ink}/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" ${ink}/>`),

  // Village restoration projects (full colour)
  pier: svg(`<path d="M2.500 15.500c3 1.500 5-1.500 9.500 0s6.500 1.500 9.500 0V20h-19Z" fill="#7bb6c4" stroke="#3d6688"/><path d="M3 11h14.500l3 2.500H3Z" fill="#d4aa71" stroke="#694930"/><path d="M5.500 13.500v5.500M11 13.500v5.500M16.500 13.500v5.500" stroke="#694930"/><path d="M4 11V7.500M17 11V7.500M4 8.500h13" fill="none" stroke="#a88a5a"/>`),
  pickaxe: svg(`<path d="M5 20 15.500 9.500" stroke="#8a6242" stroke-width="2" stroke-linecap="round"/><path d="M4.500 9.500C8 4.500 15 3.500 20 7.500c-4-1-8 .5-10 4.500Z" fill="#b6bbc0" stroke="#5f656b"/>`),
  lighthouse: svg(`<path d="M9 21 10 8h4l1 13Z" fill="#f4efe4" stroke="#6b5a48"/><path d="M9.600 13h4.800M9.300 17h5.400" stroke="#c9463d" stroke-width="2"/><path d="M9 8h6V5.500h-6Z" fill="#eed58d" stroke="#6b5a48"/><path d="M10 5.500 12 3l2 2.500Z" fill="#b8664a" stroke="#6b5a48"/><path d="M3 6.500l4.500 1M21 6.500l-4.500 1" stroke="#e8b84a"/>`),
  bridgeArch: svg(`<path d="M2.500 10.500h19v2.500h-19Z" fill="#d4aa71" stroke="#694930"/><path d="M4 13c1 5 4 6 8 6s7-1 8-6" fill="none" stroke="#694930"/><path d="M5 10.500V7.500M19 10.500V7.500M12 10.500V8" stroke="#694930"/><path d="M2.500 20c3 1 5-1 9.500 0s6 1 9.500 0" fill="none" stroke="#3d6688"/>`),
  hammer: svg(`<path d="M12 11v9.500" stroke="#8a6242" stroke-width="2" stroke-linecap="round"/><rect x="5" y="4" width="14" height="6" rx="1.500" fill="#b6bbc0" stroke="#5f656b"/>`),

  // Waters and the permit stamp (full colour)
  pond: svg(`<ellipse cx="12" cy="15" rx="9.5" ry="5.6" fill="#7fb7d6" stroke="#3f6e8c"/><path d="M7 14.5c2-1 4-1 6 0M12 17c2-.8 3.500-.8 5 0" fill="none" stroke="#e8f4fa"/><path d="M5 12V6M7 12.500 7.500 8M18.500 12 19 7" stroke="#6b8a3a"/><ellipse cx="5" cy="5.500" rx="1" ry="1.800" fill="#8a5a34"/><ellipse cx="19" cy="6.500" rx="1" ry="1.800" fill="#8a5a34"/>`),
  pine: svg(`<ellipse cx="12" cy="18.500" rx="9.500" ry="3.800" fill="#5b8fae" stroke="#33607e"/><path d="M12 2.500 7 9.500h3L6 15h12l-4-5.500h3Z" fill="#4f7a44" stroke="#33552d"/><path d="M12 15v3" stroke="#6b4a2e"/>`),
  river: svg(`<path d="M4 3c7 1 5 6 9 7 4 1 4 6 8 8l-3 3c-5-3-5-7-8-8-5-1-3-6-8-6Z" fill="#8bbcd0" stroke="#3f6e8c"/><path d="m7 7 1.2 1.2m6.8 7 1.5 1.3" stroke="#f1f3db"/>`),
  creek: svg(`<path d="M4 21c2-7 6-7 8-11 1-3 3-6 7-7l2 3c-4 1-5 4-6 6-2 5-6 6-8 9Z" fill="#a8d1d9" stroke="#3f6e8c"/><path d="M14 18c1-3 5-4 7-3-1 3-4 4-7 3Z" fill="#a5bf79" stroke="#58724c"/><circle cx="6" cy="9" r="1.6" fill="#c0ac91" stroke="#78634d"/>`),
  peak: svg(`<path d="M2 20 9.500 6l4 7 2.500-3.500L22 20Z" fill="#8c98a6" stroke="#4e5a68"/><path d="M9.500 6 7.500 10l2 1 1.500-1 1.500 1.500Z" fill="#f4f8fb"/><ellipse cx="12" cy="19.500" rx="6" ry="2" fill="#8fc4e0" stroke="#3f6e8c"/>`),
  wave: svg(`<path d="M2 9c2.500-3 5-3 7.500 0s5 3 7.500 0 3.500-2 5-.5V20H2Z" fill="#5b9fc6" stroke="#2f6a8c"/><path d="M4 14c2-1.500 4-1.500 6 0s4 1.500 6 0 3-1 4-.5M4 18c2-1.500 4-1.500 6 0s4 1.500 6 0" fill="none" stroke="#d6ecf7"/>`),
  permit: svg(`<rect x="3.500" y="4" width="17" height="16" rx="1.800" fill="#fbf4e4" stroke="#8a6242"/><path d="M7 8.500h10M7 11.500h6" stroke="#b8a888"/><circle cx="15.500" cy="15.500" r="3" fill="none" stroke="#c0463a"/><path d="m14.200 15.500 1 1 1.800-2" fill="none" stroke="#c0463a"/>`),
  stamp: svg(`<circle cx="12" cy="12" r="9.500" fill="none" stroke="currentColor"/><circle cx="12" cy="12" r="7.200" fill="none" stroke="currentColor"/><path d="m7.500 12.200 3 3 6-6.400" fill="none" stroke="currentColor"/>`),

  // Tutorial (full colour)
  house: svg(`<path d="M3 11.5 12 4l9 7.5" fill="none" stroke="#8a3f2c"/><path d="M5.5 10v10h13V10L12 4.8Z" fill="#e9dcc3" stroke="#7a5638"/><path d="M3.5 11.2 12 4.3l8.5 6.9-1.6.4L12 6.2l-6.9 5.4Z" fill="#b8664a"/><rect x="10" y="14" width="4" height="6" rx="0.8" fill="#8a6242"/><rect x="6.8" y="12" width="2.6" height="2.6" rx="0.4" fill="#ffd77a" stroke="#7a5638"/><rect x="14.6" y="12" width="2.6" height="2.6" rx="0.4" fill="#ffd77a" stroke="#7a5638"/>`),
  chat: svg(`<path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 20 17H11l-4.5 3.5V17H4a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 4 5.5Z" fill="#fff8ea" stroke="#7a5638"/><circle cx="8" cy="11.3" r="1.2" fill="#6f9a5a"/><circle cx="12" cy="11.3" r="1.2" fill="#6f9a5a"/><circle cx="16" cy="11.3" r="1.2" fill="#6f9a5a"/>`),
  calendar: svg(`<rect x="4" y="5.5" width="16" height="14.5" rx="2.5" fill="#fbf4e4" stroke="#754733"/><path d="M4 10h16" stroke="#754733"/><path d="M4 10V8a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 8v2Z" fill="#d9824f" stroke="#754733"/><path d="M8.5 3.5v3.500M15.5 3.5v3.500" stroke="#754733"/><circle cx="9" cy="14.5" r="1" fill="#754733"/><circle cx="13" cy="14.5" r="1" fill="#754733"/><circle cx="9" cy="17.500" r="1" fill="#754733"/>`),
  pin: svg(`<path d="M12 21c-3-3.5-6.5-6.8-6.5-11a6.5 6.5 0 1 1 13 0c0 4.2-3.5 7.5-6.5 11Z" fill="#dc9d73" stroke="#754733"/><circle cx="12" cy="10" r="2.4" fill="#fff3d8" stroke="#754733"/>`),
  compass: svg(`<circle cx="12" cy="12" r="9" fill="#fff8ea" stroke="#7a5638"/><path d="M12 5.5 14.5 12h-5Z" fill="#d4463a"/><path d="M12 18.5 9.5 12h5Z" fill="#8a9aa6"/><circle cx="12" cy="12" r="1.3" fill="#3b3129"/>`),
  map: svg(`<path d="m2.8 5.8 6.1-2.2 6.2 2.2 6.1-2.2v14.6l-6.1 2.2-6.2-2.2-6.1 2.2Z" fill="#faedce" stroke="#7a5638"/><path d="m8.9 3.6 6.2 2.2v14.6l-6.2-2.2Z" fill="#e8cd99"/><path d="M8.9 4.1v13.6m6.2-11.9v14" stroke="#aa8655"/><path d="M5.2 15.8c1.9-3.1 4.6-.8 5.6-3.2s3.7 1.8 6.3-3.7" fill="none" stroke="#677d4a" stroke-dasharray="1.5 1.7"/><path d="m17.8 5.5 2 2-2 2-2-2Z" fill="#aa5542"/>`),
};

export const icon = (name, label) =>
  label ? `<span class="ico-wrap" role="img" aria-label="${label}" title="${label}">${ICONS[name]}</span>` : ICONS[name];
