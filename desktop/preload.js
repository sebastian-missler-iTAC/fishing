"use strict";
// Sandboxed preload: may only require "electron". Exposes a tiny, fixed bridge to the page as window.desktop.
const { contextBridge, ipcRenderer } = require("electron");

// Save-before-close handshake: main sends "desktop:before-close" with an id, the page's single handler runs
// (it may return a promise), and exactly one "desktop:close-ready" reply follows per request.
let beforeCloseHandler = null;
ipcRenderer.on("desktop:before-close", async (_e, id) => {
  const handler = beforeCloseHandler;
  try { if (handler) await handler(); } catch { /* a failing save must not block closing */ }
  ipcRenderer.send("desktop:close-ready", id);
});

contextBridge.exposeInMainWorld("desktop", {
  onBeforeClose: (cb) => {
    if (typeof cb === "function" && !beforeCloseHandler) beforeCloseHandler = cb; // first registration wins
  },
  quit: () => ipcRenderer.send("desktop:quit"),
  setFullscreen: (on) => ipcRenderer.send("desktop:set-fullscreen", !!on),
  isFullscreen: () => ipcRenderer.invoke("desktop:is-fullscreen"),
  onFullscreenChange: (cb) => {
    if (typeof cb !== "function") return;
    ipcRenderer.on("desktop:fullscreen-changed", (_e, on) => cb(!!on));
  },
});
