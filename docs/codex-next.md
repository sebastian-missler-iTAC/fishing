# Codex: task template

No open Codex tasks. When handing work to Codex, put the tasks in `TODO.md`, add a section per task here, and give each subagent the shared rules below plus its own task. Earlier waves (collection parity, plaza performance, small polish, playtest, living world) are merged; see git history.

## Orchestrator

- Do not do the tasks yourself: spawn one subagent per task on a smaller model. Run tasks that touch different files in parallel.
- Read the reports, check that each branch has commits (`git log main..codex/<name>`) and that the node checks pass, then give the user one short summary: branch, what changed, what is open.
- Never merge into `main` and never push; the user merges. Every subagent must commit before it reports (uncommitted worktree edits have been lost before).

## Shared rules

- Read `AGENTS.md` first; its rules win. Plain JS ES modules, HTML, CSS and Three.js, no build step, no npm.
- Work in your own git worktree on `codex/<task-name>` from the current `main`; never edit the user's checkout. One commit per logical change, no push.
- Code placement: rules in `js/game/` (no DOM, no Three.js), rendering in `js/render/` (reads state only), UI in `js/ui/` via handlers wired in `js/main.js`.
- Service worker: new files go into `PRECACHE`, bump `CACHE` once if a precached file changed, relative URLs only.
- Saves: do not bump `SAVE_VERSION` unless the task says so; new fields get safe defaults in `deserialize()` and go into the rich save in `tools/save-check.mjs`. No balance or save-data changes unless the task says so.
- Testing: isolated Playwright only, never the user's tab. Serve with `node tools/serve.mjs <port>`, clear service workers and caches first, use a fresh context and `?debug&nointro`.
- Done means: no console errors, 1280x720 and 1440x900 fine (844x390 for touch UI), save/reload and offline reload work, dusk draw calls under 250 near the change, and the node checks pass (`check-precache`, `save-check`, `hunt-check`, `hunt-sim`, `clues-check`, `life-check`, `talk-check`, `economy-check`, `balance-sim`, `progression-sim`).
- Style: low-poly, soft and round, warm palette, shared palette materials, icons over text (`docs/ui-style.md`), no emojis.
- Report briefly: branch and commits, what changed, how it was checked, screenshot paths (not committed), what is open.
