// Steam adapter: NO-OP STUB. The game runs fine without Steam.
//
// To enable later: `npm i steamworks.js`, then replace the body of init() with
//   const steamworks = require("steamworks.js");
//   const client = steamworks.init(APP_ID);   // throws if Steam is not running
//   client.achievement.activate("ACH_ID"); client.localplayer.getName(); overlay etc.
// Expose achievements to the page ONLY through a preload script + contextBridge,
// never by enabling nodeIntegration. steamworks.js native modules must be unpacked
// from the asar (electron-builder `asarUnpack`), and a steam_appid.txt next to the
// executable is needed for local testing.
"use strict";

const api = { available: false, unlockAchievement() {}, setRichPresence() {} };

function init() {
  try {
    // Real Steam initialisation goes here (see above).
  } catch (err) {
    console.warn("[steam] unavailable, continuing without Steam:", err && err.message);
  }
  return api;
}

module.exports = { init };
