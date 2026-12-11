// Copies the web game (same file list as .github/workflows/deploy.yml) into desktop/app/.
// The repo root stays the single source of truth; desktop/app/ is a git-ignored build output.
import { cpSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const out = join(here, "app");
const FILES = ["index.html", "style.css", "ui.css", "cutscene.css", "sw.js", "manifest.webmanifest", "icons", "js", "vendor", "assets"];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of FILES) {
  const src = join(root, f);
  if (!existsSync(src)) throw new Error(`Missing game file: ${f}`);
  cpSync(src, join(out, f), { recursive: true });
}
console.log(`Assembled ${FILES.length} entries into ${out}`);
