# Performance

## Findings (headless Chrome, software GL; relative numbers only)

- **Tab out and back in: no JS-side catch-up found.** `frame()` clamps `dt` to 50 ms, simulation only advances while `active`, the autosave timer and play time skip the first frame after a return, and nothing runs per missed frame. A 30 s hidden tab, a 60 s frozen lifecycle (`Page.setWebLifecycleState`) and a second foregrounded page all returned to the same frame time as before. Heap, DOM node count (1,145), geometries, textures and shader programs stay flat across the return.
- **JS is not the bottleneck.** CPU profile of 15 s at 1280x720: 95% of the main thread idle, ~5 ms per frame of JS outside the draw call (input/logic 0.4, hunt 0.3, UI 2.7, villagers 1-10, audio and fly-overs 0.1). GC 26 ms per 15 s.
- **GPU load is the cost.** About 450-540k triangles and 70-140 draw calls drawn per frame (shadow pass included), mostly big batched scenery chunks (20-40k triangles each) plus grass instances (lawn ~34k, meadow ~28k). On a weak or power-saving GPU this is what drops to 10-20 FPS; pixel ratio up to 2 (high detail) multiplies it. This cannot be measured without a real GPU.
- Exploring grows geometries (100 to 232) and textures (18 to 35) once; revisiting adds nothing, so it is a lazy cache, not a leak.
- Found and fixed: `devicePixelRatio` was only read when the detail setting or title view changed, never on window resize or return. `resize()` now refreshes it.
- Likely cause of the user's report, not reproducible here: the OS or driver moving the window to a slower GPU or power state after tab-out (hybrid laptops), or a lost GPU context. Nothing in the game code retains work across a hide.

## Changes

- Returning (`focus`, `visibilitychange`): `lastT` reset, first-frame stall forgotten, view and pixel ratio refreshed.
- **Scenery detail: Auto adapts** (`js/app/perf.js`, `createGovernor`): below 45 fps for 5 s steps down one level (high, low, minimal) with a toast pointing to Settings; stepping back up needs 60 s steady at 57+ fps and at least 60 s since the last change; a step up that does not hold pins the lower level. Stalls over 500 ms and the first 3 s after a change are ignored. A manual setting is never touched. Nothing new is saved.
- `cozy.perfReport()` (debug): avg and p95 ms per frame section (logic, hunt, ui, life, render, audio+fx), draw stats, geometries, textures, programs, DOM nodes, heap. `cozy.governor` shows the auto level.

## How to profile

Playwright (`playwright-core`, Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe`, `--use-angle=swiftshader` headless):

1. `node tools/serve.mjs 8741`; open `/icons/icon-192.png`, unregister the service worker and clear caches, then open `/?debug&nointro`.
2. Frame times: a `requestAnimationFrame` loop pushing deltas, plus a `PerformanceObserver` for `longtask`.
3. Tab-out: override `document.hidden` and dispatch `visibilitychange`, or CDP `Page.setWebLifecycleState` frozen/active, or `bringToFront` on a second page. Record 20 s after the return.
4. CPU profile: CDP `Profiler.start` (500 us interval) for 15 s, sum self time per function. Headless is 95% idle because software GL runs in the GPU process: read JS cost from non-idle time, not from FPS.
5. `cozy.perfReport()` for sections and counts; `cozy.renderInfo()` for calls and triangles.

## Targets

60 fps at 1920x1080 on integrated graphics in the village; JS under 6 ms per frame; calls under 250 and no growth of heap, geometries or DOM over 10 minutes; recovery to the same frame time within 3 s of a tab return.

## Check by hand (Electron build)

Turn on Show FPS, play in the village, tab out for 5 minutes, return and compare FPS. If it stays low, set Scenery detail to Low and compare; if only the return is slow, check the GPU in Task Manager (laptop on the integrated or dedicated GPU).
