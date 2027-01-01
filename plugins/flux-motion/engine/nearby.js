/* map/nearby: one project on a street map, the places around it light up one by one, and a list shows their names and distances. */
"use strict";
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), eo = (u) => 1 - Math.pow(1 - cl(u, 0, 1), 3), eio = (u) => { u = cl(u, 0, 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }, back = (u) => { u = cl(u, 0, 1) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
// sizes as parts of the frame: list (x, y, w, row height) and the area that holds all places
function layout(asp, n) {
  if (asp < 1.2) { const row = asp < 0.7 ? 0.046 : 0.058, h = row * n, y = (asp < 0.7 ? 0.855 : 0.9) - h; return { tall: true, x: 0.06, w: 0.88, y, row, map: [0.13, asp < 0.7 ? 0.17 : 0.2, 0.87, y - 0.07] }; }
  const row = 0.088, h = row * n; return { tall: false, x: 0.045, w: 0.36, y: 0.5 - h / 2, row, map: [0.48, 0.24, 0.93, 0.86] };
}
// the view (center and radius in metres) that puts every place inside the map area
function view(FM, locs, asp) {
  const a = locs[0], M = locs.map((l) => FM.ll2m(l.lat, l.lon, a.lat, a.lon)), X = M.map((q) => q[0]), Y = M.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), R = layout(asp, locs.length - 1).map;
  const min = 420, hx = Math.max((x1 - x0) / 2 / (R[2] - R[0]), (y1 - y0) / 2 / (R[3] - R[1]) * asp, asp < 1 ? min : min * asp), hy = hx / asp, c = FM.m2ll((x0 + x1) / 2 - ((R[0] + R[2]) / 2 - 0.5) * 2 * hx, (y0 + y1) / 2 - ((R[1] + R[3]) / 2 - 0.5) * 2 * hy, a.lat, a.lon); return { c: { n: "", kind: "gen", lat: c[0], lon: c[1] }, R: Math.min(hx, hy) };
}
function make(R, P) {
  const W0 = R.w, FM = W0.FMAP, FS = W0.FluxStreet, X = W0.FluxMapsPlus, st = P.st, sty = FM.style("flux"), L = st.locs, n = L.length - 1, lang = P.lang, models = {}, T0 = 1.5, len = T0 + n * 0.8 + 2.4;
  function model(W, H) {
    const k = W + "x" + H; if (models[k]) return models[k]; const m = FS.sceneModel(st, W, H, lang, sty, [st.near.c], st.near.R), f = Math.min(W, H) / 1080, lay = layout(W / H, n); m.o = st; m.L = lang; m.A = FM.SCN.street.A;
    const pt = L.map((l) => { const q = FM.ll2m(l.lat, l.lon, m.box.lat, m.box.lon); return [m.VW / 2 + (q[0] - m.vw.x) * m.k, m.VH / 2 + (q[1] - m.vw.y) * m.k]; });
    // badges keep clear of each other and of the project pin; a short line ties a moved badge to its real spot
    const r = 36 * f, big = lay.tall ? 1.7 : 1.45, N = pt.map((p) => p.slice()), pin = [[0, -50 * big * f, 46 * big * f], [0, -14 * f, 26 * f]];
    for (let it = 0; it < 300; it++) for (let i = 1; i <= n; i++) {
      const p = N[i]; p[0] += (pt[i][0] - p[0]) * 0.03; p[1] += (pt[i][1] - p[1]) * 0.03; const off = (x, y, d, j) => { let dx = p[0] - x, dy = p[1] - y, l = Math.hypot(dx, dy); if (l >= d) return; if (l < 1) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); l = 1; } const s = (d - l) * (j ? 0.5 : 1); p[0] += dx / l * s; p[1] += dy / l * s; if (j) { N[j][0] -= dx / l * s; N[j][1] -= dy / l * s; } };
      for (let j = 1; j <= n; j++) if (j !== i) off(N[j][0], N[j][1], r * 2.25, j); for (const q of pin) off(pt[0][0] + q[0], pt[0][1] + q[1], r + q[2]);
      // the project's name sits above its pin
      if (Math.abs(p[0] - pt[0][0]) < 210 * f && p[1] < pt[0][1] - 90 * big * f && p[1] > pt[0][1] - 175 * big * f) p[1] = pt[0][1] - 175 * big * f;
    }
    return (models[k] = Object.assign(m, { nb: { pt, N, r, big, lay, f } }));
  }
  function draw(g, t, o) {
    const W = o.W, H = o.H, m = model(W, H), { pt, N, r, big, lay, f } = m.nb, D = +o.dur || len, S = cl((D - T0 - 1.6) / n, 0.35, 0.95), A = sty.acc, ink = sty.ink, box = sty.box, F = (w, s) => `${w} ${Math.round(s)}px "Text"`;
    const z = eio(t / 1.7), mid = [m.VW / 2, m.VH / 2], C = [pt[0][0] + (mid[0] - pt[0][0]) * z, pt[0][1] + (mid[1] - pt[0][1]) * z, 1.45 - 0.45 * z + 0.035 * eio((t - 1.7) / Math.max(1, D - 1.7))];
    g.fillStyle = sty.bg; g.fillRect(0, 0, W, H); const scr = FS.base(g, m, t, C, W, H, { labels: st.labels !== false });
    // the list side of the map gets darker, so the text reads well
    const q = lay.tall ? g.createLinearGradient(0, H * (lay.y - 0.16), 0, H * lay.y) : g.createLinearGradient(W * 0.5, 0, W * 0.3, 0); q.addColorStop(0, "rgba(11,13,13,0)"); q.addColorStop(1, "rgba(11,13,13,0.86)"); g.save(); g.globalAlpha = eo((t - 0.9) / 0.7); g.fillStyle = q; g.fillRect(0, 0, W, H); g.restore();
    const a = scr(pt[0][0], pt[0][1]), at = (i) => T0 + (i - 1) * S, now = (i) => { const u = t - at(i); return u < 0 ? 0 : i === n ? 1 : 1 - eo((u - S) / 0.35); };
    for (let i = 1; i <= n; i++) {
      const u = eio((t - at(i)) / 0.55); if (u <= 0) continue; const b = scr(pt[i][0], pt[i][1]), on = now(i); g.save(); g.lineCap = "round"; g.globalAlpha = 0.45 + 0.55 * on; g.strokeStyle = A; g.lineWidth = (4 + 2 * on) * f; g.setLineDash([2 * f, 12 * f]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u); g.stroke(); g.restore();
    }
    // project pin and name
    const pu = eo(t / 0.5); for (let i = 0; i < 2; i++) { const h = ((t / 2.4 + i / 2) % 1); g.save(); g.globalAlpha = (1 - h) * 0.55 * pu; g.strokeStyle = A; g.lineWidth = 3 * f; g.beginPath(); g.arc(a[0], a[1], (20 + 110 * h) * f, 0, 7); g.stroke(); g.restore(); }
    for (let i = 1; i <= n; i++) {
      const u = (t - at(i) - 0.35) / 0.45; if (u <= 0) continue; const s = Math.max(0, back(u)), on = now(i), p = scr(pt[i][0], pt[i][1]), b = scr(N[i][0], N[i][1]), rr = r * s * (1 + 0.14 * on); g.save(); g.globalAlpha = cl(u * 3, 0, 1);
      g.strokeStyle = ink; g.lineWidth = 3 * f; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(b[0], b[1]); g.stroke(); g.fillStyle = ink; g.beginPath(); g.arc(p[0], p[1], 7 * f, 0, 7); g.fill();
      g.fillStyle = on > 0.5 ? A : box; g.beginPath(); g.arc(b[0], b[1], rr, 0, 7); g.fill(); g.strokeStyle = on > 0.5 ? box : A; g.lineWidth = 4 * f; g.stroke(); X.glyph(g, L[i].kind, b[0], b[1], 2.1 * f * s, on > 0.5 ? box : A, on > 0.5 ? A : box); g.restore();
    }
    g.save(); g.globalAlpha = pu; X.pinBody(g, a[0], a[1], f * big, { kind: L[0].kind, pin: A, ic: A, bg: box });
    if (L[0].tr) { let sz = 44 * f; g.font = F(800, sz); let w = g.measureText(L[0].tr).width; const mx = W * (lay.tall ? 0.8 : 0.4); if (w > mx) { sz *= mx / w; g.font = F(800, sz); w = mx; } const bw = w + sz * 1.1, bh = sz * 1.55, x = cl(a[0], bw / 2 + 24 * f, W - bw / 2 - 24 * f), y = a[1] - 82 * big * f - bh / 2; g.fillStyle = A; g.beginPath(); g.roundRect(x - bw / 2, y - bh / 2, bw, bh, sz * 0.3); g.fill(); g.fillStyle = "#0B0D0D"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(L[0].tr, x, y + sz * 0.345); }
    g.restore();
    // list
    const x0 = lay.x * W, w0 = lay.w * W, rh = lay.row * H, gap = rh * 0.12, ch = rh - gap;
    for (let i = 1; i <= n; i++) {
      const u = eo((t - at(i) - 0.15) / 0.5); if (u <= 0) continue; const on = now(i), y = lay.y * H + (i - 1) * rh, x = x0 - (1 - u) * 50 * f, cy = y + ch / 2; g.save(); g.globalAlpha = u; g.fillStyle = "rgba(17,18,18,0.94)"; g.beginPath(); g.roundRect(x, y, w0, ch, ch * 0.2); g.fill(); if (on > 0.01) { g.globalAlpha = u * on; g.strokeStyle = A; g.lineWidth = 3 * f; g.stroke(); g.globalAlpha = u; }
      X.glyph(g, L[i].kind, x + ch * 0.55, cy, ch * 0.031, A, "#111212"); const ds = st.dist === false ? "" : FM.fmtM(L[i].d, st.unit, lang); g.textBaseline = "alphabetic"; let sz = ch * 0.43; g.font = F(800, sz); const dw = ds ? g.measureText(ds).width : 0; if (ds) { g.fillStyle = A; g.textAlign = "right"; g.fillText(ds, x + w0 - ch * 0.36, cy + sz * 0.345); }
      const mx = w0 - ch * 1.1 - dw - ch * (ds ? 0.75 : 0.36); let s = L[i].tr; g.font = F(600, sz); let w = g.measureText(s).width; if (w > mx) { const k = Math.max(0.74, mx / w); sz *= k; g.font = F(600, sz); while (s.length > 3 && g.measureText(s).width > mx) s = s.replace(/…$/, "").slice(0, -1).trimEnd() + "…"; } g.fillStyle = ink; g.textAlign = "left"; g.fillText(s, x + ch * 1.1, cy + sz * 0.345); g.restore();
    }
    if (st.dist !== false) { g.save(); g.globalAlpha = 0.65 * eo((t - T0 - 0.4) / 0.5); g.font = F(500, 21 * f); g.fillStyle = ink; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillText(lang === "tr" ? "Mesafeler kuş uçuşudur" : "Straight-line distances", x0, (lay.y + lay.row * n) * H + 26 * f); g.restore(); }
    FS.attr(g, m, t, W, H);
  }
  return { dur: len, len, draw };
}
module.exports = { make, view, layout };
