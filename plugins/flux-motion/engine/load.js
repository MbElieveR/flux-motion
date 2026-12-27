/* FLUX renderers in Node: loads the panel's canvas code into one sandbox with a tiny DOM stand-in. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const FILES = ["presets", "sfx", "overlay-pv", "measure-pv", "prloc", "prv-text", "prv-shape", "prv-counter", "prv-loc", "prv-typo", "prfx3", "prv-bg", "prv-ovl", "prv-look", "prv-band", "fx2d-lib", "prv-fx", "maps-lib", "maps-data/countries", "maps-data/land", "maps-data/places", "maps", "maps-street", "maps-plus", "prv-maps"];

module.exports = function load(C, log) {
  const el = () => new Proxy(function () { }, {
    get: (t, k) => k === Symbol.toPrimitive ? () => "" : k === Symbol.iterator ? function* () { } : k === "length" ? 0 : k === "then" ? undefined : k in t && k !== "name" ? t[k] : el(),
    set: () => true, apply: () => el(), construct: () => el()
  });
  const mk = (n) => String(n).toLowerCase() === "canvas" ? C.createCanvas(8, 8) : el();
  const doc = { createElement: mk, createElementNS: (a, n) => mk(n), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() { }, removeEventListener() { }, currentScript: null, hidden: true,
    documentElement: el(), body: null, head: null, readyState: "loading", fonts: { status: "loaded", size: 1, load: () => Promise.resolve([]), add() { }, addEventListener() { }, ready: Promise.resolve() } };
  const w = { document: doc, console: { log() { }, warn() { }, error() { }, info() { } }, setTimeout: () => 0, clearTimeout() { }, setInterval: () => 0, clearInterval() { }, requestAnimationFrame: () => 0, cancelAnimationFrame() { },
    localStorage: { getItem: () => null, setItem() { }, removeItem() { } }, navigator: { platform: "", userAgent: "", language: "en" }, location: { search: "", href: "", hash: "" }, matchMedia: () => ({ matches: false, addEventListener() { }, addListener() { } }),
    getComputedStyle: () => ({ getPropertyValue: () => "" }), addEventListener() { }, removeEventListener() { }, dispatchEvent() { }, devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, performance: { now: () => 0 },
    OffscreenCanvas: function (W, H) { return C.createCanvas(W, H); }, Path2D: C.Path2D, DOMMatrix: C.DOMMatrix, Image: C.Image, MutationObserver: function () { this.observe = this.disconnect = () => { }; }, ResizeObserver: function () { this.observe = this.disconnect = () => { }; }, IntersectionObserver: function () { this.observe = this.disconnect = () => { }; }, CustomEvent: function () { }, Event: function () { } };
  w.window = w.self = w.globalThis = w; vm.createContext(w);
  for (const f of FILES) { try { vm.runInContext(fs.readFileSync(path.join(__dirname, "lib", f + ".js"), "utf8"), w, { filename: f + ".js" }); } catch (e) { if (log) log(f + ": " + e.message + "\n" + String(e.stack).split("\n").slice(0, 4).join("\n")); else throw e; } }
  return w;
};
