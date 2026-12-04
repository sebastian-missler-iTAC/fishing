// CI check: every PRECACHE entry in sw.js exists, every file the game needs offline is in PRECACHE, and the
// manifest only uses relative paths to files that exist (root-absolute paths break under the Pages sub-path).
// Usage: node tools/check-precache.mjs
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const sw = readFileSync(join(root, "sw.js"), "utf8");
const list = JSON.parse(`[${/const PRECACHE = \[([\s\S]*?)\];/.exec(sw)[1].replace(/,\s*$/, "")}]`);
const files = new Set(list.map(p => (p === "./" ? "index.html" : p)));
// Music beyond the title track is cached on first play (MUSIC in sw.js): it counts as covered, must exist, and must
// match the playlists in js/audio/audio.js exactly.
const music = JSON.parse(`[${/const MUSIC = \[([\s\S]*?)\];/.exec(sw)[1].replace(/,\s*$/, "")}]`);
const audioSrc = readFileSync(join(root, "js/audio/audio.js"), "utf8");
const playlistBlock = /export const PLAYLISTS = \{([\s\S]*?)\};/.exec(audioSrc)[1];
const played = new Set([...playlistBlock.matchAll(/"([^"]+\.(?:m4a|mp3|ogg))"/g)].map(m => `assets/music/${m[1]}`));
const musicSet = new Set(music);
const musicProblems = [
  ...[...played].filter(f => !files.has(f) && !musicSet.has(f)).map(f => `playlist track not in PRECACHE or MUSIC: ${f}`),
  ...music.filter(f => !played.has(f)).map(f => `MUSIC track not in any playlist: ${f}`),
  ...music.filter(f => !existsSync(join(root, f))).map(f => `MUSIC track missing: ${f}`),
];
if (musicProblems.length) console.error(musicProblems.join("\n"));
const walk = dir => readdirSync(join(root, dir)).flatMap(f => (statSync(join(root, dir, f)).isDirectory() ? walk(`${dir}/${f}`) : [`${dir}/${f}`]));
const needed = [...walk("js"), ...walk("assets"), ...walk("icons"), "index.html", "style.css", "manifest.webmanifest"];
const missingFiles = [...files].filter(f => !existsSync(join(root, f)));
const notCached = needed.filter(f => !files.has(f) && !musicSet.has(f));
if (missingFiles.length) console.error("PRECACHE lists files that don't exist:", missingFiles);
if (notCached.length) console.error("Files missing from PRECACHE (won't work offline):", notCached);
const manifest = JSON.parse(readFileSync(join(root, "manifest.webmanifest"), "utf8"));
const manifestPaths = [manifest.start_url, manifest.scope, manifest.id, ...manifest.icons.map(i => i.src)].filter(Boolean);
const badManifest = manifestPaths.filter(p => p.startsWith("/") || (p !== "./" && !existsSync(join(root, p))));
if (badManifest.length) console.error("Manifest paths must be relative and exist:", badManifest);
if (missingFiles.length || notCached.length || badManifest.length || musicProblems.length) process.exit(1);
console.log(`PRECACHE ok: ${files.size} files, ${music.length} music tracks cached on first play`);
