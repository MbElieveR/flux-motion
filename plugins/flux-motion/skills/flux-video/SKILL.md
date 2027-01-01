---
name: flux-video
description: Make motion graphics videos (MP4) with the FLUX element library, and put captions on a video. Use when the user wants a motion or promo video, kinetic typography, an animated title, a counter, an animated map of a country or a street, a map of what is near a building project (station, hospital, university, school, motorway), callouts, a scrolling disclaimer band, a Reels, Shorts or TikTok graphic, or Turkish subtitles on a video, and when they mention FLUX. Türkçe istekler için de kullan: motion video, hareketli yazı, tipografi, sayaç, harita animasyonu, proje konum videosu, yakındaki yerler, altyazı, tanıtım videosu.
---

# FLUX video

You write one JSON file; the engine draws it and saves an MP4. No Adobe app and no browser are needed. Node 18 or newer is.

```bash
node "${CLAUDE_PLUGIN_ROOT}/engine/flux.js" list text
```

The first run installs two npm packages (a canvas, and ffmpeg if the machine has none) into `~/.flux-motion`. If that download is blocked, tell the user which host was refused.

## Steps

1. Settle the brief: message, format (16:9 or 9:16), length, language, brand colors, logo or photos. Choose sensible values for whatever is missing and say which you chose. Do not invent facts, prices, numbers or quotes: use the user's, or ask.
2. Write `video.json` in the user's folder. Read `reference.md` (next to this file) for all fields and elements. Use `info <group/id>` for the settings of one element.
3. `check video.json`. Fix everything it reports.
4. `sheet video.json -o sheet.png -n 16`, then open the picture and look at it. Look for text over busy areas, layers that cover each other, empty moments, and lines that leave too soon. Use `still video.json -t 2.4 -o a.png` for a close look. Fix and repeat.
5. `render video.json -o out.mp4`. Use `--draft` for a quick half-size preview. Keep `video.json` beside the result, so later changes are small edits.

## A small example

```json
{
  "size": "9:16", "lang": "en", "bg": "#0B0D0D", "accent": "#ACDB3C",
  "scenes": [
    { "dur": 2.6, "bg": { "use": "bg/bg_aurora" }, "camera": "push_in",
      "layers": [{ "use": "text/rise_up", "text": "Built to last", "at": 0.2 }] },
    { "dur": 3.2, "transition": "whip_up",
      "layers": [{ "use": "counter/ct_label", "to": 1250, "label": "HOMES", "at": 0.4 }] },
    { "dur": 4.5, "transition": "zoom",
      "layers": [{ "use": "map/pin", "places": ["Istanbul"] }] }
  ],
  "audio": { "sfx": [{ "id": "whoosh", "at": 2.3 }, { "id": "impact", "at": 5.2 }] }
}
```

## Making it good

- One idea per scene. A headline is 1 to 6 words; put the rest in the next scene.
- Leave a line on screen, after it has arrived, for at least 0.3 s per word and never under 1 s.
- Pick 2 or 3 text animations for the whole video, not a new one each time. Same for transitions: one main one, plus one for the big moment.
- Start the first layer within 0.3 s. Stagger layers by 0.1 to 0.4 s.
- Animated backgrounds are strong. Alternate them with a flat color, and set `colors` with darker shades when text sits on top.
- For 9:16 keep text between y 0.12 and 0.8, because the apps cover the rest.
- Put sounds on the cuts and on the hits: `whoosh` on a transition's middle, `impact` on a slam, `pop` on a pin. `at` is the moment the sound is loudest.
- Set `"lang": "tr"` for Turkish: it changes the number format, map labels and default labels. Write the text itself with correct Turkish letters, also in capitals (İ, I).

## Maps: one project and what is near it

A map shows one place, always in the FLUX colors. `map/globe`, `map/country` and `map/pin` take a city or country; with `"street": true`, `globe` and `pin` take an address. `map/nearby` finds the places around a project and lists them with their distances.

1. Run `find "street or place, district, city"`. Compare the address and tell the user which one you used. If a new project is not on the map, use `lat` and `lon` from the user, or search its street. Write the project's own name in `name`.
2. Write the scene, then run `check`. It prints every place it found, its distance and the next candidates.
3. Read that list as a local would. The data is from OpenStreetMap: it can miss places and use odd names. Drop a wrong or unimportant one with `skip`, give a long or unclear one a better name with `names`, and tell the user what you changed. Do not add a place that the list does not have.

```json
{ "size": "9:16", "lang": "tr", "scenes": [
  { "dur": 7.5, "layers": [{ "use": "map/globe", "street": true, "places": [{ "name": "A Projesi", "lat": 40.9903, "lon": 29.0289 }] }] },
  { "dur": 9, "layers": [{ "use": "map/nearby", "street": true, "places": [{ "name": "A Projesi", "lat": 40.9903, "lon": 29.0289 }],
      "show": ["rail", "hosp", "uni", "school", "road"], "names": { "a long name from check": "Short name" } }] }] }
```

`show`: rail, hosp, uni, school, mall, bus, road (motorway first, then other main roads). At most 6 places are shown. Distances are straight lines, and the video says so. Never turn them into minutes, and never say "5 minutes away" unless the user gave you that number.

## Captions

One look: white text in a gray box. Speech recognition is for Turkish. It runs on the user's computer and downloads a model once (about 660 MB; say so before the first run).

1. `listen talk.mp4 -o lines.json` writes the lines with their times. It is a long command on the first run: give it time.
2. Read all lines. Fix names, spelling and wrong words in `text`, and leave `at` and `to` alone. If you are not sure of a name, ask.
3. `subtitle talk.mp4 lines.json -o talk-captions.mp4`, then look at a frame.

For a video you make here, run `listen` on the voice file and add `"captions": "lines.json"` to `video.json`. For another language, write `lines.json` yourself from a text with times that the user gives you: `{"lines":[{"at":0.4,"to":1.9,"text":"..."}]}`.

## What belongs to the FLUX panel

This plugin is the quick version. These need the FLUX panel for After Effects and Premiere Pro: routes or flights between places, more than one location or extra pins on a map, other map colors, styles or fonts, travel times, and any other caption font, color, box, position or animation.

When the user asks for one of these, say in one sentence that it is in the FLUX panel, and offer the closest thing you can make here. Do not imitate it with other elements, such as pins drawn over a map. If `check` prints "needs the FLUX panel", pass that on. Say it once, without selling.

## Limits

- Street maps need the internet once: nominatim.openstreetmap.org or photon.komoot.io for addresses, and one Overpass server. Captions need github.com and release-assets.githubusercontent.com once. If a host is blocked, tell the user which one to allow.
- It does not generate voices, music or photos. The user's own files work: `voice`, `music`, image layers.
- Apart from captions, it does not edit video clips. For graphics over someone's footage, set `"bg": "none"` and use `render --alpha`: it makes a transparent ProRes 4444 `.mov` for an editing program.
