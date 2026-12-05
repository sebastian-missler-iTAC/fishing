// CI check: every PRECACHE entry in sw.js exists, every file the game needs offline is in PRECACHE, and the
// manifest only uses relative paths to files that exist (root-absolute paths break under the Pages sub-path).
// Usage: node tools/check-precache.mjs [assembled-game-directory]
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
const needed = [...walk("js"), ...walk("assets"), ...walk("icons"), "index.html", "style.css", "ui.css", "manifest.webmanifest"];
const missingFiles = [...files].filter(f => !existsSync(join(root, f)));
const notCached = needed.filter(f => !files.has(f) && !musicSet.has(f));
if (missingFiles.length) console.error("PRECACHE lists files that don't exist:", missingFiles);
if (notCached.length) console.error("Files missing from PRECACHE (won't work offline):", notCached);
const manifest = JSON.parse(readFileSync(join(root, "manifest.webmanifest"), "utf8"));
const manifestPaths = [manifest.start_url, manifest.scope, manifest.id, ...manifest.icons.map(i => i.src)].filter(Boolean);
const badManifest = manifestPaths.filter(p => p.startsWith("/") || (p !== "./" && !existsSync(join(root, p))));
if (badManifest.length) console.error("Manifest paths must be relative and exist:", badManifest);
// The shipped set: what deploy.yml copies into _site and what desktop/assemble.mjs copies must both cover every
// PRECACHE and MUSIC entry and every local file index.html links (a missing file fails the service worker install).
const deployYml = readFileSync(join(root, ".github/workflows/deploy.yml"), "utf8");
const cpLine = /^\s*cp -r (.+?) _site\/\s*$/m.exec(deployYml);
const assembleSrc = readFileSync(join(root, "desktop/assemble.mjs"), "utf8");
const filesDecl = /const FILES = \[([^\]]*)\]/.exec(assembleSrc);
const shippers = {
  ".github/workflows/deploy.yml": cpLine ? cpLine[1].trim().split(/\s+/) : null,
  "desktop/assemble.mjs": filesDecl ? [...filesDecl[1].matchAll(/"([^"]+)"/g)].map(m => m[1]) : null,
};
const html = readFileSync(join(root, "index.html"), "utf8");
const linked = [...html.matchAll(/(?:href|src)="([^"#]+)"/g)].map(m => m[1])
  .concat([...html.matchAll(/"(\.\/[^"]+)"/g)].map(m => m[1]))
  .filter(u => !/^([a-z]+:)?\/\//i.test(u) && !u.startsWith("data:") && !u.startsWith("/"))
  .map(u => u.replace(/^\.\//, ""));
const mustShip = [...new Set([...files, ...music, ...linked])];
const shipProblems = [];
for (const [name, entries] of Object.entries(shippers)) {
  if (!entries) { shipProblems.push(`${name}: could not parse the shipped file list`); continue; }
  const covered = f => entries.some(e => f === e || f.startsWith(`${e}/`));
  for (const f of mustShip) if (!covered(f)) shipProblems.push(`${name} does not ship ${f}`);
  for (const e of entries) if (!existsSync(join(root, e))) shipProblems.push(`${name} lists a missing path: ${e}`);
}
const assembled = process.argv[2];
if (assembled) {
  for (const file of mustShip) {
    if (!statSync(join(assembled, file), { throwIfNoEntry: false })?.isFile()) {
      shipProblems.push(`${assembled} is missing the packaged file ${file}`);
    }
  }
}
if (shipProblems.length) console.error("Packaged asset checks failed:\n  " + shipProblems.join("\n  "));
if (shipProblems.length || missingFiles.length || notCached.length || badManifest.length || musicProblems.length) process.exit(1);
if (assembled) console.log(`Packaged assets ok: ${mustShip.length} files in ${assembled}`);
console.log(`PRECACHE ok: ${files.size} files, ${music.length} music tracks cached on first play`);
