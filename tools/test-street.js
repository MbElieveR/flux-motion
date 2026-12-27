// Street maps without a network: a made-up town answers the searches. Run by tools/test.js, or alone: node tools/test-street.js
const fs = require("fs"), os = require("os"), path = require("path"), E = path.join(__dirname, "../plugins/flux-motion/engine/"), Z = require(E + "street.js");
const LA = 41, LO = 29, D = 0.002, way = (id, tags, g) => ({ type: "way", id, tags, geometry: g.map((q) => ({ lat: q[0], lon: q[1] })) }), pt = (i, j) => [LA + i * D, LO + j * D], line = (n, f) => Array.from({ length: n }, (_, k) => f(k));
const TOWN = []; for (let i = 0; i <= 16; i++) { TOWN.push(way(100 + i, { highway: i % 8 ? "residential" : "primary", name: "Cadde " + i }, line(17, (k) => pt(i, k))), way(200 + i, { highway: "residential" }, line(17, (k) => pt(k, i)))); }
TOWN.push(way(300, { leisure: "park" }, [pt(3, 3), pt(3, 5), pt(5, 5), pt(5, 3), pt(3, 3)]));
module.exports = async (X, R, T, px, diff) => {
  const keep = Object.assign({}, Z.net), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "flux-street-")); let calls = 0, down = false;
  Object.assign(Z.net, { wait: 0, patience: 50, dir: tmp, web: async (u) => { calls++; if (down) throw new Error("no network"); if (/nominatim/.test(u)) return { status: 200, text: /nowhere/.test(u) ? "[]" : JSON.stringify([{ name: "Fırın", lat: "41.004", lon: "29.004", category: "shop", type: "bakery", osm_type: "node", osm_id: 1, address: { road: "Cadde 2", country: "Türkiye" } }]) }; if (/photon/.test(u)) return { status: 200, text: '{"features":[]}' }; return /private\.coffee/.test(u) ? { status: 200, text: JSON.stringify({ elements: TOWN }) } : { status: 504, text: "" }; } });
  try {
    const A = { name: "A", lat: LA + 2 * D, lon: LO + 2 * D }, B = { name: "B", lat: LA + 12 * D, lon: LO + 10 * D, icon: "train" }, S = (L, o) => Object.assign({ size: "270x480", lang: "tr", scenes: [].concat(L).map((l) => ({ dur: 7, layers: [Object.assign({ street: true }, l)] })) }, o);
    const go = async (s) => { const Q = await Z.prepare(R, s, 270 / 480); return { e: Q.errors.concat(X.check(R, s, ".")), n: Q.notes }; };
    // the shortest way on a grid = sum of both sides
    const k = 111195, want = 10 * D * k + 8 * D * k * Math.cos((LA + 7 * D) * Math.PI / 180), w = Z.route(TOWN, [A.lat, A.lon], [B.lat, B.lon]); T("way length " + (w && w.m) + " / " + want, w && Math.abs(w.m - want) < want * 0.01);
    const one = [way(1, { highway: "residential", oneway: "yes" }, [pt(0, 0), pt(0, 1)]), way(2, { highway: "residential" }, [pt(0, 1), pt(1, 1), pt(1, 0), pt(0, 0)])], f = Z.route(one, pt(0, 0), pt(0, 1)), b = Z.route(one, pt(0, 1), pt(0, 0)), bw = Z.route(one, pt(0, 1), pt(0, 0), true);
    T("one-way street", f.m < b.m / 2 && bw.m < b.m / 2); T("no road", Z.route([], pt(0, 0), pt(1, 1)) === null);
    T("private road", Z.route([way(1, { highway: "residential", access: "private" }, [pt(0, 0), pt(0, 1)])], pt(0, 0), pt(0, 1)) === null);
    for (const L of [{ use: "map/globe", places: [A] }, { use: "map/pin", places: [A, B] }, { use: "map/route", places: [A, B] }, { use: "map/route", mode: "walk", places: [A, B, { name: "C", lat: A.lat, lon: B.lon }] }, { use: "map/route", mode: "straight", places: [A, B] }, { use: "map/fly", places: ["bakery", B] }]) {
      const id = L.use + " " + (L.mode || ""), s = S(L), q = await go(s); T(id + " check " + q.e, !q.e.length); if (q.e.length) continue;
      const c = await X.composer(R, s, "."), c2 = await X.composer(R, s, "."), a = px(c.frame(6.5)).slice(); px(c2.frame(1)); T(id + " repeatable", diff(a, px(c2.frame(6.5))) === 0); T(id + " moves", diff(a, px(c.frame(2))) > 500);
      const s2 = S(Object.assign({}, L, { street: undefined, mode: undefined, places: [A, B] })), c3 = await X.composer(R, s2, "."); T(id + " differs from the country map", diff(a, px(c3.frame(6.5))) > 2000);
      if (L.mode === undefined && /route/.test(id)) T("note " + q.n, /3\.6 km by car, 2\.6 km in a straight line/.test(q.n.join()));
    }
    const n0 = calls, s = S([{ use: "map/globe", places: [A] }, { use: "map/route", places: [A, B] }]), q = await go(s), L = Z.layers(s).map((x) => x[0]._street); T("second run needs no network", calls - n0 <= 6); T("scenes share one map " + q.e, L[0].osm === L[1].osm && L[1].ready && !L[0].ready);
    const n1 = calls; down = true; T("cached", !(await go(S([{ use: "map/globe", places: [A] }, { use: "map/route", places: [A, B] }]))).e.length && calls === n1);
    const err = async (l, re) => { const r = await go(S(l)); T(re + " in " + r.e, r.e.length === 1 && re.test(r.e[0])); };
    await err({ use: "map/pin", places: [{ name: "far", lat: 10, lon: 10 }] }, /no OpenStreetMap server answered[\s\S]*overpass-api\.de/); down = false;
    await err({ use: "map/route", places: [A, { name: "X", lat: 42, lon: 29 }] }, /up to 25 km/); await err({ use: "map/pin", places: ["nowhere"] }, /place not found/); await err({ use: "map/country", places: [A] }, /no street level/); await err({ use: "map/route", mode: "bike", places: [A, B] }, /car, walk or straight/); await err({ use: "map/route", places: [A] }, /at least 2/); await err({ use: "map/pin", places: [Object.assign({}, A, { icon: "zz" })] }, /icon is one of/);
    T("mode without street", /needs "street"/.test(X.check(R, { scenes: [{ dur: 3, layers: [{ use: "map/route", mode: "car", places: ["Paris", "Lyon"] }] }] }, ".").join()));
  } finally { Object.assign(Z.net, keep); fs.rmSync(tmp, { recursive: true, force: true }); }
};
if (require.main === module) (async () => { const X = require(E + "compose.js"), R = X.runtime(require(E + "deps.js").canvas()); let ok = 0, bad = 0; const px = (cv) => cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data, diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++; return n; }; await module.exports(X, R, (n, v) => { if (v) ok++; else { bad++; console.log("FAIL " + n); } }, px, diff); console.log(ok + " ok, " + bad + " failed"); process.exit(bad ? 1 : 0); })();
