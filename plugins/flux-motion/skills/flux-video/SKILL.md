---
name: flux-video
description: Make motion graphics videos (MP4) with the FLUX element library. Use when the user wants a motion or promo video, kinetic typography, an animated title, a counter or statistic animation, an animated map or route, callouts and location pins, a scrolling disclaimer band, or a Reels, Shorts or TikTok graphic, and when they mention FLUX. Türkçe istekler için de kullan: motion video, hareketli yazı, tipografi, sayaç, harita animasyonu, tanıtım videosu.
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
      "layers": [{ "use": "map/route", "places": ["Istanbul", "Ankara"], "travel": 2.5 }] }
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

## Streets and addresses

For places inside a city, a distance between two addresses, or "how to get there", use a map with `"street": true`.

1. Run `find "place, district, city"` for each place. Businesses often have branches: compare the address, and tell the user which one you used. If the place is missing, search its street and set `name` yourself.
2. Write the places with `name`, `lat` and `lon`.
3. Run `check`: it prints the road distance and the straight distance. Only use those numbers, and say in the video which one it is ("by car", "in a straight line").

```json
{ "use": "map/route", "street": true, "travel": 4, "places": [
  { "name": "Galata Kulesi", "lat": 41.02564, "lon": 28.97418 }, { "name": "Taksim", "lat": 41.03696, "lon": 28.98508, "icon": "metro" }] }
```

A good order: `map/globe` on the first place (about 7 s), `map/route` (about 8 s), then the distance as a large counter.

## Limits

- Street maps cover places up to 25 km apart. They need the internet once: nominatim.openstreetmap.org or photon.komoot.io for addresses, and one Overpass server. If all are blocked, tell the user which hosts to allow. The way ignores turn bans and traffic, so do not state a travel time.
- It does not generate voices, music or photos. The user's own files work: `voice`, `music`, image layers.
- It does not edit video clips. For graphics over someone's footage, set `"bg": "none"` and use `render --alpha`: it makes a transparent ProRes 4444 `.mov` for an editing program.
