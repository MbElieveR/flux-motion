/* Turns a video spec (JSON) into frames. Pure: the same (spec, t) always gives the same frame. */
"use strict";
const fs = require("fs"), path = require("path"), load = require("./load.js"), PANEL = require("./panel.js"), CAP = require("./captions.js"), NEAR = require("./nearby.js");
const SIZES = { "16:9": [1920, 1080], "9:16": [1080, 1920], "1:1": [1080, 1080], "4:5": [1080, 1350], "4k": [3840, 2160] };
// Elements that only exist as After Effects layers, or need a tracked 3D shot
const SKIP = /^(road_|ground_text|stand_text|plot$|fill$|circle$|dashed$|saber$|flow$|ov_flicker$|ov_rgb$|ov_flare$|band_estate$|band_ecom$)/;
const CATS = ["text", "band", "counter", "shape", "loc", "fx", "bg", "overlay"], MAPS = { globe: "Globe spins and stops on one place", country: "One country is highlighted", pin: "A pin drops on one place", nearby: "One project and the places around it, with distances (street level)" };
const CAMS = ["push_in", "pull_out", "drift_left", "drift_right", "ken_burns", "handheld", "impact"];
const TRANS = ["fade", "whip_left", "whip_right", "whip_up", "whip_down", "zoom", "spin", "blur_punch", "blur_slide_left", "blur_slide_right", "whip_zoom", "wipe_left", "wipe_right", "clock_wipe", "blinds"];
const OPS = { NORMAL: "source-over", SCREEN: "screen", ADD: "lighter", OVERLAY: "overlay", SOFT_LIGHT: "soft-light", SOFTLIGHT: "soft-light", MULTIPLY: "multiply", LIGHTEN: "lighten" };
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, d) => (v === undefined || v === null || !isFinite(+v) ? d : +v), eo = (u) => 1 - Math.pow(1 - cl(u, 0, 1), 3), ei = (u) => Math.pow(cl(u, 0, 1), 3), eio = (u) => { u = cl(u, 0, 1); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const HEX = /^#[0-9a-f]{6}$/i;

function runtime(C) {
  const w = load(C), F = path.join(__dirname, "fonts");
  // One alias per file as well: Skia only honours font-weight inside a family when every weight was also registered on its own
  for (const f of fs.readdirSync(F)) if (/\.ttf$/.test(f)) C.GlobalFonts.registerFromPath(path.join(F, f), f.replace(/[-.]|ttf$/g, ""));
  w.FMAP.GLYPH.road = [["p", [[-3, -7.5], [3, -7.5], [7, 7.5], [-7, 7.5]]], ["b", [[-0.5, -5.5], [0.5, -5.5], [0.6, -2.5], [-0.6, -2.5]]], ["b", [[-0.8, -0.5], [0.8, -0.5], [1, 3.5], [-1, 3.5]]]];
  const K = w.MORAJ, IDX = {};
  for (const c of CATS) for (const p of K[c] || []) if (!SKIP.test(p.id)) IDX[c + "/" + p.id] = { cat: c, id: p.id, name: p.en || p.tr, p };
  for (const k in MAPS) IDX["map/" + k] = { cat: "map", id: k, name: MAPS[k], p: {} };
  return { C, w, K, IDX, SFX: w.MORAJ_SFX.filter((x) => !/^lic_/.test(x.file)) };
}

// ---------------- Payloads: friendly layer fields -> what the FLUX renderers read ----------------
const SETF = { text: "text", loc: "label", counter: "label", shape: "lbl", band: "txt" };
function payload(R, L, V) {
  const e = R.IDX[L.use], c = e.cat, p = e.p, K = R.K, acc = L.accent || V.accent, ink = L.color || V.ink, cx = {}, base = { cat: c, id: e.id, lang: V.lang, mode: L.exit ? "both" : "in", pace: 1, size: 1 };
  if (L.exit !== undefined) cx.mode = L.exit ? "both" : "in";
  const pace = K.textPace[{ slow: "soft", normal: "medium", fast: "strong" }[L.pace || "normal"]];
  let P;
  if (c === "text") {
    const lines = L.lines || (L.text !== undefined ? String(L.text).split(/\n|\|/) : null);
    P = Object.assign(base, { pace, tpl: (lines || ["FLUX"]).join("\n"), boxed: !!L.box, boxColor: typeof L.box === "string" ? L.box : "#111212", boxAcc: acc });
    if (p.typo) {
      P.tpl = ""; P.typo = R.w.FluxTypo.payload(e.id, { lang: "en", tpl: "", txtAcc: acc, pace }); cx.acc = acc; let n = 0;
      P.typo.items.forEach((it, i) => { if (it.k !== "t") return; const x = lines ? lines[n] : undefined; if (lines) cx["t" + i] = x === undefined || x === "" ? " " : x; if (it.ck === "ink") cx["c" + i] = ink; if (L.font || +it.w >= 700) cx["f" + i] = L.font || V.headFont(+it.w); cx["s" + i] = Math.round(it.fs * num(L.size, 140) / 100); n++; });
    } else {
      if (p.cine) { const q = K.cine[p.cine]; P.spec = { T: +q.T(pace).toFixed(3), tracks: q.tracks, echo: !!q.echo, mblur: !!q.mblur }; }
      Object.assign(cx, { font: L.font || "Display-ExtraBold", col: ink, acc, boxed: !!L.box }); if (typeof L.box === "string") cx.boxCol = L.box;
    }
  } else if (c === "counter") P = Object.assign(base, { color: acc, ink, from: num(L.from, p.from), to: num(L.to, p.to), dur: num(L.count, 2), dec: num(L.decimals, (String(num(L.to, p.to)).split(".")[1] || "").length), pre: L.prefix !== undefined ? L.prefix : (V.lang === "en" && p.preEn) || p.pre || "", suf: L.suffix !== undefined ? L.suffix : p.suf || "", label: L.label !== undefined ? L.label : (V.lang === "en" && p.labelEn) || p.label || "", sep: V.lang === "tr" ? "." : "," });
  else if (c === "shape") { P = Object.assign(base, { color: acc, color2: ink, width: 10, label: L.label || L.text || (V.lang === "tr" ? "ABONE OL" : "SUBSCRIBE") }); }
  else if (c === "loc") P = Object.assign(base, { label: L.label !== undefined ? L.label : L.text || "", sub: L.sub || "", color: acc, box: typeof L.box === "string" ? L.box : "#111212", ink: L.color || "#F4F7EC", dir: p.def || "" , out: !!L.exit });
  else if (c === "fx") P = Object.assign(base, { color: L.color || null, color2: L.accent || null });
  else if (c === "bg") { const q = L.colors || V.bgColors; P = Object.assign(base, { c1: q[0], c2: q[1] || q[0], c3: q[2] || V.back }); }
  else if (c === "overlay") P = Object.assign(base, { amt: num(L.amount, 60), blend: "auto", fps: 12, bm: p.bm });
  else if (c === "band") { P = R.w.FluxBand.payload(e.id, { lang: "en" }); Object.assign(cx, { txt: L.text || "", col: L.color || "#FFFFFF", bcol: typeof L.box === "string" ? L.box : "#000000" }); }
  else if (c === "map") {
    const Z = L._street, locs = Z ? Z.locs : (L.places || []).slice(0, 1).map((q) => place(R, q)), id = e.id === "nearby" ? "pin" : e.id;
    P = { cat: "maps", id, lang: V.lang, st: { scene: id, locs, style: "flux", cust: null, dur: num(L.travel, 0), unit: L.unit === "mi" ? "mi" : "km", grid: L.grid !== false, labels: L.labels !== false, dist: L.distance !== false, sR: 1000, nbRef: "p0", time: false, pinC: "", icC: "" } }; if (Z) Object.assign(P.st, { near: Z.near, osm: Z.osm, pad: Z.pad, k: Z.k, ready: Z.ready, quiet: true });
  }
  if (/^(counter|shape|loc)$/.test(c)) { cx.size = num(L.size, c === "counter" ? (V.tall ? 140 : 190) : 160); if (L.font) cx.font = L.font; else if (c !== "shape") cx.font = "Text-ExtraBold"; }
  P.cx = Object.assign(cx, L.params || {}); return P;
}
function place(R, q) {
  if (q && typeof q === "object") {
    if (q.lat === undefined || q.lon === undefined) throw new Error('A place object needs "name", "lat" and "lon".');
    return { k: "city", lvl: "city", tr: q.name || "", en: q.name || "", lat: +q.lat, lon: +q.lon, iso: q.iso || "", bb: null, sub: "" };
  }
  const m = R.w.FluxMaps.search(String(q), "en")[0]; if (!m) throw new Error('Place not found: "' + q + '". Use {"name":"...","lat":..,"lon":..}.');
  return { k: m.k, lvl: m.lvl || m.k, tr: m.tr, en: m.en, lat: +m.lat, lon: +m.lon, iso: m.iso || "", bb: m.bb || null, sub: "" };
}
function def(R, L, V) { const e = R.IDX[L.use], P = payload(R, L, V), d = L.use === "map/nearby" ? L._street && NEAR.make(R, P) : R.w.PRV_R[e.cat === "map" ? "maps" : e.cat](P.id, P); if (!d) throw new Error(L.use + " could not be drawn with these settings."); return { d, P, e }; }

// ---------------- Spec check ----------------
const LK = "use at dur x y scale rotate opacity blend exit pace text lines label sub from to count prefix suffix decimals color accent colors ink box font size width params places travel street show each within skip names unit grid labels distance amount src fit radius".split(" ");
function near(id, all) { const t = String(id).split("/").pop().toLowerCase(); return all.filter((x) => x.toLowerCase().indexOf(t.slice(0, 4)) >= 0).slice(0, 5); }
function check(R, S, dir) {
  const E = [], bad = (at, m) => E.push(at + ": " + m), ids = Object.keys(R.IDX), file = (at, f) => { const q = path.resolve(dir, String(f)); if (!fs.existsSync(q)) bad(at, "file not found: " + f); };
  const col = (at, v) => { if (v !== undefined && !HEX.test(v)) bad(at, "colors are #RRGGBB, got " + JSON.stringify(v)); };
  const layer = (L, at) => {
    if (!L || typeof L !== "object") return bad(at, "a layer is an object");
    const pw = PANEL.why(L); if (pw.length) return pw.forEach((m) => bad(at, m));
    for (const k in L) if (LK.indexOf(k) < 0) bad(at, 'unknown field "' + k + '"');
    col(at, L.color); col(at, L.accent); (L.colors || []).forEach((c) => col(at, c)); if (typeof L.box === "string") col(at, L.box);
    if (L.use === "image") return L.src ? file(at, L.src) : bad(at, 'image needs "src"');
    if (!R.IDX[L.use]) { const n = near(L.use, ids); return bad(at, "unknown element " + JSON.stringify(L.use) + (n.length ? ". Close: " + n.join(", ") : ". Run: list")); }
    if (R.IDX[L.use].cat === "map") { const n = (L.places || []).length; if (!n) return bad(at, 'maps need "places"'); if (L.use === "map/nearby" && !L.street) return bad(at, 'map/nearby needs "street": true'); if (L.street && !L._street) return; }
    if (R.IDX[L.use].cat === "text" && L.text === undefined && !L.lines) return bad(at, 'needs "text" or "lines"');
    if (R.IDX[L.use].p.typo) { const T = R.w.FluxTypo.payload(L.use.slice(5), { lang: "en", tpl: "" }).items.filter((i) => i.k === "t"), n = (L.lines || String(L.text).split(/\n|\|/)).length; if (n !== T.length) return bad(at, L.use + " needs exactly " + T.length + ' "lines", like ' + JSON.stringify(T.map((i) => i.x)) + ", got " + n); }
    try { const x = def(R, L, vars(R, S)), f = R.w.PRV_PARAMS[x.e.cat]; if (f && L.params) { const ks = f(x.e.id, x.P).map((q) => q.k); for (const k in L.params) if (ks.indexOf(k) < 0) bad(at, 'unknown param "' + k + '" for ' + L.use + ". Has: " + ks.join(", ")); } } catch (e) { bad(at, e.message); }
  };
  if (!Array.isArray(S.scenes) || !S.scenes.length) { E.push('"scenes" must be a non-empty list'); return E; }
  if (!size(S)) E.push('"size" is one of ' + Object.keys(SIZES).join(", ") + ' or "WIDTHxHEIGHT" (even numbers, 128-4096)');
  col("ink", S.ink); col("accent", S.accent); (S.palette || []).forEach((c) => col("palette", c)); for (const k in S.fonts || {}) file("fonts." + k, S.fonts[k]);
  if (S.fps !== undefined && !(S.fps >= 10 && S.fps <= 60)) E.push("fps is 10-60");
  const back = (b, at) => { if (typeof b === "string") { if (b !== "none") col(at, b); } else if (b) layer(b, at); }; back(S.bg, "bg");
  S.scenes.forEach((q, i) => {
    const at = "scenes[" + i + "]"; if (!(q.dur > 0 && q.dur <= 600)) bad(at, '"dur" (seconds) is missing'); back(q.bg, at + ".bg");
    if (q.camera && CAMS.indexOf(q.camera) < 0) bad(at, "camera is one of " + CAMS.join(", "));
    if (q.transition) { const t = q.transition.use || q.transition; if (TRANS.indexOf(t) < 0) bad(at, "transition is one of " + TRANS.join(", ")); if (!i) bad(at, "the first scene has nothing to transition from"); }
    (q.layers || []).forEach((L, j) => { layer(L, at + ".layers[" + j + "]"); if (L && L.at >= q.dur) bad(at + ".layers[" + j + "]", '"at" is after the scene ends'); });
  });
  (S.over || []).forEach((L, i) => layer(L, "over[" + i + "]"));
  const A = S.audio || {}; if (A.music) file("audio.music", A.music); if (A.voice) file("audio.voice", A.voice);
  (A.sfx || []).forEach((x, i) => { if (x.src) file("audio.sfx[" + i + "]", x.src); else if (!R.SFX.some((q) => q.id === x.id)) bad("audio.sfx[" + i + "]", "id is one of " + R.SFX.map((q) => q.id).join(", ")); if (!(x.at >= 0)) bad("audio.sfx[" + i + "]", '"at" (seconds) is missing'); });
  if (S.captions !== undefined) CAP.read(S.captions, dir).errors.forEach((m) => bad("captions", m));
  return E;
}
function size(S) { const s = S.size || "16:9"; if (SIZES[s]) return SIZES[s]; const m = /^(\d+)x(\d+)$/.exec(s); return m && +m[1] >= 128 && +m[2] >= 128 && +m[1] <= 4096 && +m[2] <= 4096 && !(m[1] % 2) && !(m[2] % 2) ? [+m[1], +m[2]] : null; }
function vars(R, S) { const pal = S.palette || [], acc = S.accent || pal[0] || "#ACDB3C", back = typeof S.bg === "string" && HEX.test(S.bg) ? S.bg : "#0B0D0D"; const z = size(S) || [16, 9]; return { tall: z[1] > z[0], accent: acc, ink: S.ink || "#FFFFFF", back, lang: S.lang === "tr" ? "tr" : "en", bgColors: pal.length ? pal : [acc, "#3F5A12", back], headFont: (w) => (w >= 850 ? "Display-Black" : w >= 750 ? "Display-ExtraBold" : "Display-Bold") }; }

// ---------------- Timeline ----------------
function timeline(S) {
  let t = 0; const T = S.scenes.map((q, i) => { const tr = q.transition ? { id: q.transition.use || q.transition, dur: Math.min(num(q.transition.dur, 0.6), q.dur * 0.8, S.scenes[i - 1].dur * 0.8) } : null; if (tr) t -= tr.dur; const s = { q, a: t, b: t + q.dur, tr }; t = s.b; return s; });
  return { T, dur: t };
}
async function composer(R, S, dir) {
  const C = R.C, [W, H] = size(S), k0 = Math.min(W, H) / 1080, V = vars(R, S), TL = timeline(S), fps = S.fps || 30, IMG = {}, M = C.createCanvas(8, 8).getContext("2d");
  for (const n in S.fonts || {}) C.GlobalFonts.registerFromPath(path.resolve(dir, S.fonts[n]), n);
  const CL = S.captions !== undefined ? CAP.read(S.captions, dir).lines : null, c0 = num((S.audio || {}).voiceAt, 0);
  const all = S.scenes.reduce((a, q) => a.concat(q.layers || [], typeof q.bg === "object" && q.bg ? [q.bg] : []), (S.over || []).concat(typeof S.bg === "object" && S.bg ? [S.bg] : []));
  for (const L of all) if (L.use === "image") IMG[L.src] = await C.loadImage(path.resolve(dir, L.src));
  const pool = {}, canvas = (n, w, h) => { const c = pool[n + w + "x" + h] || (pool[n + w + "x" + h] = C.createCanvas(w, h)), g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.filter = "none"; g.clearRect(0, 0, w, h); return g; };
  // Headline size and line breaks: wrap to the safe width, shrink only when one word is too wide
  function fit(L) {
    const e = R.IDX[L.use]; if (e.cat !== "text" || e.p.typo) return L;
    const max = (L.width || 0.86) * W, font = String(L.font || "Display-ExtraBold"), m = /^(.*?)-?(Thin|ExtraLight|Light|Regular|Medium|SemiBold|Bold|ExtraBold|Black)?$/.exec(font), wt = { Thin: 100, ExtraLight: 200, Light: 300, Regular: 400, Medium: 500, SemiBold: 600, Bold: 700, ExtraBold: 800, Black: 900 }[m[2]] || 400;
    let sz = num(L.size, Math.min(W, H) === W ? 104 : 120), out; const P = L.params || {}, trk = num(P.trk, 10) / 1000, wd = (s) => { M.font = wt + " " + sz * k0 + 'px "' + m[1] + '", "Text"'; return M.measureText(s).width + s.length * trk * sz * k0; };
    const src = L.lines || String(L.text).split(/\n|\|/), fixed = src.length > 1, words = src.join(" ").split(/\s+/);
    for (let i = 0; i < 40; i++) {
      if (fixed) out = src; else { out = [""]; words.forEach((x) => { const l = out[out.length - 1], y = l ? l + " " + x : x; if (l && wd(y) > max) out.push(x); else out[out.length - 1] = y; }); }
      const wide = Math.max(...out.map(wd)); if (wide <= max && out.length * sz * k0 * 1.2 < H * 0.8) break; sz *= 0.95;
    }
    return Object.assign({}, L, { lines: out, text: undefined, params: Object.assign({ size: Math.round(sz), lh: 112 }, P) });
  }
  const memo = new Map(), get = (L) => { let m = memo.get(L); if (!m) { m = def(R, fit(L), V); memo.set(L, m); } return m; };
  function layer(g, L, t, span) {
    const at = num(L.at, 0), dur = Math.max(0.05, num(L.dur, span - at)), u = t - at; if (u < 0 || u >= dur) return;
    const s = cl(num(L.scale, 1), 0.05, 4), x = num(L.x, 0.5) * W, y = num(L.y, 0.5) * H; let src, w = Math.round(W * s), h = Math.round(H * s), op = "source-over", al = cl(num(L.opacity, 1), 0, 1);
    if (L.use === "image") {
      const im = IMG[L.src], z = (L.fit === "contain" ? Math.min : Math.max)(w / im.width, h / im.height), iw = im.width * z, ih = im.height * z, o = canvas("img", w, h); if (L.radius) { o.beginPath(); o.roundRect(Math.max(0, (w - iw) / 2), Math.max(0, (h - ih) / 2), Math.min(w, iw), Math.min(h, ih), L.radius * k0); o.save(); o.clip(); }
      o.drawImage(im, (w - iw) / 2, (h - ih) / 2, iw, ih); if (L.radius) o.restore(); src = o.canvas; al *= eo(u / 0.5); if (L.exit) al *= eo((dur - u) / 0.4);
    } else {
      const { d, P, e } = get(L), cx = P.cx || {}, sp = /^(text|shape|counter|loc|fx)$/.test(e.cat) ? cl(num(cx.spd, 100), 10, 1000) / 100 : 1, o = canvas("lay", w, h);
      const D = e.cat === "bg" || e.cat === "overlay" || e.cat === "band" ? d.dur : dur * sp, tt = d.loop || e.cat === "overlay" || e.cat === "band" ? (u * sp) % (d.dur || 1) : u * sp;
      if (e.cat === "fx" && tt >= d.dur) return;
      o.save(); d.draw(o, tt, { W: w, H: h, fps, dur: D, P, font: '"Display", "Text"' }); o.restore(); src = o.canvas;
      if (/^(text|shape|counter|loc)$/.test(e.cat)) al *= cl(num(cx.op, 100), 0, 100) / 100;
      if (e.cat === "map") { al *= L.exit ? eo((dur - u) / 0.4) : 1; } if (e.cat === "overlay") op = OPS[String(e.p.bm || "NORMAL").toUpperCase()] || "source-over";
    }
    if (L.blend) op = OPS[String(L.blend).toUpperCase()] || op;
    g.save(); g.globalAlpha = al; g.globalCompositeOperation = op; g.translate(x, y); if (L.rotate) g.rotate(L.rotate * Math.PI / 180); g.drawImage(src, -w / 2, -h / 2); g.restore();
  }
  function back(g, b, t, span) { if (b === undefined || b === null) b = V.back; if (b === "none") return; if (typeof b === "string") { g.fillStyle = b; g.fillRect(0, 0, W, H); } else layer(g, b, t, Math.max(span, 1e4)); }
  function cam(g, id, u, t) {
    const e = eio(u) * 0.5 + u * 0.5; let z = 1, x = 0, y = 0, r = 0; const n = (f, s) => Math.sin(t * f + s) * 0.6 + Math.sin(t * f * 1.73 + s * 2.1) * 0.4;
    if (id === "push_in") z = 1 + 0.1 * e; else if (id === "pull_out") z = 1.1 - 0.1 * e; else if (id === "drift_left") { z = 1.07; x = 0.03 - 0.06 * e; } else if (id === "drift_right") { z = 1.07; x = -0.03 + 0.06 * e; }
    else if (id === "ken_burns") { z = 1.04 + 0.1 * e; x = 0.02 - 0.04 * e; y = 0.012 - 0.024 * e; } else if (id === "handheld") { z = 1.04; x = n(1.9, 1) * 0.007; y = n(2.3, 4) * 0.009; r = n(1.3, 7) * 0.004; }
    else if (id === "impact") { const d = Math.exp(-t * 7); z = 1 + 0.05 * d; x = Math.sin(t * 70) * 0.012 * d; y = Math.cos(t * 83) * 0.014 * d; }
    g.translate(W / 2 + x * W, H / 2 + y * H); g.scale(z, z); g.rotate(r); g.translate(-W / 2, -H / 2);
  }
  // Background fills the frame unmoved; the camera moves the scene content (and an animated background)
  function scene(i, t, n) { const s = TL.T[i], q = s.q, u = t - s.a, g = canvas("sc" + n, W, H), b = q.bg !== undefined ? q.bg : S.bg; if (typeof b !== "object" || !b) back(g, b, u, q.dur); g.save(); if (q.camera) cam(g, q.camera, u / q.dur, u); if (typeof b === "object" && b) { if (q.camera) { g.save(); g.translate(W / 2, H / 2); g.scale(1.06, 1.06); g.translate(-W / 2, -H / 2); } back(g, b, q.bg !== undefined ? u : t, q.dur); if (q.camera) g.restore(); } (q.layers || []).forEach((L) => layer(g, L, u, q.dur)); g.restore(); return g.canvas; }
  // Motion blur along one move (dx, dy in px, z = log scale, r = radians; from -1 to +1): averaging two shifted copies, halving the shift each time, gives 2^n even samples
  const solid = S.bg !== "none" && !S.scenes.some((q) => q.bg === "none");
  function blur(im, dx, dy, z, r) {
    const w = im.width, h = im.height, far = Math.max(Math.hypot(dx, dy), (Math.abs(z) + Math.abs(r)) * Math.hypot(w, h) / 2); let cur = im;
    for (let i = 1, n = Math.min(7, Math.ceil(Math.log2(far + 1))); i <= n; i++) {
      const g = canvas("bl" + (i % 2), w, h), f = Math.pow(0.5, i); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.5;
      for (const j of [-f, f]) { g.save(); g.translate(w / 2 + dx * j, h / 2 + dy * j); g.rotate(r * j); g.scale(Math.exp(z * j), Math.exp(z * j)); g.drawImage(cur, -w / 2, -h / 2); g.restore(); }
      if (solid) { g.globalCompositeOperation = "destination-over"; g.globalAlpha = 1; g.drawImage(im, 0, 0); g.globalCompositeOperation = "source-over"; } cur = g.canvas;
    }
    return cur;
  }
  function trans(g, id, A, B, u, L) {
    const e = eio(u), lo = Math.max(0, u - 0.02), hi = Math.min(1, u + 0.02), v = (eio(hi) - eio(lo)) / (hi - lo) / 14; let m;
    if (id === "fade") { g.drawImage(A, 0, 0); g.globalAlpha = u; g.drawImage(B, 0, 0); g.globalAlpha = 1; }
    else if ((m = /^(whip|blur_slide)_(left|right|up|down)$/.exec(id))) {
      const sx = { left: -1, right: 1 }[m[2]] || 0, sy = { up: -1, down: 1 }[m[2]] || 0, bl = m[1] === "whip" ? 1 : 2;
      const p = canvas("pan", sx ? W * 2 : W, sy ? H * 2 : H); p.drawImage(A, sx > 0 ? W : 0, sy > 0 ? H : 0); p.drawImage(B, sx < 0 ? W : 0, sy < 0 ? H : 0);
      g.drawImage(blur(p.canvas, sx * v * bl * W, sy * v * bl * H, 0, 0), sx < 0 ? -e * W : sx > 0 ? (e - 1) * W : 0, sy < 0 ? -e * H : sy > 0 ? (e - 1) * H : 0);
    } else if (id === "zoom" || id === "whip_zoom" || id === "blur_punch" || id === "spin") {
      const sp = id === "spin" ? 0.9 : id === "whip_zoom" ? 0.35 : 0, pw = id === "blur_punch" ? 0.5 : 1.6, a = u < 0.5, k = a ? 1 : 0.6, x = (j) => (a ? ei(u * 2 + j) : 1 - eo(u * 2 - 1 + j)), Z = (j) => 1 + pw * k * x(j), R0 = (j) => (a ? 1 : -1) * sp * k * x(j);
      const im = blur(a ? A : B, 0, 0, Math.log(Z(0.07) / Z(-0.07)) / 2, (R0(0.07) - R0(-0.07)) / 2); if (solid) g.drawImage(im, 0, 0);
      g.save(); g.translate(W / 2, H / 2); g.rotate(R0(0)); g.scale(Z(0), Z(0)); g.drawImage(im, -W / 2, -H / 2); g.restore();
    } else {
      g.drawImage(A, 0, 0); g.save(); g.beginPath();
      if (id === "wipe_left") g.rect(Math.round(W * (1 - e)), 0, W, H); else if (id === "wipe_right") g.rect(0, 0, Math.round(W * e), H);
      else if (id === "clock_wipe") { g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, W + H, -Math.PI / 2, -Math.PI / 2 + Math.max(1e-4, e) * Math.PI * 2); g.closePath(); }
      else { const n = W > H ? 10 : 8; for (let i = 0; i < n; i++) { const x = Math.round(i * W / n); g.rect(x, 0, Math.round((Math.round((i + 1) * W / n) - x) * eio(cl(u * 1.5 - i / n * 0.5, 0, 1))), H); } }
      g.clip(); g.clearRect(0, 0, W, H); g.drawImage(B, 0, 0); g.restore();
    }
  }
  function frame(t) {
    t = cl(t, 0, TL.dur - 1e-6); let i = TL.T.length - 1; while (i > 0 && t < TL.T[i].a) i--;
    const s = TL.T[i], g = canvas("out", W, H);
    if (s.tr && t < s.a + s.tr.dur) trans(g, s.tr.id, scene(i - 1, t, 0), scene(i, t, 1), (t - s.a) / s.tr.dur); else g.drawImage(scene(i, t, 0), 0, 0);
    (S.over || []).forEach((L) => layer(g, L, t, TL.dur)); if (CL) CAP.draw(g, W, H, CAP.at(CL, t - c0)); return g.canvas;
  }
  return { W, H, fps, dur: TL.dur, N: Math.max(1, Math.round(TL.dur * fps)), frame, TL };
}
module.exports = { runtime, check, composer, payload, vars, CATS, CAMS, TRANS, MAPS, SIZES, size };
