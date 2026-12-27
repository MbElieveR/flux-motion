<img src="https://raw.githubusercontent.com/MbElieveR/flux-motion/main/plugins/flux-motion/.claude-plugin/icon.png" width="96" alt="FLUX">

# FLUX Motion for Claude

Ask Claude for a motion video; it builds one from FLUX elements and saves an MP4. Kinetic typography, counters, animated maps, callouts, backgrounds, transitions and sounds. Everything is rendered on your computer. No Adobe app is needed.

## Install

**Claude Code**

```
/plugin marketplace add MbElieveR/flux-motion
/plugin install flux-motion@flux
```

**Claude app:** open Customize, Plugins, add a marketplace, and enter `MbElieveR/flux-motion`.

Then write, for example: "Make a 15 second vertical video with FLUX: 3 facts about our company, dark green."

You need Node 18 or newer. The first video installs a drawing library and, if missing, ffmpeg into `~/.flux-motion`.

## License

All rights reserved. You may use FLUX Motion for free, also for paid work, and the videos you make are yours. You may not resell or redistribute the plugin or its elements. See `LICENSE`.

## Credits

- Fonts: Archivo by The Archivo Project Authors, SIL Open Font License 1.1 (`engine/fonts/OFL-Archivo.txt`). Static weights, renamed.
- Map data: Natural Earth, public domain. Street maps: © OpenStreetMap contributors, ODbL. Keep the credit that the map shows.
- Street maps need the internet the first time: the place names you type go to Nominatim or Photon, and the map area to an Overpass server. Nothing else is sent.
- Sounds: synthesized for FLUX.
- Installed on first run: `@napi-rs/canvas` (MIT) and ffmpeg (LGPL/GPL).

FLUX Motion is not related to the FLUX image models of Black Forest Labs.
