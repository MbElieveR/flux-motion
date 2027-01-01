/* Captions: one look (white text in a gray box). Turkish speech becomes lines on this computer; nothing is uploaded.
 * lines.json = { "lines": [{ "at": seconds, "to": seconds, "text": "..." }] } */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process"), D = require("./deps.js"), PANEL = require("./panel.js");
const BOX = "rgba(74,78,77,0.94)", INK = "#FFFFFF", Y = { tall: 0.74, wide: 0.86 }, MAXC = 42, num = (v) => typeof v === "number" && isFinite(v);
const LINUX = { url: "https://github.com/k2-fsa/sherpa-onnx/releases/download/v2.0.4/sherpa-onnx-v2.0.4-linux-x64-shared.tar.bz2", size: 45551496, sha: "941e4d2617bd6cc7a57c0b5db13d1066cecaf1972c500e885bbfd754d441f4d0" };

function read(f, dir) {
  const errors = []; let J; if (typeof f !== "string") return { errors: ['is the path of a lines file, like "lines.json"'], lines: [] };
  try { J = JSON.parse(fs.readFileSync(path.resolve(dir || ".", f), "utf8")); } catch (e) { return { errors: [f + ": " + e.message], lines: [] }; }
  const L = Array.isArray(J) ? J : J && J.lines; if (!Array.isArray(L) || !L.length) return { errors: [f + ': "lines" must be a non-empty list'], lines: [] };
  for (const k in Array.isArray(J) ? {} : J) if (["lines", "source"].indexOf(k) < 0) errors.push(`"${k}": ` + PANEL.SAY("Changing the caption look"));
  L.forEach((x, i) => {
    const at = "line " + (i + 1) + ": "; if (!x || !num(x.at) || !num(x.to) || !(x.to > x.at) || x.at < 0) return errors.push(at + '"at" and "to" are seconds, "to" comes later'); if (typeof x.text !== "string" || !x.text.trim()) return errors.push(at + '"text" is missing');
    for (const k in x) if (["at", "to", "text"].indexOf(k) < 0) errors.push(at + `"${k}": ` + PANEL.SAY("Changing the caption look")); if (x.text.length > MAXC) errors.push(at + "longer than " + MAXC + " characters, split it in two"); if (i && num(L[i - 1].to) && x.at < L[i - 1].to - 0.001) errors.push(at + "starts before the line above ends");
  });
  return { errors, lines: L };
}
const at = (L, t) => L.find((x) => t >= x.at && t < x.to) || null;
// cy: center of the box in px (default: the safe height for this format)
function draw(g, W, H, x, cy) {
  if (!x) return; const k = Math.min(W, H) / 1080, s = x.text.trim(), tall = H > W, max = W * (tall ? 0.86 : 0.8); let sz = Math.round((tall ? 62 : 54) * k);
  g.save(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.textAlign = "center"; g.textBaseline = "alphabetic"; let w; for (;;) { g.font = `600 ${sz}px "Text"`; w = g.measureText(s).width; if (w + sz * 1.1 <= max || sz < 12) break; sz--; }
  const bw = w + sz * 1.1, bh = sz * 1.62, y = cy === undefined ? H * (tall ? Y.tall : Y.wide) : cy; g.fillStyle = BOX; g.beginPath(); g.roundRect(W / 2 - bw / 2, y - bh / 2, bw, bh, sz * 0.34); g.fill(); g.fillStyle = INK; g.fillText(s, W / 2, y + sz * 0.345); g.restore();
}

// ---------------- Speech -> lines ----------------
const ff = (a, o) => { const r = cp.spawnSync(D.ffmpeg(), ["-hide_banner", "-y"].concat(a), Object.assign({ maxBuffer: 1 << 28 }, o)); if (r.status) throw new Error("ffmpeg: " + String(r.stderr).trim().split("\n").slice(-2).join(" ")); return r; };
function engine() {
  const A = require("./lib/asr.js"), E = A.Engine({ node: { fs, path, http: require("http"), https: require("https"), URL, crypto: require("crypto"), cp, os, zlib: require("zlib"), env: process.env }, plat: process.platform === "linux" && process.arch !== "x64" ? "linux-" + process.arch : process.platform, dir: path.join(D.DIR, "asr"), src: { linux: LINUX }, words: fs.readFileSync(path.join(__dirname, "lib", "turbo-words.bin")) }); return { A, E };
}
const WHY = { ASR_PLAT: "captions need Windows, macOS or 64-bit Intel/AMD Linux", ASR_NET: "the speech model could not be downloaded. github.com and release-assets.githubusercontent.com must be reachable", ASR_DISK: "the disk is full. The speech model needs about 3 GB while it installs", ASR_NOSPEECH: "no speech found in this file", ASR_EMPTY: "the file has no sound" };
async function listen(file, log) {
  const { A, E } = engine(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "flux-cap-")), wav = path.join(tmp, "a.wav"); let last = "";
  const say = (p) => { const s = p.ph === "down" ? `downloading the speech model (once, ${Math.round(p.of / 1e6)} MB): ${Math.floor(p.f * 10) * 10}%` : p.ph === "open" ? "unpacking " + p.what : p.ph === "asr" ? `listening: ${Math.floor(p.f * 10) * 10}%` : "preparing"; if (s !== last) { last = s; log(s); } };
  try {
    try { ff(["-loglevel", "error", "-i", file, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wav]); } catch (e) { throw /does not contain any stream|matches no streams/i.test(e.message) ? new Error(WHY.ASR_EMPTY) : e; }
    if (!E.ready()) await E.install(say, {}); const r = await E.transcribe(wav, say, {}), r2 = (v) => Math.round(v * 100) / 100;
    return A.times(A.lines(r.words, { max: 24 }), { end: r.dur }).map((l) => ({ at: r2(l.s), to: r2(l.e), text: l.t }));
  } catch (e) { throw WHY[e.code] ? new Error(WHY[e.code] + (e.detail ? " (" + e.detail + ")" : "")) : e; } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ---------------- Lines -> the user's video ----------------
async function burn(C, video, L, out, log) {
  const bin = D.ffmpeg(), im = await C.loadImage(ff(["-loglevel", "error", "-i", video, "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"]).stdout), W = im.width, H = im.height, info = String(cp.spawnSync(bin, ["-hide_banner", "-i", video]).stderr), m = /Duration: (\d+):(\d+):([\d.]+)/.exec(info), dur = m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0; if (!dur) throw new Error("could not read the length of " + video);
  const FPS = 30, k = Math.min(W, H) / 1080, h = Math.min(H, Math.ceil(70 * k) * 2), y0 = Math.max(0, Math.min(H - h, Math.round(H * (H > W ? Y.tall : Y.wide) - h / 2))), cv = C.createCanvas(W, h), g = cv.getContext("2d"), aac = /Audio: aac/.test(info);
  const p = cp.spawn(bin, ["-y", "-hide_banner", "-loglevel", "error", "-i", video, "-f", "rawvideo", "-pix_fmt", "rgba", "-s", W + "x" + h, "-r", String(FPS), "-i", "-", "-filter_complex", `[0:v:0]setpts=PTS-STARTPTS[v];[v][1:v]overlay=0:${y0}:eof_action=pass:format=auto,crop=trunc(iw/2)*2:trunc(ih/2)*2:0:0,format=yuv420p[o]`, "-map", "[o]", "-map", "0:a:0?", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", ...(aac ? ["copy"] : ["aac", "-b:a", "256k"]), "-movflags", "+faststart", "-t", String(dur), out], { stdio: ["pipe", "ignore", "pipe"] }); let err = "", dead = false;
  p.stderr.on("data", (d) => { err += d; }); p.stdin.on("error", () => { }); const end = new Promise((r, j) => { p.on("error", j); p.on("close", (c) => { dead = true; c ? j(new Error("ffmpeg: " + err.trim())) : r(); }); }); end.catch(() => { });
  const N = Math.ceil(dur * FPS); let cur, buf, last = 0;
  for (let i = 0; i < N && !dead; i++) { const x = at(L, i / FPS); if (!buf || x !== cur) { cur = x; g.clearRect(0, 0, W, h); g.save(); if (x) { g.translate(0, -y0); draw(g, W, H, x); } g.restore(); buf = Buffer.from(g.getImageData(0, 0, W, h).data); } if (!p.stdin.write(buf)) await Promise.race([new Promise((r) => p.stdin.once("drain", r)), end.catch(() => { })]); const q = Math.floor((i + 1) / N * 10); if (q > last) { last = q; log(q * 10 + "%"); } }
  p.stdin.end(); await end; return { W, H, dur };
}
module.exports = { read, at, draw, listen, burn, BOX };
