#!/usr/bin/env node
/* FLUX Motion CLI. Run without arguments for help. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process"), D = require("./deps.js"), X = require("./compose.js"), Z = require("./street.js"), CAP = require("./captions.js"), PANEL = require("./panel.js");
const A = process.argv.slice(2), cmd = A.shift(), opt = {}, pos = [];
for (let i = 0; i < A.length; i++) { const m = /^--?([a-z]+)$/.exec(A[i]); if (!m) pos.push(A[i]); else if (/^(draft|alpha|json)$/.test(m[1])) opt[m[1]] = true; else opt[m[1]] = A[++i]; }
const die = (m) => { console.error(m); process.exit(1); };
const HELP = `FLUX Motion
  list [group]                       elements you can use (text, counter, shape, loc, fx, bg, overlay, band, map, camera, transition, sfx, fonts)
  info <group/id>                    every setting of one element, with defaults
  find "<address or place>"          coordinates for street-level maps
  listen <video or audio> -o lines.json          Turkish speech -> caption lines you can correct
  subtitle <video> <lines.json> -o out.mp4       puts the caption lines on a video
  check <video.json>                 find mistakes in a spec without rendering
  still <video.json> -t 1.5 -o a.png one frame
  sheet <video.json> -o sheet.png    contact sheet of the whole video (-n 12 frames)
  render <video.json> -o out.mp4     final video (--draft: half size, --alpha: transparent .mov)`;

async function spec(R) {
  const f = pos[0]; if (!f) die("Which video.json?"); let S; try { S = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { die(f + ": " + e.message); }
  const dir = path.dirname(path.resolve(f)), z = X.size(S) || [16, 9], Q = await Z.prepare(R, S, z[0] / z[1]), E = Q.errors.concat(X.check(R, S, dir)); if (E.length) die("Problems in " + f + ":\n- " + E.join("\n- ")); return { S, dir, f, notes: Q.notes };
}
const outFile = (d) => { const o = path.resolve(opt.o || d); fs.mkdirSync(path.dirname(o), { recursive: true }); return o; };
const draft = (S, c) => { if (!opt.draft) return S; const e = (v) => Math.round(v / 4) * 2; return Object.assign({}, S, { size: e(c.W) + "x" + e(c.H) }); };

function audio(S, dir, dur, R) {
  const a = S.audio || {}, I = [], F = [], L = []; const add = (f, chain, args) => { const n = I.length; I.push((args || []).concat(["-i", f])); F.push(`[${n + 1}:a]aresample=48000,aformat=channel_layouts=stereo,${chain}[a${n}]`); L.push(`[a${n}]`); };
  const n = (v, d) => (v === undefined ? d : +v), fd = Math.min(n(a.fade, 1), dur / 2);
  if (a.music) add(path.resolve(dir, a.music), `atrim=0:${dur.toFixed(3)},asetpts=PTS-STARTPTS,volume=${n(a.musicVolume, a.voice ? 0.18 : 0.6)},afade=t=out:st=${(dur - fd).toFixed(3)}:d=${fd}`, ["-stream_loop", "-1"]);
  if (a.voice) { const d = Math.round(n(a.voiceAt, 0) * 1000); add(path.resolve(dir, a.voice), `volume=${n(a.voiceVolume, 1)},adelay=${d}|${d}`); }
  (a.sfx || []).forEach((x) => { const q = R.SFX.find((s) => s.id === x.id), f = x.src ? path.resolve(dir, x.src) : path.join(__dirname, "sfx", q.file), lead = q ? q.pt || 0 : 0, at = x.at - lead, d = Math.round(Math.max(0, at) * 1000); add(f, `atrim=start=${Math.max(0, -at).toFixed(3)},asetpts=PTS-STARTPTS,volume=${n(x.volume, 0.7)},adelay=${d}|${d}`); }); // the loudest moment lands on "at"
  if (!L.length) return null; return { I: [].concat(...I), F: F.join(";") + ";" + L.join("") + (L.length > 1 ? `amix=inputs=${L.length}:duration=longest:dropout_transition=0,volume=${L.length},` : "") + `alimiter=limit=0.95,apad,atrim=0:${dur.toFixed(3)}[out]` };
}
async function part(R, c, ff, f, a, b, tick) { // frames a..b-1 -> one segment
  const al = opt.alpha, v = al ? ["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-vendor", "apl0"] : ["-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-preset", opt.draft ? "veryfast" : "medium", "-crf", opt.draft ? "26" : "20", "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-bf", "0"];
  const p = cp.spawn(ff, ["-y", "-hide_banner", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", c.W + "x" + c.H, "-r", String(c.fps), "-i", "-", ...v, f], { stdio: ["pipe", "ignore", "pipe"] }); let err = ""; p.stderr.on("data", (d) => { err += d; }); p.stdin.on("error", () => { });
  const end = new Promise((r, j) => { p.on("error", j); p.on("close", (k) => (k ? j(new Error("ffmpeg: " + err)) : r())); });
  for (let i = a; i < b; i++) { const cv = c.frame(i / c.fps), d = al ? Buffer.from(cv.getContext("2d").getImageData(0, 0, c.W, c.H).data.buffer) : Buffer.from(cv.data()); if (!p.stdin.write(d)) await Promise.race([new Promise((r) => p.stdin.once("drain", r)), end.catch(() => { })]); if (p.exitCode !== null) break; tick(1); }
  p.stdin.end(); await end;
}

(async () => {
  if (!cmd || cmd === "help") return console.log(HELP);
  const C = D.canvas(), R = X.runtime(C);
  if (cmd === "list") {
    const g = pos[0], G = {}; Object.values(R.IDX).forEach((e) => { (G[e.cat] = G[e.cat] || []).push(e.cat + "/" + e.id + "  " + e.name); }); G.camera = X.CAMS; G.transition = X.TRANS; G.sfx = R.SFX.map((s) => s.id + "  " + s.en + " (" + s.dur + " s)"); G.fonts = ["Display-Medium ... Display-Black  wide headline", "Text-Thin ... Text-Black  body"];
    if (g && !G[g]) die("Groups: " + Object.keys(G).join(", ")); for (const k in G) if (!g || g === k) console.log((g ? "" : "\n# " + k + "\n") + G[k].join("\n")); return;
  }
  if (cmd === "info") {
    const e = R.IDX[pos[0]]; if (!e) die(PANEL.GONE[pos[0]] ? PANEL.SAY(PANEL.GONE[pos[0]]) : "Unknown element. Run: list"); const L = { use: pos[0], places: ["Istanbul"], text: e.cat === "text" && !e.p.typo ? "Text" : undefined }, V = X.vars(R, {}), P = X.payload(R, L, V), f = R.w.PRV_PARAMS[e.cat], d = R.w.PRV_R[e.cat === "map" ? "maps" : e.cat](e.id, P);
    console.log(pos[0] + "  " + e.name + "\nsuggested length: " + (d ? Math.round(d.dur * 10) / 10 + " s" : "-")); if (e.p.typo) console.log("lines: " + P.typo.items.filter((i) => i.k === "t").map((i) => JSON.stringify(i.x)).join(", "));
    if (e.cat === "map") console.log('fields: places [one place: "Paris" or {"name","lat","lon"}], travel (s), unit km|mi, grid, labels, distance, street true (streets; the place is an address or lat/lon). map/nearby: show [' + Object.keys(Z.KIND).join(", ") + '], each 1|2, within (km), skip [names]. Colors are fixed.');
    if (f) console.log("params:\n" + f(e.id, P).map((q) => "  " + q.k + "  " + (q.en || q.tr) + "  default " + JSON.stringify(q.def) + (q.opts ? "  one of " + q.opts.map((o) => o[0]).join("|") : q.min !== undefined ? "  " + q.min + ".." + q.max : "")).join("\n")); return;
  }
  if (cmd === "find") { const q = pos.join(" "); if (!q) die("Find what? find \"Galata Kulesi, Istanbul\""); const L = await Z.find(R, q, opt.lang === "en" ? "en" : "tr"); if (!L.length) die("Nothing found. Try fewer words, or the street and the district."); L.forEach((r) => console.log(`${r.n}${r.type ? " [" + r.type + "]" : ""}  ${r.sub}\n    "lat": ${r.lat}, "lon": ${r.lon}`)); return; }
  if (cmd === "listen") { const f = pos[0]; if (!f || !fs.existsSync(f)) die("Which video or audio file?"); const L = await CAP.listen(path.resolve(f), (m) => console.error(m)), o = outFile(f.replace(/\.[^.]+$/, "") + ".lines.json"); fs.writeFileSync(o, '{ "source": ' + JSON.stringify(path.basename(f)) + ', "lines": [\n' + L.map((x) => "  " + JSON.stringify(x)).join(",\n") + "\n] }\n"); console.log(o + "\n" + L.map((x) => x.at.toFixed(2) + " - " + x.to.toFixed(2) + "  " + x.text).join("\n")); return; }
  if (cmd === "subtitle") { const f = pos[0]; if (!f || !fs.existsSync(f)) die("Which video?"); if (!pos[1]) die("Which lines.json? Make one with: listen"); const q = CAP.read(pos[1]); if (q.errors.length) die("Problems in " + pos[1] + ":\n- " + q.errors.join("\n- ")); const o = outFile(f.replace(/\.[^.]+$/, "") + ".captions.mp4"); if (o === path.resolve(f)) die("The result would replace the original. Give another name with -o"); const r = await CAP.burn(C, path.resolve(f), q.lines, o, (m) => console.error(m)); console.log(`${o}\n${r.dur.toFixed(2)} s, ${r.W}x${r.H}, ${(fs.statSync(o).size / 1e6).toFixed(1)} MB`); return; }
  if (["check", "still", "sheet", "render", "_part"].indexOf(cmd) < 0) die("Unknown command.\n" + HELP);
  const { S, dir, f, notes } = await spec(R); let c = await X.composer(R, S, dir); if (opt.draft) c = await X.composer(R, draft(S, c), dir);
  if (cmd === "check") { console.log(`OK. ${c.dur.toFixed(2)} s, ${c.W}x${c.H}, ${c.fps} fps`); c.TL.T.forEach((s, i) => console.log(`  scene ${i}: ${s.a.toFixed(2)} - ${s.b.toFixed(2)}`)); notes.forEach((n) => console.log("  " + n)); return; }
  if (cmd === "still") { const o = outFile("still.png"); fs.writeFileSync(o, c.frame(+(opt.t || 0)).toBuffer("image/png")); console.log(o); return; }
  if (cmd === "sheet") {
    const n = Math.max(2, Math.min(40, +(opt.n || 12))), col = c.W > c.H ? 4 : 6, w = c.W > c.H ? 480 : 300, h = Math.round(w * c.H / c.W), cv = C.createCanvas(col * (w + 8) + 8, Math.ceil(n / col) * (h + 34) + 8), g = cv.getContext("2d"); g.fillStyle = "#777"; g.fillRect(0, 0, cv.width, cv.height); g.font = '600 18px "Text"';
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * c.dur, x = 8 + (i % col) * (w + 8), y = 8 + Math.floor(i / col) * (h + 34); g.drawImage(c.frame(t), x, y, w, h); g.fillStyle = "#fff"; g.fillText(t.toFixed(2) + " s", x + 2, y + h + 20); }
    const o = outFile("sheet.png"); fs.writeFileSync(o, cv.toBuffer("image/png")); console.log(o); return;
  }
  const ff = opt.ff || D.ffmpeg();
  if (cmd === "_part") return part(R, c, ff, opt.o, +opt.a, +opt.b, () => process.stdout.write("."));
  const o = outFile(opt.alpha ? "out.mov" : "out.mp4"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "flux-motion-")), t0 = Date.now(); let done = 0, last = 0; const kids = [];
  const tick = (n) => { done += n; const p = Math.floor(done / c.N * 10); if (p > last) { last = p; console.error(p * 10 + "%"); } };
  try {
    const J = Math.max(1, Math.min(+(opt.jobs || 0) || Math.min(6, Math.floor(os.cpus().length * 0.75)), Math.ceil(c.N / 30))), ext = opt.alpha ? ".mov" : ".mp4", segs = [];
    await Promise.all(Array.from({ length: J }, (_, j) => new Promise((r, x) => {
      const a = Math.round(j * c.N / J), b = Math.round((j + 1) * c.N / J), g = path.join(tmp, "s" + j + ext); segs[j] = g;
      const q = cp.spawn(process.execPath, [__filename, "_part", f, "-o", g, "-a", String(a), "-b", String(b), "--ff", ff].concat(opt.draft ? ["--draft"] : [], opt.alpha ? ["--alpha"] : [])); kids.push(q); let e = ""; q.stdout.on("data", (d) => tick(d.length)); q.stderr.on("data", (d) => { e += d; }); q.on("error", x); q.on("close", (k) => (k ? x(new Error(e || "a render worker stopped")) : r()));
    })));
    fs.writeFileSync(path.join(tmp, "l.txt"), segs.map((s) => "file '" + path.basename(s) + "'").join("\n")); const au = audio(S, dir, c.dur, R);
    const r = cp.spawnSync(ff, ["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(tmp, "l.txt")].concat(au ? au.I.concat(["-filter_complex", au.F, "-map", "0:v", "-map", "[out]", "-c:a", opt.alpha ? "pcm_s16le" : "aac", "-b:a", "256k"]) : [], ["-c:v", "copy", "-movflags", "+faststart", o]), { encoding: "utf8" });
    if (r.status !== 0) throw new Error("ffmpeg: " + r.stderr);
    console.log(`${o}\n${c.dur.toFixed(2)} s, ${c.W}x${c.H}, ${c.fps} fps, ${(fs.statSync(o).size / 1e6).toFixed(1)} MB, rendered in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  } finally { kids.forEach((k) => { if (k.exitCode === null) k.kill(); }); fs.rmSync(tmp, { recursive: true, force: true }); }
})().catch((e) => die("Error: " + (e && e.message || e)));
