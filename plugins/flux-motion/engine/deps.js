/* Two binary dependencies: a canvas (Skia) and ffmpeg. Installed once, outside the plugin folder, so plugin updates keep them. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const CANVAS = "@napi-rs/canvas@1.2.1", FF = "@ffmpeg-installer/ffmpeg@1.1.0";
const DIR = process.env.FLUX_MOTION_HOME || process.env.CLAUDE_PLUGIN_DATA || path.join(os.homedir(), ".flux-motion");
const from = (n) => { for (const d of [path.join(DIR, "node_modules", n), n]) { try { return require(d); } catch (e) { if (e.code !== "MODULE_NOT_FOUND" && !/Cannot find/.test(e.message)) throw e; } } return null; };
function add(pkg) {
  fs.mkdirSync(DIR, { recursive: true }); if (!fs.existsSync(path.join(DIR, "package.json"))) fs.writeFileSync(path.join(DIR, "package.json"), '{"private":true}\n');
  console.error("First run: installing " + pkg + " into " + DIR);
  const r = cp.spawnSync("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error", pkg], { cwd: DIR, shell: process.platform === "win32", encoding: "utf8" });
  if (r.status !== 0) throw new Error("npm could not install " + pkg + ". Check that npm is available and registry.npmjs.org is reachable.\n" + (r.stderr || (r.error && r.error.message) || ""));
}
exports.DIR = DIR;
exports.canvas = () => { let c = from("@napi-rs/canvas"); if (!c) { add(CANVAS); c = from("@napi-rs/canvas"); } if (!c) throw new Error("The canvas module did not load after installation."); return c; };
const works = (f) => { const r = cp.spawnSync(f, ["-hide_banner", "-encoders"], { encoding: "utf8" }); return r.status === 0 && /libx264/.test(r.stdout); };
exports.ffmpeg = () => {
  for (const f of [process.env.FLUX_FFMPEG, "ffmpeg"]) if (f && works(f)) return f;
  let m = from("@ffmpeg-installer/ffmpeg"); if (!m) { add(FF); m = from("@ffmpeg-installer/ffmpeg"); }
  if (m && works(m.path)) return m.path; throw new Error("No ffmpeg with H.264 found. Install ffmpeg, or set FLUX_FFMPEG to its path.");
};
