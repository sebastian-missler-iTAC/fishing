"use strict";
const { app, BrowserWindow, protocol, shell, session, ipcMain } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { Readable } = require("node:stream");
const steam = require("./steam");

const SCHEME = "app";
const HOST = "driftwood";
const APP_DIR = path.join(__dirname, "app");
// DRIFTWOOD_QUERY (e.g. "?debug") is a dev/test hook only.
const START_URL = `${SCHEME}://${HOST}/index.html${process.env.DRIFTWOOD_QUERY || ""}`;

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".ico": "image/x-icon", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg",
  ".wav": "audio/wav", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2",
};

// allowServiceWorkers stays off on purpose: the game is always loaded from disk, so the
// cache-first service worker would only add stale-file risk. index.html skips registering
// it on non-http(s) origins.
protocol.registerSchemesAsPrivileged([{
  scheme: SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true },
}]);

function respond(status, body, headers = {}) {
  return new Response(body, { status, headers });
}

function handleRequest(request) {
  const url = new URL(request.url);
  if (url.hostname !== HOST) return respond(404, "Not found");
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch { return respond(400, "Bad request"); }
  if (rel === "/" || rel === "") rel = "/index.html";
  const file = path.normalize(path.join(APP_DIR, rel));
  if (!file.startsWith(APP_DIR + path.sep)) return respond(403, "Forbidden");

  let stat;
  try { stat = fs.statSync(file); } catch { return respond(404, "Not found"); }
  if (!stat.isFile()) return respond(404, "Not found");

  const headers = {
    "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-cache",
  };
  const size = stat.size;
  const range = request.headers.get("range");
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (m && (m[1] || m[2])) {
    let start, end;
    if (m[1] === "") { start = Math.max(0, size - Number(m[2])); end = size - 1; }
    else { start = Number(m[1]); end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1); }
    if (start >= size || start > end) {
      return respond(416, null, { ...headers, "Content-Range": `bytes */${size}` });
    }
    headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
    headers["Content-Length"] = String(end - start + 1);
    return respond(206, Readable.toWeb(fs.createReadStream(file, { start, end })), headers);
  }
  headers["Content-Length"] = String(size);
  if (request.method === "HEAD") return respond(200, null, headers);
  return respond(200, Readable.toWeb(fs.createReadStream(file)), headers);
}

function isAppUrl(u) {
  try { const p = new URL(u); return p.protocol === `${SCHEME}:` && p.hostname === HOST; } catch { return false; }
}
function openExternal(u) {
  try {
    const p = new URL(u);
    if (p.protocol === "http:" || p.protocol === "https:") shell.openExternal(u);
  } catch { /* ignore malformed URLs */ }
}

// Player preference outside the game save: { fullscreen: boolean }, default true.
const settingsFile = () => path.join(app.getPath("userData"), "desktop-settings.json");
function readFullscreenPref() {
  try {
    const data = JSON.parse(fs.readFileSync(settingsFile(), "utf8"));
    if (typeof data?.fullscreen === "boolean") return data.fullscreen;
  } catch { /* missing or corrupt: use the default */ }
  return true;
}
function writeFullscreenPref(fullscreen) {
  try { fs.writeFileSync(settingsFile(), JSON.stringify({ fullscreen })); } catch { /* best effort */ }
}

let mainWindow = null;
let closeReady = () => {}; // set by createWindow: the page confirmed its save
const CLOSE_TIMEOUT_MS = 3000;
// Only the game window, showing the game's own origin, may use the bridge.
function fromGame(event) {
  const win = mainWindow;
  return !!win && !win.isDestroyed() && event.sender === win.webContents && isAppUrl(event.senderFrame?.url ?? "");
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 800, minHeight: 500, resizable: true,
    fullscreen: readFullscreenPref(),
    title: "Driftwood Cove", backgroundColor: "#1b2733", autoHideMenuBar: true,
    icon: path.join(APP_DIR, "icons", "icon-512.png"),
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      webSecurity: true, autoplayPolicy: "no-user-gesture-required",
      preload: path.join(__dirname, "preload.js"),
    },
  });
  win.removeMenu();
  mainWindow = win;

  const fullscreenChanged = (on) => {
    writeFullscreenPref(on);
    if (!win.isDestroyed()) win.webContents.send("desktop:fullscreen-changed", on);
  };
  // Save-before-close handshake (X button, Alt+F4, app.quit): hold the first close, ask the page to save,
  // and close for real once it replies. A timeout and a dead renderer never block closing.
  let closeConfirmed = false, rendererGone = false, closeRequest = null;
  win.webContents.on("render-process-gone", () => { rendererGone = true; });
  win.webContents.on("destroyed", () => { rendererGone = true; });
  const finishClose = () => {
    if (!closeRequest) return;
    clearTimeout(closeRequest.timer);
    closeRequest = null;
    closeConfirmed = true;
    if (!win.isDestroyed()) win.close();
  };
  closeReady = (id) => { if (closeRequest && closeRequest.id === id) finishClose(); };
  win.on("close", (e) => {
    if (closeConfirmed || rendererGone || win.webContents.isCrashed()) return;
    e.preventDefault();
    if (closeRequest) return; // already waiting for the page
    closeRequest = { id: Date.now(), timer: setTimeout(finishClose, CLOSE_TIMEOUT_MS) };
    try { win.webContents.send("desktop:before-close", closeRequest.id); } catch { finishClose(); }
  });
  win.on("enter-full-screen", () => fullscreenChanged(true));
  win.on("leave-full-screen", () => fullscreenChanged(false));

  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: "deny" }; });
  wc.on("will-navigate", (e, url) => { if (!isAppUrl(url)) { e.preventDefault(); openExternal(url); } });
  wc.on("before-input-event", (e, input) => {
    if (input.type === "keyDown" && input.key === "F11") {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    }
  });
  win.loadURL(START_URL);
  return win;
}

// Pin the save folder (IndexedDB/localStorage live here) so renaming the npm package never orphans saves.
// The dev self-test gets a throwaway folder so it never writes into a player's real saves.
app.setPath("userData", process.env.DRIFTWOOD_SELFTEST
  ? fs.mkdtempSync(path.join(app.getPath("temp"), "driftwood-selftest-"))
  : path.join(app.getPath("appData"), "Driftwood Cove"));

const primary = app.requestSingleInstanceLock();
if (!primary) app.quit();

if (primary) app.whenReady().then(() => {
  steam.init();
  protocol.handle(SCHEME, handleRequest);
  ipcMain.on("desktop:quit", (e) => { if (fromGame(e)) app.quit(); });
  ipcMain.on("desktop:close-ready", (e, id) => { if (fromGame(e)) closeReady(id); });
  ipcMain.on("desktop:set-fullscreen", (e, on) => { if (fromGame(e) && typeof on === "boolean") mainWindow.setFullScreen(on); });
  ipcMain.handle("desktop:is-fullscreen", (e) => (fromGame(e) ? mainWindow.isFullScreen() : false));
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  const win = createWindow();
  app.on("second-instance", () => { if (win.isMinimized()) win.restore(); win.focus(); });
  if (process.env.DRIFTWOOD_SELFTEST) require("./selftest.js")(win);
});

app.on("window-all-closed", () => app.quit());
