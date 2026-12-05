// Dev-only smoke test: run with DRIFTWOOD_SELFTEST=1 DRIFTWOOD_QUERY="?debug" npm start
// Logs load result, console errors, a save round-trip and music range support, then quits.
"use strict";
const { app } = require("electron");

module.exports = function selftest(win) {
  const wc = win.webContents;
  const log = (...a) => console.log("[selftest]", ...a);
  wc.on("console-message", (_e, level, message) => { if (level >= 2) log("console", level, message); });
  wc.on("did-fail-load", (_e, code, desc, url) => log("did-fail-load", code, desc, url));
  wc.once("did-finish-load", async () => {
    log("did-finish-load", wc.getURL());
    try {
      await new Promise((r) => setTimeout(r, 4000));
      const res = await wc.executeJavaScript(`(async () => {
        const out = { origin: location.origin, secure: isSecureContext, cozy: !!window.cozy };
        const ls = Object.keys(localStorage).length;
        if (window.cozy && cozy.saveNow) { await cozy.saveNow(); }
        out.idb = indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : null;
        out.lsKeys = ls;
        const r = await fetch("assets/music/cedar-hearth-loop.m4a", { headers: { Range: "bytes=0-99" } });
        out.rangeStatus = r.status; out.contentRange = r.headers.get("content-range"); out.type = r.headers.get("content-type");
        out.saves = await new Promise((res) => { const q = indexedDB.open("cozy-fishing"); q.onsuccess = () => { const db = q.result; const o = {}; const names = [...db.objectStoreNames]; let n = names.length; if (!n) return res(o); names.forEach((nm) => { const c = db.transaction(nm).objectStore(nm).count(); c.onsuccess = () => { o[nm] = c.result; if (--n === 0) res(o); }; }); }; q.onerror = () => res("err"); });
        out.desktop = typeof window.desktop;
        out.fullscreen = window.desktop ? await desktop.isFullscreen() : null;
        out.quitButton = !!document.getElementById("title-quit");
        out.quitVisible = !!document.getElementById("title-quit") && !document.getElementById("title-quit").hidden;
        out.track = window.cozy && cozy.audio && cozy.audio.track;
        return out;
      })()`);
      log("result", JSON.stringify(res));
    } catch (err) { log("error", err.message); }
    app.quit();
  });
  setTimeout(() => { log("timeout"); app.exit(1); }, 40000);
};
