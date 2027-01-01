/* Street-level maps: finds the address, downloads OpenStreetMap data and looks up what is around it.
 * Runs before the spec check. Everything it downloads is kept in the cache folder, so a second run needs no network. */
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), crypto = require("crypto"), D = require("./deps.js"), PANEL = require("./panel.js"), NEAR = require("./nearby.js");
const UA = "flux-motion/0.3 (street map scenes)", DAY = 864e5;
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

// ---------------- Places around the project ----------------
const hav = (a, b) => { const r = Math.PI / 180, s = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742017.6 * Math.asin(Math.sqrt(s)); };
const re = (r, k) => (t) => r.test(t[k] || "");
const KIND = {
  rail: { q: ['nwr["railway"~"^(station|halt|tram_stop)$"]', 'nwr["public_transport"="station"]["bus"!="yes"]'], is: (t) => /^(station|halt|tram_stop)$/.test(t.railway || "") || (t.public_transport === "station" && t.bus !== "yes" && !/bus|ferry/.test(t.amenity || "")) },
  uni: { q: ['nwr["amenity"~"^(university|college)$"]'], is: re(/^(university|college)$/, "amenity") }, school: { q: ['nwr["amenity"="school"]'], is: re(/^school$/, "amenity") },
  hosp: { q: ['nwr["amenity"="hospital"]'], is: re(/^hospital$/, "amenity") }, mall: { q: ['nwr["shop"="mall"]'], is: re(/^mall$/, "shop") },
  bus: { q: ['node["highway"="bus_stop"]'], is: re(/^bus_stop$/, "highway") }, road: { q: ['way["highway"~"^(motorway|trunk)$"]'], is: re(/^(motorway|trunk)$/, "highway") }
}, SHOW = ["rail", "hosp", "uni", "road"], MAXN = 6;
function aroundQuery(p, show, m) { const at = (r) => `(around:${r},${p[0].toFixed(5)},${p[1].toFixed(5)})`; const g = (L, out) => { const x = [].concat(...L.map((k) => KIND[k].q.map((q) => q + at(k === "bus" ? Math.min(m, 1500) : m) + ";"))).join(""); return x ? `(${x});${out}` : ""; }; return "[out:json][timeout:40];" + g(show.filter((k) => k !== "road"), "out tags center qt;") + g(show.filter((k) => k === "road"), "out tags geom qt;"); }
// the road's point closest to the project
function roads(els, p) {
  const B = {}; for (const w of els) { const t = w.tags || {}, n = [t.ref, t.name].filter(Boolean).join(" "), key = t.ref || t.name; if (!key || !w.geometry) continue; for (let i = 1; i < w.geometry.length; i++) { const a = w.geometry[i - 1], b = w.geometry[i]; if (!a || !b) continue; const c = Math.cos(p[0] * Math.PI / 180), ax = (a.lon - p[1]) * c, ay = a.lat - p[0], dx = (b.lon - a.lon) * c, dy = b.lat - a.lat, l = dx * dx + dy * dy, u = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0, q = [a.lat + dy * u, a.lon + (b.lon - a.lon) * u], d = hav(p, q); if (!B[key] || d < B[key].d) B[key] = { n, kind: "road", top: (t.highway === "motorway" ? 2 : 0) + (/^O-?\d/.test(t.ref || "") ? 1 : 0), lat: q[0], lon: q[1], d }; } }
  return Object.values(B).sort((a, b) => b.top - a.top || a.d - b.d); // a motorway comes before other main roads
}
// returns { kind: [nearest first] }
function around(R, els, p, show, lang, far) {
  const o = {}, has = (n, w) => n.toLocaleLowerCase("tr").indexOf(w.toLocaleLowerCase("tr")) >= 0;
  for (const k of show) {
    const E = els.filter((e) => e.tags && KIND[k].is(e.tags)); if (k === "road") { o[k] = roads(E, p).filter((x) => x.d <= far); continue; }
    // "Çiğli" says little on a map, "Çiğli İZBAN" does
    const L = k !== "rail" ? E : E.map((e) => { const t = e.tags, N = (t.network || "") + " " + (t.operator || ""), w = /izban/i.test(N) ? "İZBAN" : /marmaray/i.test(N) ? "Marmaray" : /tram/.test(t.railway + t.station) || t.tram === "yes" ? (lang === "tr" ? "Tramvay" : "Tram") : t.station === "subway" ? "Metro" : lang === "tr" ? "İstasyonu" : "Station"; return t.name && !has(t.name, w) && !/istasyon|gar[ıi]?$|station|metro|tram/i.test(t.name) ? Object.assign({}, e, { tags: Object.assign({}, t, { name: t.name + " " + w, "name:en": t["name:en"] ? t["name:en"] + " " + w : undefined }) }) : e; });
    o[k] = R.w.FluxStreet.nbRank(L.filter((e) => e.tags.name), p[0], p[1], k, lang, 5).filter((x) => x.d <= far);
  }
  return o;
}

// ---------------- Spec -> data ----------------
const isStreet = (L) => !!(L && typeof L === "object" && L.street === true && /^map\//.test(L.use || ""));
function layers(S) { const o = []; (Array.isArray(S.scenes) ? S.scenes : []).forEach((q, i) => ((q && q.layers) || []).forEach((L, j) => { if (isStreet(L)) o.push([L, "scenes[" + i + "].layers[" + j + "]"]); })); return o; }
const km = (m, u) => (u === "mi" ? (m / 1609.344).toFixed(1) + " mi" : m < 995 ? Math.round(m / 10) * 10 + " m" : (m / 1000).toFixed(1) + " km");
// asp: width / height. Returns { errors, notes }; each street layer gets a hidden _street = { locs, osm, pad, k, ready }
async function prepare(R, S, asp) {
  const errors = [], notes = [], W = R.w, FM = W.FMAP, FS = W.FluxStreet, lang = S.lang === "tr" ? "tr" : "en", todo = []; let home = null;
  for (const [L, at] of layers(S)) {
    const bad = (m) => errors.push(at + ": " + m), id = L.use.slice(4);
    try {
      if (!R.IDX[L.use] || PANEL.fields(L).length || PANEL.many(L)) continue; // the normal check reports it
      if (id === "country") { bad("map/country has no street level. Use globe, pin or nearby"); continue; }
      const q = (Array.isArray(L.places) ? L.places : [])[0], o = q && typeof q === "object" ? q : null; let r; if (!q) continue;
      if (o && num(o.lat) && num(o.lon)) r = { n: o.name || "", lat: o.lat, lon: o.lon };
      else {
        const t = o ? o.find || o.address || o.name : q, F = typeof t === "string" && t.trim() ? await find(R, t, lang) : []; if (!F.length) throw new Error("place not found: " + JSON.stringify(t || q) + '. Try other words with: find "..."');
        r = Object.assign({}, F[0], o && o.name ? { n: o.name } : {}); notes.push(`${JSON.stringify(t)} -> ${F[0].n}, ${F[0].sub} (${F[0].lat.toFixed(5)}, ${F[0].lon.toFixed(5)})`);
      }
      const mk = (x, i) => Object.assign(W.FluxMaps.placeLoc(Object.assign({ k: "", v: "", type: "", sub: "" }, x), lang), { k: "place", lvl: "street", bb: null, zb: null, tr: x.n, en: x.n, id: "p" + i }), main = mk(r, 0), p = [main.lat, main.lon], locs = [main];
      if (o && o.icon) { if (!FM.GLYPH[o.icon]) throw new Error("icon is one of " + Object.keys(FM.GLYPH).join(", ")); main.kind = o.icon; } else main.kind = "gen";
      if (home && hav(home, p) > 300) throw new Error("one video shows one project. " + PANEL.SAY("A second location")); home = home || p;
      if (id === "nearby") {
        const show = L.show === undefined ? SHOW : L.show, each = L.each === undefined ? 1 : L.each, far = (L.within === undefined ? 5 : L.within) * 1000;
        if (!Array.isArray(show) || !show.length || show.some((k) => !KIND[k])) throw new Error('"show" is a list of ' + Object.keys(KIND).join(", "));
        if (each !== 1 && each !== 2) throw new Error('"each" is 1 or 2'); if (!(far >= 300 && far <= 10000)) throw new Error('"within" is 0.3 to 10 (km)');
        const NM = L.names || {}, call = (s) => { const k = Object.keys(NM).find((q) => s.toLocaleLowerCase("tr").indexOf(q.toLocaleLowerCase("tr")) >= 0); return k ? String(NM[k]) : s; };
        const skip = [].concat(L.skip || []).map((x) => String(x).toLocaleLowerCase("tr")), G = around(R, (await overpass(aroundQuery(p, show, Math.round(far)))).elements, p, show, lang, far); let n = 0; const near = [];
        for (const k of show) {
          const A = G[k].filter((x) => skip.every((w) => x.n.toLocaleLowerCase("tr").indexOf(w) < 0)), use = A.slice(0, Math.min(each, MAXN - n)); n += use.length;
          notes.push(`${at} ${k}: ` + (use.length ? use.map((x) => `${x.n}, ${km(x.d, L.unit)}`).join("; ") : "none within " + km(far, L.unit)) + (A.length > use.length ? "   (next: " + A.slice(use.length, use.length + 3).map((x) => `${x.n}, ${km(x.d, L.unit)}`).join("; ") + ")" : ""));
          for (const x of use) near.push(Object.assign(mk(Object.assign({}, x, { n: call(x.n) }), locs.length), { kind: x.kind, d: x.d }));
        }
        near.sort((a, b) => a.d - b.d).forEach((x) => locs.push(x)); const long = near.filter((x) => x.tr.length > (asp < 1.2 ? 40 : 27)).map((x) => x.tr); if (long.length) notes.push(at + ' long, will be cut: ' + long.join("; ") + '. Shorten with "names"');
        if (!n) throw new Error('nothing found around the place. Raise "within", or change "show"'); notes.push(at + " distances are straight lines");
      }
      const st = { locs, max: 90000, k: asp < 1 ? 1.5 : 1.25, pad: 1 }; if (id === "nearby") st.near = NEAR.view(FM, locs, asp); const use = st.near ? [st.near.c] : locs, R0 = st.near ? st.near.R : 1000;
      // the globe looks past the final frame, so it needs a larger area
      const v = FS.sceneView(use, R0, asp, st), r0 = Math.min(v.hx, v.hy), e = id === "globe" ? FS.extOf(r0) * 1.03 : 1.03; todo.push({ L, st, at, v: { lat: v.lat, lon: v.lon, hx: Math.round(v.hx * e), hy: Math.round(v.hy * e), r0: r0 > 2600 && r0 <= 3500 ? 2600 : r0 } }); // small streets up to 3.5 km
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
  todo.forEach((q, i) => { q.st.ready = i > 0 && q.L.use !== "map/globe"; Object.defineProperty(q.L, "_street", { value: q.st, enumerable: false, configurable: true, writable: true }); });
  return { errors, notes };
}
module.exports = { prepare, find, around, aroundQuery, layers, net, KIND };
