# UI style

`ui.css` owns the shared palette, type sizes, spacing, borders, and layer order. `style.css` owns the placement and layout of individual screens. Keep component styles in the kit so a HUD control, inventory slot, and dialog feel like parts of the same game.

- Use the paper, wood, leaf, coin, and ink tokens. The palette is a muted light brown so the HUD and dialogs stay quiet over the world: `--paper` #d5bf9b (panels), `--paper-2` #c6ad86 (heads, chips, insets), `--paper-3` #b59b73 (tracks, empty segments), `--ui-cell` #e4d4b5 (slots and cards, the lightest surface), `--ui-border` #a58a62, `--ink` #2e251d, `--ink-soft` #4b3e32 (at least 4.5:1 on every surface). Do not hard-code cream hexes; use the tokens. The atlas and letter dialog have separate paper variants under the same frame variables (letters stay lighter on purpose, they are paper).
- Controls with a keyboard shortcut get `data-key="K"` on a `.ui-slot`: a small dark badge appears top right (hotbar slot numbers sit top left). Badges are hidden in `body.touch`. Bind the real key in `main.js` and list it in the README.
- A capacity or progress meter with a fixed number of steps (bag slots) is a centred `.bag-slots` style grid of equal segments, not a wrapping row of dots.
- Use `.ui-frame` for a framed surface, `.ui-slot` with `.ui-slot-grid` for inventory cells, and `.ui-count` for amounts. Use `aria-pressed` for a selected tool or toggle.
- Use `.primary`, `.secondary`, or `.ui-icon-btn` for buttons. Icon-only controls need an accessible name.
- Use `.tabs` with `aria-selected` for tab controls, `.ui-chip` for short status, and `.ui-progress` or `.bar` for progress and tension.
- Use `dialog.panel` with a `.panel-head`, scrolling `.panel-body`, and `.panel-footer` where actions need to stay visible. Use the existing toast and tooltip patterns.
- Apply `--ui-scale` to interface surfaces and check compact landscape at both ends of the Settings slider.
- One way out per dialog. A dialog whose footer has a button that closes it (Continue, OK, Resume, Not now, Close letter: speech, reward, guide, unlock/purchase, pause, letter) has no `✕` in its head. Big panel dialogs without such a button (shop, bag, garage, cooler, skills, orders, permits, trophy, board, sleep, settings, load game) keep the `✕`. A confirm dialog keeps its two actions (Buy/Cancel) and no extra `✕`. `Esc` and `E` close or confirm every dialog regardless; touch users use the remaining button.
- Footers are slim: `.panel-footer` is `2px 14px 10px`, and a `.panel-body` directly above a footer drops its bottom padding to 8px so the button row hugs the content. Footer buttons are 38px high (44px in `body.touch`). Speech cards use a 5px head and a 10px/6px body.
