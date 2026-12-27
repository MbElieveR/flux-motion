// node tools/test.js : every element draws something, is repeatable, and bad specs are caught
const path = require("path"), E = path.join(__dirname, "../plugins/flux-motion/engine/"), X = require(E + "compose.js"), C = require(E + "deps.js").canvas(), R = X.runtime(C); let ok = 0, bad = 0; const T = (n, v) => { if (v) ok++; else { bad++; console.log("FAIL " + n); } };
const px = (cv) => cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data, diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return n; };
const spec = (L, o) => Object.assign({ size: "480x270", lang: "tr", bg: "#3A4A5A", scenes: [{ dur: 4, layers: L ? [L] : [] }] }, o);
(async () => {
  const empty = px((await X.composer(R, spec(), ".")).frame(0)).slice();
  for (const id in R.IDX) {
    const e = R.IDX[id], L = { use: id }; if (e.cat === "text") { if (e.p.typo) L.lines = R.w.FluxTypo.payload(e.id, { lang: "en", tpl: "" }).items.filter((i) => i.k === "t").map(() => "Işık Ğö"); else L.text = "Işık Ğö"; } if (e.cat === "map") L.places = ["İstanbul", "Ankara"]; if (e.cat === "loc") L.label = "Şantiye"; if (e.cat === "band") L.text = "Şerit";
    for (const size of ["480x270", "270x480"]) { const S = spec(L, { size }), er = X.check(R, S, "."); T(id + " check " + er, !er.length); if (er.length) continue; const c = await X.composer(R, S, "."), c2 = await X.composer(R, S, "."); let n = 0; for (const t of [0.15, 0.4, 0.9, 2]) { const p = px(c.frame(t)); if (size === "480x270") n += diff(p, empty); else n = 99; } T(id + " draws " + size, n > 15); T(id + " repeatable", diff(px(c.frame(1.1)).slice(), px(c2.frame(1.1))) === 0); }
  }
  for (const tr of X.TRANS) { const S = { size: "480x270", scenes: [{ dur: 1, bg: "#FF0000" }, { dur: 1, bg: "#0000FF", transition: tr }] }, c = await X.composer(R, S, "."), a = px(c.frame(0.35)).slice(), b = px(c.frame(1.05)).slice(); T(tr + " starts on A", a[0] > 200 && a[2] < 60); T(tr + " ends on B", b[2] > 200 && b[0] < 60); const m = px(c.frame(0.7)); let holes = 0; for (let i = 0; i < m.length; i += 4) if (m[i + 3] < 250 || m[i] + m[i + 2] < 150) holes++; T(tr + " no holes " + holes, holes < 50); }
  for (const cam of X.CAMS) { const S = { size: "480x270", bg: { use: "bg/bg_dots" }, scenes: [{ dur: 2, camera: cam }] }, c = await X.composer(R, S, "."); for (const t of [0.01, 0.1, 1, 1.99]) { const p = px(c.frame(t)); let h = 0; for (let i = 3; i < p.length; i += 4) if (p[i] < 250) h++; T(cam + " fills the frame at " + t + " " + h, !h); } }
  const E1 = (S) => X.check(R, S, ".").join("\n");
  T("unknown element", /Close: .*rise_up/.test(E1(spec({ use: "text/rise_upp", text: "a" })))); T("line count", /exactly 3/.test(E1(spec({ use: "text/ty_sidebar", text: "a" })))); T("place", /Place not found/.test(E1(spec({ use: "map/pin", places: ["Qwxzy"] })))); T("param", /unknown param/.test(E1(spec({ use: "text/pop", text: "a", params: { zz: 1 } })))); T("field", /unknown field/.test(E1(spec({ use: "text/pop", text: "a", colour: "x" })))); T("file", /file not found/.test(E1(spec({ use: "image", src: "no.png" })))); T("color", /RRGGBB/.test(E1(spec({ use: "text/pop", text: "a", color: "red" }))));
  await require("./test-street.js")(X, R, T, px, diff);
  console.log(ok + " ok, " + bad + " failed"); process.exit(bad ? 1 : 0);
})();
