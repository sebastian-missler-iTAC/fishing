"use strict";
// Sandboxed preload: may only require "electron". Exposes a tiny, fixed bridge to the page as window.desktop.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  quit: () => ipcRenderer.send("desktop:quit"),
  setFullscreen: (on) => ipcRenderer.send("desktop:set-fullscreen", !!on),
  isFullscreen: () => ipcRenderer.invoke("desktop:is-fullscreen"),
  onFullscreenChange: (cb) => {
    if (typeof cb !== "function") return;
    ipcRenderer.on("desktop:fullscreen-changed", (_e, on) => cb(!!on));
  },
});
