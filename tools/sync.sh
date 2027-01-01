#!/usr/bin/env bash
# Refreshes engine/lib from a FLUX panel checkout: tools/sync.sh /path/to/com.moraj.panel
set -euo pipefail
P="${1:?panel folder}"; L="$(cd "$(dirname "$0")/.." && pwd)/plugins/flux-motion/engine/lib"
for f in presets sfx prv-text prv-shape prv-counter prv-loc prv-typo prv-bg prv-ovl prv-look prv-band prfx3 fx2d-lib prv-fx maps-lib maps maps-street maps-plus prv-maps overlay-pv measure-pv prloc maps-data/countries maps-data/land maps-data/places; do
  sed -e 's/ZTHakimi-/Text-/g' -e 's/Hakimi/Text/g' -e 's/Menda/Display/g' "$P/js/$f.js" > "$L/$f.js"
done
cp "$P/js/asr.js" "$P/assets/asr/turbo-words.bin" "$L/"; cp "$P/assets/asr/CREDITS.txt" "$L/asr-CREDITS.txt"
