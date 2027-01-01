/* What this free plugin leaves to the FLUX panel for After Effects and Premiere Pro, and the words to say so. */
"use strict";
const SAY = (what) => what + " needs the FLUX panel for After Effects and Premiere Pro.";
const GONE = { "map/route": "A route between places", "map/fly": "A flight between places" };
const MAPF = { style: "Map colors", pin: "Pin colors", mode: "A route between places", params: "Changing the map's look", color: "Map colors", accent: "Map colors", colors: "Map colors", font: "Map fonts", size: "Map text size" };
const isMap = (L) => /^map\//.test((L && L.use) || "");
// fields of a map layer that only the panel has
const fields = (L) => (isMap(L) ? Object.keys(L).filter((k) => MAPF[k]) : []);
const many = (L) => isMap(L) && (L.places || []).length > 1;
function why(L) { if (!isMap(L)) return []; if (GONE[L.use]) return [SAY(GONE[L.use]) + " Here: map/globe, map/country, map/pin, map/nearby"]; return fields(L).map((k) => `"${k}": ` + SAY(MAPF[k])).concat(many(L) ? ["one map shows one place. " + SAY("More than one location")] : []); }
module.exports = { SAY, GONE, fields, many, why };
