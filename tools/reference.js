// Writes skills/flux-video/reference.md from the engine itself: node tools/reference.js
const fs = require("fs"), path = require("path"), E = path.join(__dirname, "../plugins/flux-motion/engine/"), X = require(E + "compose.js"), R = X.runtime(require(E + "deps.js").canvas()), V = X.vars(R, {});
const G = {}; Object.keys(R.IDX).forEach((id) => { const e = R.IDX[id]; (G[e.cat] = G[e.cat] || []).push(e); });
const len = (e) => { const P = X.payload(R, { use: e.cat + "/" + e.id, text: e.p.typo ? undefined : "Some words", places: ["Istanbul", "Ankara"] }, V); return (Math.round(R.w.PRV_R[e.cat === "map" ? "maps" : e.cat](e.id, P).dur * 10) / 10) + " s"; };
const li = (c, f) => G[c].filter((e) => !e.p.typo).map((e) => "`" + c + "/" + e.id + "` " + e.name + (f ? " " + f(e) : "")).join(" · ");
const typo = G.text.filter((e) => e.p.typo).map((e) => { const T = R.w.FluxTypo.payload(e.id, { lang: "en", tpl: "" }).items.filter((i) => i.k === "t"); return "| `text/" + e.id + "` | " + e.name + " | " + T.length + " | " + T.map((i) => i.x).join(" / ") + " |"; }).join("\n");
fs.writeFileSync(path.join(E, "../skills/flux-video/reference.md"), `# FLUX video reference

Made by \`tools/reference.js\`. Do not edit by hand.

## The file

| Field | Meaning |
|---|---|
| \`size\` | \`${Object.keys(X.SIZES).join("`, `")}\` or \`"1200x628"\`. Default 16:9 |
| \`fps\` | 10 to 60. Default 30 |
| \`lang\` | \`en\` or \`tr\` |
| \`bg\` | \`#RRGGBB\`, a layer such as \`{"use":"bg/bg_waves"}\` or \`{"use":"image","src":"a.jpg"}\`, or \`"none"\` |
| \`ink\`, \`accent\` | Text color, highlight color |
| \`palette\` | 1 to 3 colors for animated backgrounds |
| \`fonts\` | Your own files: \`{"Brand":"brand.ttf"}\`, then \`"font":"Brand"\` in a layer |
| \`scenes\` | The list of scenes |
| \`over\` | Layers over the whole video (band, grain, logo). Times count from the video's start |
| \`audio\` | \`music\`, \`musicVolume\`, \`voice\`, \`voiceAt\`, \`voiceVolume\`, \`fade\`, \`sfx: [{"id" or "src","at","volume"}]\` |

Paths are relative to the JSON file.

**Scene:** \`dur\` (seconds, needed), \`bg\`, \`camera\`, \`transition\` (a name, or \`{"use":"zoom","dur":0.5}\`), \`layers\`. A transition overlaps two scenes, so it makes the video shorter by its length. \`check\` prints the real start times.

**Every layer:** \`use\`, \`at\` (seconds from the scene's start), \`dur\` (default: to the scene's end), \`x\`, \`y\` (center, 0 to 1), \`scale\`, \`rotate\` (degrees), \`opacity\` (0 to 1), \`blend\` (normal, screen, add, overlay, softlight, multiply, lighten), \`exit\` (true: animates out too), \`params\` (any setting that \`info\` lists).

Later layers are drawn on top.

Cameras: ${X.CAMS.join(", ")}

Transitions: ${X.TRANS.join(", ")}

Fonts: Display-Medium, SemiBold, Bold, ExtraBold, Black (wide, for headlines); Text-Thin, ExtraLight, Light, Regular, Medium, SemiBold, Bold, ExtraBold, Black.

## Elements

The time after a name is its natural length.

### text
Fields: \`text\` (\`|\` or a new line breaks the line; long text wraps by itself) or \`lines\`, \`size\` (px at 1080, default 104 wide, 120 tall), \`width\` (0 to 1, default 0.86), \`font\`, \`color\`, \`accent\`, \`box\` (true or a color), \`pace\` (slow, normal, fast).

${li("text")}

**Typography sets.** \`lines\` must have exactly this many lines. \`size\` is a percent (default 140).

| Element | Name | Lines | Example |
|---|---|---|---|
${typo}

### counter
Fields: \`from\`, \`to\`, \`count\` (seconds of counting), \`decimals\`, \`prefix\`, \`suffix\`, \`label\`, \`size\` (percent), \`font\`, \`color\`, \`accent\`. Some carry sample labels, so always set \`label\`; \`info\` shows the rest.

${li("counter")}

### shape
Fields: \`accent\` (main color), \`color\`, \`label\` (subscribe button), \`size\` (percent, default 160).

${li("shape", len)}

### loc: pins and callouts
Fields: \`label\`, \`sub\`, \`accent\`, \`box\` (color), \`color\`, \`size\` (percent, default 160). Move them with \`x\` and \`y\`.

${li("loc")}

### map
Fields: \`places\` (city or country names, or \`{"name":"Site","lat":41.1,"lon":28.7}\`), \`style\` (dark, light, flux, paper, sat, or your own colors \`{"land":"#..","sea":"#..","line":"#..","route":"#..","ink":"#..","acc":"#..","bg":"#.."}\`), \`travel\` (seconds), \`unit\` (km, mi), \`grid\`, \`labels\`, \`distance\` (true or false). A map fills the frame, so use it as a scene's first layer.

**Street level:** add \`"street": true\` to \`globe\`, \`pin\`, \`route\` or \`fly\`. Real streets, parks, water and rail lines are downloaded from OpenStreetMap and kept for later runs.

- \`places\`: an address or place name (\`"Galata Kulesi, İstanbul"\`), or \`{"name","lat","lon"}\`. \`name\` is the label. \`{"name":"Our shop","find":"Istiklal Cd. 10, Beyoglu"}\` searches one text and shows another. \`icon\`: gen, train, metro, tram, bus, hosp, uni, school, mall.
- \`mode\` (route): \`car\` (default) and \`walk\` follow the roads, \`straight\` draws direct lines. The label counts up to that distance.
- \`pin\`: pin color. Places can be at most 25 km apart.
- \`check\` prints which address each text matched and the distances. Use those numbers in your texts.
- Street scenes in one video share their map, so a \`globe\` that ends on the first place cuts well to a \`route\`.

${G.map.map((e) => "- `map/" + e.id + "` " + e.name + ". " + len(e)).join("\n")}

### bg
Fields: \`colors\` (3: main, second, dark). Use as \`bg\` or as a layer.

${li("bg")}

### overlay
Field: \`amount\` (0 to 100, default 60).

${li("overlay")}

### fx: hand-drawn effects
Fields: \`color\`, \`accent\`.

${li("fx", len)}

### band: scrolling line
Fields: \`text\`, \`color\`, \`box\`. Settings such as height and speed are in \`info band/band_custom\`.

${li("band")}

### image
\`{"use":"image","src":"logo.png"}\` with \`fit\` (cover, contain) and \`radius\` (px). It fades in. Make a logo small with \`scale\`.

### sfx
${R.SFX.map((s) => "`" + s.id + "` " + s.dur + " s").join(" · ")}
`); console.log("ok");
