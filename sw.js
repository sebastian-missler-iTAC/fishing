// Hand-written service worker: precache the app shell, cache-first for precached same-origin GETs.
const CACHE = "driftwood-cove-v104";
// Paths are relative to this file, so the game works at a domain root or under a sub-path (e.g. GitHub Pages).
const PRECACHE = [
  "./",
  "index.html",
  "style.css",
  "ui.css",
  "tools/icons.html",
  "manifest.webmanifest",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "vendor/three/three.module.js",
  "vendor/three/three.core.js",
  "js/main.js",
  "js/game/fauna.js",
  "js/render/fauna.js",
  "js/game/content.js",
  "js/game/rng.js",
  "js/game/state.js",
  "js/game/time.js",
  "js/game/world.js",
  "js/game/vehicles.js",
  "js/game/casting.js",
  "js/game/map.js",
  "js/game/terrain.js",
  "js/game/decor.js",
  "js/game/fishing.js",
  "js/game/hunting.js",
  "js/game/hunt.js",
  "js/game/huntTour.js",
  "js/game/bait.js",
  "js/game/weather.js",
  "js/game/economy.js",
  "js/game/skills.js",
  "js/game/orders.js",
  "js/game/rumours.js",
  "js/game/collection.js",
  "js/game/clues.js",
  "js/game/letters.js",
  "js/game/life.js",
  "js/game/soundscape.js",
  "js/game/tutorial.js",
  "js/input/input.js",
  "js/ui/ui.js",
  "js/ui/gameMenu.js",
  "js/ui/guide.js",
  "js/ui/fishArt.js",
  "js/ui/clueCard.js",
  "js/ui/letterCard.js",
  "js/ui/icons.js",
  "js/ui/baitIcons.js",
  "js/ui/mapView.js",
  "js/audio/audio.js",
  "js/audio/worldAudio.js",
  "tools/audio.html",
  "assets/music/cozy-farming-village.mp3",
  "assets/music/sunlit-turnip-path.mp3",
  "assets/music/sunlit-turnip-path-2.mp3",
  "assets/music/cedar-hearth-loop.mp3",
  "assets/music/cedar-hearth-loop-2.mp3",
  "assets/music/glowspore-cavern.mp3",
  "assets/music/glowspore-cavern-2.mp3",
  "assets/music/breakfast-in-the-orchard.mp3",
  "assets/music/the-winding-garden-path.mp3",
  "assets/music/after-the-candle-fades.mp3",
  "js/render/scene.js",
  "js/render/vehicles.js",
  "js/render/trench.js",
  "js/render/kit.js",
  "js/render/models.js",
  "js/render/models/buildings.js",
  "js/render/models/bait.js",
  "js/render/life.js",
  "js/render/secrets.js",
  "js/render/hunt.js",
  "js/render/gamePortraits.js",
  "js/render/npcPortraits.js",
  "js/render/models/softKit.js",
  "js/render/models/people.js",
  "js/render/models/game.js",
  "js/render/models/fauna.js",
  "js/render/models/treasure.js",
  "js/render/models/vehicles.js",
  "js/render/environment.js",
  "js/render/terrainChunks.js",
  "js/render/waterBodies.js",
  "js/render/textures.js",
  "js/persistence/save.js",
];

const PRECACHE_PATHS = new Set(PRECACHE.map(p => new URL(p, location).pathname));
const ROOT = new URL("./", location).pathname;
const INDEX = new URL("index.html", location).pathname;

self.addEventListener("install", event =>
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE.map(path => new Request(path, { cache: "reload" }))))));

self.addEventListener("activate", event =>
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))));

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  // Serve the cached shell at game entry points. Dev tools load their own pages.
  if (request.mode === "navigate" && (url.pathname === ROOT || url.pathname === INDEX)) {
    event.respondWith(caches.match(INDEX).then(cached => cached ?? fetch(request)));
    return;
  }
  if (!PRECACHE_PATHS.has(url.pathname)) return;
  const range = request.headers.get("range");
  event.respondWith(caches.match(url.pathname).then(cached => {
    if (!cached) return fetch(request);
    return range ? partial(cached, range, url.pathname) : cached;
  }));
});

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
      "Content-Type": path.endsWith(".mp3") ? "audio/mpeg" : response.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Range": `bytes ${start}-${end}/${buf.byteLength}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}
