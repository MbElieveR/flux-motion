/* Street-level maps: finds addresses, downloads OpenStreetMap data and works out the way along the roads.
 * Runs before the spec check. Everything it downloads is kept in the cache folder, so a second run needs no network. */
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), crypto = require("crypto"), D = require("./deps.js");
const UA = "flux-motion/0.2 (street map scenes)", DAY = 864e5, MAXKM = 25;
const OVP = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), num = (v) => typeof v === "number" && isFinite(v);

// ---------------- Network and cache ----------------
// curl first: it follows the computer's proxy settings, which Node's fetch does not
function curl(url, body, sec) {
  return new Promise((res, rej) => {
    const p = cp.spawn("curl", ["-sS", "-L", "--connect-timeout", "8", "--max-time", String(sec), "-A", UA, "-w", "\n%{http_code}"].concat(body ? ["--data-binary", "@-"] : [], [url]), { stdio: ["pipe", "pipe", "pipe"], windowsHide: true }), out = [], er = [];
    p.stdout.on("data", (d) => out.push(d)); p.stderr.on("data", (d) => er.push(d)); p.stdin.on("error", () => { }); p.on("error", rej);
    p.on("close", (k) => { const s = Buffer.concat(out).toString("utf8"), i = s.lastIndexOf("\n"); if (k) return rej(new Error(Buffer.concat(er).toString("utf8").trim() || "curl " + k)); res({ status: +s.slice(i + 1), text: s.slice(0, i) }); });
    p.stdin.end(body || "");
  });
}
async function web(url, body, sec) {
  try { return await curl(url, body, sec); } catch (e) { if (e.code !== "ENOENT") throw e; }
  const r = await fetch(url, { method: body ? "POST" : "GET", body, headers: Object.assign({ "User-Agent": UA }, body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}), signal: AbortSignal.timeout(sec * 1000) }); return { status: r.status, text: await r.text() };
}
const net = { web, wait: 1050, patience: 9000, dir: path.join(D.DIR, "osm") }, last = {};
async function get(url, body, sec) { const h = new URL(url).hostname, w = (last[h] || 0) + net.wait - Date.now(); if (w > 0) await sleep(w); last[h] = Date.now(); return net.web(url, body, sec); } // at most one request a second
const file = (k) => path.join(net.dir, crypto.createHash("sha1").update(k).digest("hex") + ".json");
function load(k, days) { try { const f = file(k); if (days && Date.now() - fs.statSync(f).mtimeMs > days * DAY) return null; return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } }
function save(k, v) { const f = file(k), t = f + "." + process.pid; try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(t, JSON.stringify(v)); fs.renameSync(t, f); } catch (e) { } return v; }

// the server that answered last goes first; when one is silent for net.patience, the next one is asked as well
async function overpass(q) {
  const k = "ovp|" + q, hit = load(k, 30); if (hit) return hit; const why = [];
  const ask = async (u, sec) => {
    try {
      const r = await get(u, "data=" + encodeURIComponent(q), sec), J = r.status === 200 && r.text.charAt(0) === "{" ? JSON.parse(r.text) : null;
      if (J && Array.isArray(J.elements) && !/runtime error/i.test(J.remark || "")) { save("ovp-good", u); return { elements: J.elements }; }
      why.push(new URL(u).hostname + ": " + (J ? "area too big or busy" : "HTTP " + r.status));
    } catch (e) { why.push(new URL(u).hostname + ": " + String(e.message).split("\n")[0]); } return null;
  };
  for (let round = 0; round < 2; round++) {
    const good = load("ovp-good"), L = OVP.slice().sort((a, b) => (b === good) - (a === good)), run = []; let got = null;
    for (const u of L) { const p = ask(u, round ? 60 : 45).then((r) => { got = got || r; }); run.push(p); await Promise.race([p, sleep(net.patience)]); if (got) return save(k, got); }
    await Promise.race([Promise.all(run), new Promise((r) => { run.forEach((p) => p.then(() => { if (got) r(); })); })]); if (got) return save(k, got);
    if (!round) await sleep(net.wait * 2);
  }
  const old = load(k); if (old) return old;
  throw new Error("no OpenStreetMap server answered. One of these hosts must be reachable:\n    " + why.slice(-OVP.length).join("\n    "));
}
// place search: Nominatim, then Photon
async function find(R, q, lang) {
  const k = "geo|" + lang + "|" + q.trim().toLowerCase(), hit = load(k, 30); if (hit) return hit; const FS = R.w.FluxStreet, why = [], e = encodeURIComponent(q.trim()); let ok = false;
  for (const [u, f] of [["https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&extratags=1&limit=6&accept-language=" + lang + "&q=" + e, "fromNominatim"], ["https://photon.komoot.io/api/?limit=6&q=" + e, "fromPhoton"]]) {
    try { const r = await get(u, null, 20); if (r.status !== 200) throw new Error("HTTP " + r.status); const L = JSON.parse(JSON.stringify(FS[f](JSON.parse(r.text), lang))); ok = true; if (L.length) return save(k, L); } catch (x) { why.push(new URL(u).hostname + ": " + String(x.message).split("\n")[0]); }
  }
  if (!ok) throw new Error("the place search did not answer. One of these hosts must be reachable:\n    " + why.join("\n    ")); return [];
}

// ---------------- Way along the roads ----------------
const SPD = { motorway: 90, trunk: 70, primary: 45, secondary: 40, tertiary: 32, unclassified: 25, residential: 22, living_street: 10, service: 12 }, FOOT = ["footway", "path", "steps", "pedestrian", "track", "cycleway"];
const hav = (a, b) => { const r = Math.PI / 180, s = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742017.6 * Math.asin(Math.sqrt(s)); };
function wayQuery(a, b, walk) {
  const d = hav(a, b), m = Math.max(700, d * 0.35), la = m / 111195, lo = la / Math.cos(a[0] * Math.PI / 180), n = (v) => v.toFixed(5), box = [Math.min(a[0], b[0]) - la, Math.min(a[1], b[1]) - lo, Math.max(a[0], b[0]) + la, Math.max(a[1], b[1]) + lo].map(n).join(",");
  const big = "motorway|trunk|primary|secondary|tertiary", sm = "unclassified|residential|living_street|service" + (walk ? "|" + FOOT.join("|") : ""), rx = (s) => `way["highway"~"^(${s})(_link)?$"]`;
  return "[out:json][timeout:40];(" + (d < 6000 ? rx(big + "|" + sm) + `(${box});` : rx(big + "|unclassified") + `(${box});` + [a, b].map((p) => rx(sm) + `(around:1500,${n(p[0])},${n(p[1])});`).join("")) + ");out geom qt;";
}
class Heap { constructor() { this.a = []; } get size() { return this.a.length; }
  push(k, v) { const a = this.a; let i = a.push([k, v]) - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, r = a[0], x = a.pop(); if (a.length) { a[0] = x; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c; } } return r; } }
// fastest way (one-way streets are respected by car); returns { p: [[lat, lon]], m: metres } or null
function route(els, A, B, walk) {
  const N = [], id = new Map(), G = [], at = (p) => { const k = p.lat + "," + p.lon; let i = id.get(k); if (i === undefined) { i = N.push([p.lat, p.lon]) - 1; id.set(k, i); G.push([]); } return i; };
  const start = new Set();
  for (const w of els) {
    const t = w.tags || {}, h = String(t.highway || "").replace(/_link$/, ""), foot = FOOT.indexOf(h) >= 0; if (!w.geometry || !(SPD[h] || (walk && foot))) continue;
    if (walk ? /^(motorway|trunk)$/.test(h) || /^(no|private)$/.test(t.foot || "") : /^(no|private)$/.test(t.motor_vehicle || t.vehicle || "")) continue; if (/^(no|private)$/.test(t.access || "") && !(walk && /^(yes|designated|permissive)$/.test(t.foot || ""))) continue;
    const v = (walk ? (h === "steps" ? 2.5 : 4.8) : SPD[h] * (/_link$/.test(t.highway) ? 0.8 : 1)) / 3.6, one = !walk && (/^(yes|1|true)$/.test(t.oneway || "") || /^(roundabout|circular)$/.test(t.junction || "") || (h === "motorway" && t.oneway !== "no")), rev = !walk && t.oneway === "-1";
    let a = -1; for (const p of w.geometry) { if (!p) { a = -1; continue; } const b = at(p); if (a >= 0 && a !== b) { const d = hav(N[a], N[b]); if (!rev) G[a].push([b, d, d / v]); if (!one) G[b].push([a, d, d / v]); } if (!/^(motorway|trunk)$/.test(h)) start.add(b); a = b; }
  }
  // the ends join any road node close by; the gap counts as slow walking
  const ends = (p) => { const L = [...start].map((i) => [i, hav(p, N[i])]).sort((x, y) => x[1] - y[1]).slice(0, 40); return L.length && L[0][1] < 600 ? L.filter((x) => x[1] <= L[0][1] + 60) : []; };
  const S = ends(A), T = new Map(ends(B)); if (!S.length || !T.size) return null;
  const dist = new Float64Array(N.length + 1).fill(Infinity), from = new Int32Array(N.length + 1).fill(-1), len = new Float64Array(N.length + 1), H = new Heap(), E = N.length, gap = (d) => d / 1.2;
  for (const [i, d] of S) if (gap(d) < dist[i]) { dist[i] = gap(d); len[i] = d; H.push(dist[i], i); }
  while (H.size) {
    const [c, u] = H.pop(); if (u === E) break; if (c > dist[u]) continue;
    if (T.has(u)) { const d = T.get(u), x = c + gap(d); if (x < dist[E]) { dist[E] = x; from[E] = u; len[E] = len[u] + d; H.push(x, E); } }
    for (const [v, d, s] of G[u]) if (c + s < dist[v]) { dist[v] = c + s; from[v] = u; len[v] = len[u] + d; H.push(dist[v], v); }
  }
  if (from[E] < 0) return null; const p = []; for (let i = from[E]; i >= 0; i = from[i]) p.push(N[i]); const q = p.reverse(), d = q.length > 1 ? hav(A, q[0]) + hav(q[q.length - 1], B) : 0; return { p: q, m: len[E] - (walk ? 0 : d) }; // by car, the steps to the door do not count
}

// ---------------- Spec -> data ----------------
const isStreet = (L) => !!(L && typeof L === "object" && L.street === true && /^map\//.test(L.use || ""));
function layers(S) { const o = []; (Array.isArray(S.scenes) ? S.scenes : []).forEach((q, i) => ((q && q.layers) || []).forEach((L, j) => { if (isStreet(L)) o.push([L, "scenes[" + i + "].layers[" + j + "]"]); })); return o; }
const km = (m, u) => (u === "mi" ? (m / 1609.344).toFixed(1) + " mi" : m < 995 ? Math.round(m / 10) * 10 + " m" : (m / 1000).toFixed(1) + " km");
// asp: width / height. Returns { errors, notes }; each street layer gets a hidden _street = { locs, osm, way, fit, ready }
async function prepare(R, S, asp) {
  const errors = [], notes = [], W = R.w, FM = W.FMAP, FS = W.FluxStreet, lang = S.lang === "tr" ? "tr" : "en", todo = [];
  for (const [L, at] of layers(S)) {
    const bad = (m) => errors.push(at + ": " + m), id = L.use.slice(4);
    try {
      if (id === "country") { bad("map/country has no street level. Use globe, pin, route or fly"); continue; }
      const P = Array.isArray(L.places) ? L.places : [], locs = []; if (!P.length || (/route|fly/.test(id) && P.length < 2)) continue; // the normal check reports it
      if (L.mode !== undefined && ["car", "walk", "straight"].indexOf(L.mode) < 0) { bad('"mode" is car, walk or straight'); continue; }
      for (const q of P) {
        const o = q && typeof q === "object" ? q : null; let r;
        if (o && num(o.lat) && num(o.lon)) r = { n: o.name || "", lat: o.lat, lon: o.lon };
        else {
          const t = o ? o.find || o.address || o.name : q, F = typeof t === "string" && t.trim() ? await find(R, t, lang) : []; if (!F.length) throw new Error("place not found: " + JSON.stringify(t || q) + '. Try other words with: find "..."');
          r = Object.assign({}, F[0], o && o.name ? { n: o.name } : {}); notes.push(`${JSON.stringify(t)} -> ${F[0].n}, ${F[0].sub} (${F[0].lat.toFixed(5)}, ${F[0].lon.toFixed(5)})`);
        }
        const l = Object.assign(W.FluxMaps.placeLoc(Object.assign({ k: "", v: "", type: "", sub: "" }, r), lang), { k: "place", lvl: "street", bb: null, zb: null, tr: r.n, en: r.n, id: "p" + locs.length }); if (o && o.icon) { if (!FM.GLYPH[o.icon]) throw new Error("icon is one of " + Object.keys(FM.GLYPH).join(", ")); l.kind = o.icon; } locs.push(l);
      }
      const use = id === "globe" ? locs.slice(0, 1) : locs; for (let i = 0; i < use.length; i++) for (let j = 0; j < i; j++) if (hav([use[i].lat, use[i].lon], [use[j].lat, use[j].lon]) > MAXKM * 1000) throw new Error(`street maps work up to ${MAXKM} km between places. Remove "street" for longer distances`);
      const st = { locs, max: 90000, k: asp < 1 ? 1.5 : 1.25, pad: id === "route" ? 1.12 : 1 };
      if (id === "route") {
        const mode = L.mode || "car", way = []; let sum = 0, air = 0;
        for (let i = 1; i < locs.length; i++) {
          const a = [locs[i - 1].lat, locs[i - 1].lon], b = [locs[i].lat, locs[i].lon], d = hav(a, b); air += d; if (mode === "straight") continue;
          const w = route((await overpass(wayQuery(a, b, mode === "walk"))).elements, a, b, mode === "walk"); if (!w) throw new Error(`no way found from ${locs[i - 1].tr} to ${locs[i].tr}. Use "mode":"straight", or move a point closer to a road`); way.push(w); sum += w.m;
        }
        if (way.length) { st.way = way; st.fit = [].concat(...way.map((w) => w.p)); }
        notes.push(`${at} ${locs.map((l) => l.tr).join(" -> ")}: ` + (mode === "straight" ? "" : km(sum, L.unit) + (mode === "car" ? " by car" : " on foot") + (way.length > 1 ? " (" + way.map((w) => km(w.m, L.unit)).join(" + ") + ")" : "") + ", ") + km(air, L.unit) + " in a straight line");
      }
      // globe and fly look past the final frame, so they need a larger area
      const v = FS.sceneView(use, 1000, asp, st), r0 = Math.min(v.hx, v.hy), e = /globe|fly/.test(id) ? FS.extOf(r0) * 1.03 : 1.03; todo.push({ L, st, at, v: { lat: v.lat, lon: v.lon, hx: Math.round(v.hx * e), hy: Math.round(v.hy * e), r0: r0 > 2600 && r0 <= 3500 ? 2600 : r0 } }); // small streets up to 3.5 km
    } catch (e) { bad(e.message); }
  }
  // big areas first; smaller ones inside reuse them, so a cut between two scenes keeps the same map
  const have = [], lay = Object.assign({}, FM.osmDef());
  for (const q of todo.slice().sort((a, b) => b.v.hx * b.v.hy - a.v.hx * a.v.hy)) {
    try {
      let c = have.find((h) => { const d = FM.ll2m(q.v.lat, q.v.lon, h.box.lat, h.box.lon); return h.res === (q.v.r0 <= 2600) && Math.abs(d[0]) + q.v.hx <= h.box.hx && Math.abs(d[1]) + q.v.hy <= h.box.hy; });
      if (!c) {
        const p = FS.plan(q.v, lay), k = "map3|" + p.qs.join("|"); let P = load(k, 30);
        if (!P) { let els = []; for (const s of p.qs) els = els.concat((await overpass(s)).elements); P = save(k, JSON.parse(JSON.stringify(FM.osmPack(FM.osmParse({ elements: els }, p.box.lon, p.box.lat, p.box.hx, p.box.hy))))); }
        c = { box: p.box, res: p.res, U: FM.osmUnpack(P, 40000), toJSON: () => k }; have.push(c);
      }
      q.st.osm = c;
    } catch (e) { errors.push(q.at + ": " + e.message); }
  }
  todo.forEach((q, i) => { q.st.ready = i > 0 && !/globe|fly/.test(q.L.use); Object.defineProperty(q.L, "_street", { value: q.st, enumerable: false, configurable: true, writable: true }); });
  return { errors, notes };
}
module.exports = { prepare, find, route, layers, net };
