// Hand-written service worker: precache the app shell, cache-first for precached same-origin GETs. Music beyond the
// title track is cached the first time it plays (MUSIC, its own cache), so a first visit doesn't download every track.
const CACHE = "driftwood-cove-v238";
// Music lives in its own cache that survives app updates; rename a file when its content changes.
const MUSIC_CACHE = "driftwood-cove-music-v1";
const MUSIC = [
  "assets/music/sunlit-turnip-path.m4a",
  "assets/music/sunlit-turnip-path-2.m4a",
  "assets/music/breakfast-in-the-orchard.m4a",
  "assets/music/the-winding-garden-path.m4a",
  "assets/music/cedar-hearth-loop.m4a",
  "assets/music/cedar-hearth-loop-2.m4a",
  "assets/music/glowspore-cavern.m4a",
  "assets/music/glowspore-cavern-2.m4a",
  "assets/music/after-the-candle-fades.m4a",
  "assets/music/last-light-over-the-orchard.m4a",
  "assets/music/when-the-lanterns-dim.m4a",
  "assets/music/orchard-at-daybreak.m4a",
  "assets/music/still-water-rhythm.m4a",
  "assets/music/where-the-river-bends.m4a",
  "assets/music/a-slow-turn-toward-dawn.m4a",
  "assets/music/morning-on-the-ridge.m4a",
  "assets/music/midnight-at-the-willow-bank.m4a",
  "assets/music/lanterns-by-the-pier.m4a",
  "assets/music/sunlight-through-pine.m4a",
];
// Paths are relative to this file, so the game works at a domain root or under a sub-path (e.g. GitHub Pages).
const PRECACHE = [
  "assets/music/cozy-farming-village.m4a",
  "./",
  "index.html",
  "style.css",
  "ui.css",
  "cutscene.css",
  "manifest.webmanifest",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "vendor/three/three.module.js",
  "vendor/three/three.core.js",
  "js/main.js",
  "js/app/debug.js",
  "js/app/perf.js",
  "js/app/discoveries.js",
  "js/app/titleScene.js",
  "js/app/tours.js",
  "js/app/cutscene.js",
  "js/app/huntSession.js",
  "js/app/interactions.js",
  "js/app/boating.js",
  "js/app/saves.js",
  "js/game/fauna.js",
  "js/render/fauna.js",
  "js/game/content.js",
  "js/game/rng.js",
  "js/game/runtime.js",
  "js/game/state.js",
  "js/game/time.js",
  "js/game/world.js",
  "js/game/vehicles.js",
  "js/game/vehicleDrive.js",
  "js/game/boat.js",
  "js/game/boatDrive.js",
  "js/game/seaLife.js",
  "js/game/casting.js",
  "js/game/map.js",
  "js/game/terrain.js",
  "js/game/decor.js",
  "js/game/fishing.js",
  "js/game/flyovers.js",
  "js/game/hunting.js",
  "js/game/hunt.js",
  "js/game/huntTour.js",
  "js/game/bait.js",
  "js/game/weather.js",
  "js/game/economy.js",
  "js/game/skills.js",
  "js/game/orders.js",
  "js/game/projects.js",
  "js/game/projectPins.js",
  "js/game/rumours.js",
  "js/game/collection.js",
  "js/game/clues.js",
  "js/game/leads.js",
  "js/game/letters.js",
  "js/game/mine.js",
  "js/game/talk.js",
  "js/game/cellar.js",
  "js/ui/cellar.js",
  "js/game/lifeSites.js",
  "js/game/life.js",
  "js/game/lifePlan.js",
  "js/game/lifeRoutes.js",
  "js/game/lifeSeparation.js",
  "js/game/npcCollide.js",
  "js/game/guideWalk.js",
  "js/game/soundscape.js",
  "js/game/tutorial.js",
  "js/input/input.js",
  "js/ui/typewriter.js",
  "js/ui/ui.js",
  "js/ui/gameMenu.js",
  "js/ui/creator.js",
  "js/ui/cutscene.js",
  "js/ui/creatorIcons.js",
  "js/ui/ambient.js",
  "js/ui/intro.js",
  "assets/art/loading.webp",
  "assets/art/title.webp",
  "assets/art/slide-village.webp",
  "assets/art/slide-beach.webp",
  "assets/art/slide-pier.webp",
  "assets/art/slide-mine.webp",
  "assets/art/slide-lighthouse.webp",
  "js/ui/guide.js",
  "js/ui/fishArt.js",
  "js/ui/gameArt.js",
  "js/ui/keepsakeArt.js",
  "js/ui/clueCard.js",
  "js/ui/letterCard.js",
  "js/ui/icons.js",
  "js/ui/baitIcons.js",
  "js/ui/mapView.js",
  "js/ui/projects.js",
  "js/audio/audio.js",
  "js/audio/sfx.js",
  "js/audio/steps.js",
  "js/audio/worldAudio.js",
  "js/render/scene.js",
  "js/render/ambience.js",
  "js/render/cloudShadows.js",
  "js/render/flashlight.js",
  "js/render/flyoverArt.js",
  "js/render/flyovers.js",
  "js/render/vehicles.js",
  "js/render/trench.js",
  "js/render/kit.js",
  "js/render/models.js",
  "js/render/models/buildings.js",
  "js/render/models/scenery.js",
  "js/render/models/props.js",
  "js/render/models/sceneryShapes.js",
  "js/render/models/bait.js",
  "js/render/life.js",
  "js/render/secrets.js",
  "js/render/projects.js",
  "js/render/hunt.js",
  "js/render/mine.js",
  "js/render/npcPortraits.js",
  "js/render/heroPreview.js",
  "js/render/models/hero.js",
  "js/render/models/character/body.js",
  "js/render/models/character/bodyMesh.js",
  "js/render/models/character/hair.js",
  "js/render/models/character/wardrobe.js",
  "js/render/models/character/head.js",
  "js/render/models/character/lowerBody.js",
  "js/render/models/character/npcParts.js",
  "js/render/models/npcs.js",
  "js/game/npcLooks.js",
  "js/game/look.js",
  "js/game/wardrobe.js",
  "js/render/models/softKit.js",
  "js/render/models/people.js",
  "js/render/models/boat.js",
  "js/render/models/islandBridge.js",
  "js/render/models/lighthouse.js",
  "js/game/lighthouse.js",
  "js/render/models/game.js",
  "js/render/models/fauna.js",
  "js/render/models/wild.js",
  "js/render/models/treasure.js",
  "js/render/models/vehicles.js",
  "js/render/environment.js",
  "js/render/terrainChunks.js",
  "js/render/waterBodies.js",
  "js/render/waterStyle.js",
  "js/render/worldGrass.js",
  "js/render/splashFx.js",
  "js/render/boatWorld.js",
  "js/render/textures.js",
  "js/persistence/save.js",
  "js/persistence/saveFile.js",
];

const PRECACHE_PATHS = new Set(PRECACHE.map(p => new URL(p, location).pathname));
const MUSIC_PATHS = new Set(MUSIC.map(p => new URL(p, location).pathname));
const musicLoading = new Map(); // path -> the download that fills the music cache
const ROOT = new URL("./", location).pathname;
const INDEX = new URL("index.html", location).pathname;

self.addEventListener("install", event =>
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE.map(path => new Request(path, { cache: "reload" }))))));

self.addEventListener("activate", event =>
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key !== CACHE && key !== MUSIC_CACHE).map(key => caches.delete(key))))
    .then(() => caches.open(MUSIC_CACHE))
    .then(cache => cache.keys().then(reqs => Promise.all(reqs  // drop tracks that left the playlists
      .filter(r => !MUSIC_PATHS.has(new URL(r.url).pathname)).map(r => cache.delete(r)))))));

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  // Serve the cached shell at game entry points. Dev tools load their own pages.
  if (request.mode === "navigate" && (url.pathname === ROOT || url.pathname === INDEX)) {
    event.respondWith(caches.match(INDEX).then(cached => cached ?? fetch(request)));
    return;
  }
  const range = request.headers.get("range");
  if (MUSIC_PATHS.has(url.pathname)) {
    event.respondWith(music(request, url.pathname, range, event));
    return;
  }
  if (!PRECACHE_PATHS.has(url.pathname)) return;
  event.respondWith(caches.match(url.pathname).then(cached => {
    if (!cached) return fetch(request);
    return range ? partial(cached, range, url.pathname) : cached;
  }));
});

// A track: from the music cache once it has been played, otherwise from the network while the whole file is cached
// in the background for next time (and for offline play).
async function music(request, path, range, event) {
  const cached = await caches.match(path, { cacheName: MUSIC_CACHE });
  if (cached) return range ? partial(cached, range, path) : cached;
  if (!musicLoading.has(path)) {
    const load = caches.open(MUSIC_CACHE)
      .then(cache => fetch(path, { cache: "reload" }).then(res => (res.ok ? cache.put(path, res) : null)))
      .catch(() => null)
      .finally(() => musicLoading.delete(path));
    musicLoading.set(path, load);
  }
  event.waitUntil(musicLoading.get(path));
  return fetch(request);
}

// Media elements ask for byte ranges (music); answer them from the cached file with a 206.
async function partial(response, range, path) {
  const buf = await response.arrayBuffer();
  const [, from, to] = /bytes=(\d*)-(\d*)/.exec(range) ?? [];
  const start = from ? Number(from) : Math.max(0, buf.byteLength - Number(to));
  const end = from && to ? Math.min(Number(to), buf.byteLength - 1) : buf.byteLength - 1;
  if (!(start <= end)) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${buf.byteLength}` } });
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": path.endsWith(".m4a") ? "audio/mp4" : response.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Range": `bytes ${start}-${end}/${buf.byteLength}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}
