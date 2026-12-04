"use strict";
const { app, BrowserWindow, protocol, shell, session } = require("electron");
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
// cache-first service worker would only add stale-file risk. Its register() call is rejected
// (one console message) and the game ignores the result.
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

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 800, minHeight: 500, resizable: true,
    title: "Driftwood Cove", backgroundColor: "#1b2733", autoHideMenuBar: true,
    icon: path.join(APP_DIR, "icons", "icon-512.png"),
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      webSecurity: true, autoplayPolicy: "no-user-gesture-required",
    },
  });
  win.removeMenu();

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
app.setPath("userData", path.join(app.getPath("appData"), "Driftwood Cove"));

const primary = app.requestSingleInstanceLock();
if (!primary) app.quit();

if (primary) app.whenReady().then(() => {
  steam.init();
  protocol.handle(SCHEME, handleRequest);
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  const win = createWindow();
  app.on("second-instance", () => { if (win.isMinimized()) win.restore(); win.focus(); });
  if (process.env.DRIFTWOOD_SELFTEST) require("./selftest.js")(win);
});

app.on("window-all-closed", () => app.quit());
