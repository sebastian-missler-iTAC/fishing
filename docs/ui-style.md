# UI style

`ui.css` owns the shared palette, type sizes, spacing, borders, and layer order. `style.css` owns the placement and layout of individual screens. Keep component styles in the kit so a HUD control, inventory slot, and dialog feel like parts of the same game.

- Use the paper, wood, leaf, coin, and ink tokens. The atlas and letter dialog have separate paper variants under the same frame variables.
- Use `.ui-frame` for a framed surface, `.ui-slot` with `.ui-slot-grid` for inventory cells, and `.ui-count` for amounts. Use `aria-pressed` for a selected tool or toggle.
- Use `.primary`, `.secondary`, or `.ui-icon-btn` for buttons. Icon-only controls need an accessible name.
- Use `.tabs` with `aria-selected` for tab controls, `.ui-chip` for short status, and `.ui-progress` or `.bar` for progress and tension.
- Use `dialog.panel` with a `.panel-head`, scrolling `.panel-body`, and `.panel-footer` where actions need to stay visible. Use the existing toast and tooltip patterns.
- Apply `--ui-scale` to interface surfaces and check compact landscape at both ends of the Settings slider.
