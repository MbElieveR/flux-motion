# FLUX video reference

Made by `tools/reference.js`. Do not edit by hand.

## The file

| Field | Meaning |
|---|---|
| `size` | `16:9`, `9:16`, `1:1`, `4:5`, `4k` or `"1200x628"`. Default 16:9 |
| `fps` | 10 to 60. Default 30 |
| `lang` | `en` or `tr` |
| `bg` | `#RRGGBB`, a layer such as `{"use":"bg/bg_waves"}` or `{"use":"image","src":"a.jpg"}`, or `"none"` |
| `ink`, `accent` | Text color, highlight color |
| `palette` | 1 to 3 colors for animated backgrounds |
| `fonts` | Your own files: `{"Brand":"brand.ttf"}`, then `"font":"Brand"` in a layer |
| `scenes` | The list of scenes |
| `over` | Layers over the whole video (band, grain, logo). Times count from the video's start |
| `audio` | `music`, `musicVolume`, `voice`, `voiceAt`, `voiceVolume`, `fade`, `sfx: [{"id" or "src","at","volume"}]` |
| `captions` | A `lines.json` file (see SKILL.md). Times count from the voice's start. One fixed look |

Paths are relative to the JSON file.

**Scene:** `dur` (seconds, needed), `bg`, `camera`, `transition` (a name, or `{"use":"zoom","dur":0.5}`), `layers`. A transition overlaps two scenes, so it makes the video shorter by its length. `check` prints the real start times.

**Every layer:** `use`, `at` (seconds from the scene's start), `dur` (default: to the scene's end), `x`, `y` (center, 0 to 1), `scale`, `rotate` (degrees), `opacity` (0 to 1), `blend` (normal, screen, add, overlay, softlight, multiply, lighten), `exit` (true: animates out too), `params` (any setting that `info` lists).

Later layers are drawn on top.

Cameras: push_in, pull_out, drift_left, drift_right, ken_burns, handheld, impact

Transitions: fade, whip_left, whip_right, whip_up, whip_down, zoom, spin, blur_punch, blur_slide_left, blur_slide_right, whip_zoom, wipe_left, wipe_right, clock_wipe, blinds

Fonts: Display-Medium, SemiBold, Bold, ExtraBold, Black (wide, for headlines); Text-Thin, ExtraLight, Light, Regular, Medium, SemiBold, Bold, ExtraBold, Black.

## Elements

The time after a name is its natural length.

### text
Fields: `text` (`|` or a new line breaks the line; long text wraps by itself) or `lines`, `size` (px at 1080, default 104 wide, 120 tall), `width` (0 to 1, default 0.86), `font`, `color`, `accent`, `box` (true or a color), `pace` (slow, normal, fast).

`text/fade_up` Fade Up · `text/blur_in` Blur In · `text/pop` Pop · `text/drop_in` Drop In · `text/spin_in` Spin In · `text/mask_reveal` Mask Reveal · `text/random` Random Reveal · `text/typewriter` Typewriter · `text/word_slide` Word by Word · `text/rise_line` Line by Line · `text/approach` Toward Camera · `text/grow` Grow · `text/shadow_reveal` From the Shadows · `text/rack_focus` Rack Focus · `text/light_sweep` Light Sweep · `text/echo_zoom` Echo Zoom · `text/rise_up` Rise Up · `text/tilt_in` Tilt In · `text/flash_in` Flash In · `text/slam_in` Slam · `text/slide_in` Cinematic Slide · `text/flicker_in` Neon Flicker · `text/focus_in` Deep Focus · `text/drift_in` Drifting Title · `text/cine_title` Cinematic Title · `text/cine_zoom` Cinematic Zoom · `text/tracking` Tracking In · `text/swift_slide` Swift Slide · `text/glitch` Glitch

**Typography sets.** `lines` must have exactly this many lines. `size` is a percent (default 140).

| Element | Name | Lines | Example |
|---|---|---|---|
| `text/ty_legacy` | Half Century | 3 | Since 1977: / Half a Century of / Engineering Heritage |
| `text/ty_divider` | Divider Line | 3 | SINCE 1977 / Half a Century of / Engineering Heritage |
| `text/ty_sidebar` | Side Accent Bar | 3 | Since 1977 / Half a Century of / Engineering Heritage |
| `text/ty_accent` | Accent Word | 3 | Since 1977: / Half a Century of / Engineering Heritage |
| `text/ty_layers` | Three Tiers | 3 | EST. 1977 / Half a Century Legacy / Engineering built on trust, generation after generation |
| `text/ty_number` | 50 Years | 3 | 50 / YEARS / Half a century of engineering heritage |
| `text/ty_tracking` | Tracking Reveal | 3 | Since 1977 / Engineering Heritage / half a century of experience |
| `text/ty_underline` | Underlined | 3 | Since 1977: / Half a Century of / Engineering Heritage |
| `text/ty_frame` | Framed Title | 3 | HALF A CENTURY LEGACY / Engineering / 1977 — 2027 |

### counter
Fields: `from`, `to`, `count` (seconds of counting), `decimals`, `prefix`, `suffix`, `label`, `size` (percent), `font`, `color`, `accent`. Some carry sample labels, so always set `label`; `info` shows the rest.

`counter/ct_basic` Counter · `counter/ct_label` Labeled Counter · `counter/ct_price` Price · `counter/ct_percent` Percent Ring · `counter/ct_rating` Rating · `counter/ct_timer` Stopwatch · `counter/ct_countdown` Countdown · `counter/ct_progress` Ad Timer Bar · `counter/ms_area` Area (m²) · `counter/ms_height` Height · `counter/ms_floors` Floor Count · `counter/ms_dist` Distance · `counter/ms_price` Price per m²

### shape
Fields: `accent` (main color), `color`, `label` (subscribe button), `size` (percent, default 160).

`shape/sh_arrow` Arrow 3 s · `shape/sh_arrow_curve` Curved Arrow 3 s · `shape/sh_arrow_loop` Loop Arrow 3 s · `shape/sh_arrow_point` Pointing Arrow 5.5 s · `shape/sh_circle` Circle Around 3 s · `shape/sh_scribble` Scribble Circle 3 s · `shape/sh_box` Box Around 3 s · `shape/sh_corners` Corner Frame 3 s · `shape/sh_underline` Underline 3 s · `shape/sh_cross` Cross Out 3 s · `shape/sh_cursor` Cursor Click 3 s · `shape/sh_subscribe` Subscribe Button 3.7 s · `shape/sh_like` Like 3 s · `shape/sh_bell` Notification Bell 5.5 s · `shape/sh_check` Check Mark 3 s · `shape/sh_line` Line 1.9 s · `shape/sh_burst` Burst 1.1 s · `shape/sh_sparkle` Sparkle 1.9 s · `shape/sh_ripple` Ripple Rings 1.7 s · `shape/sh_speed` Speed Lines 1.5 s · `shape/sh_confetti` Confetti 2.4 s

### loc: pins and callouts
Fields: `label`, `sub`, `accent`, `box` (color), `color`, `size` (percent, default 160). Move them with `x` and `y`.

`loc/pin` Location Pin · `loc/pin_radar` Radar Dot · `loc/pin_flag` Flag · `loc/pin_round` Round Pin · `loc/callout` Callout · `loc/label3d` 3D Label · `loc/box3d` Boxed Label · `loc/pill3d` Pill Tag · `loc/title3d` Title Card · `loc/ms3_height` 3D Height Arrow · `loc/ms3_floors` 3D Floor Pointer · `loc/ms3_area` Area Tag (m²)

### map
One map shows one place, in the FLUX colors. Fields: `places` (a list with one entry: a city or country name, or `{"name":"Site","lat":41.1,"lon":28.7}`), `travel` (seconds), `unit` (km, mi), `grid`, `labels`, `distance` (true or false). A map fills the frame, so use it as a scene's first layer.

**Street level:** add `"street": true` to `globe`, `pin` or `nearby`. Real streets, parks, water and rail lines are downloaded from OpenStreetMap and kept for later runs.

- `places`: an address or place name (`"Galata Kulesi, İstanbul"`), or `{"name","lat","lon"}`. `name` is the label. `{"name":"Our shop","find":"Istiklal Cd. 10, Beyoglu"}` searches one text and shows another. `icon`: gen, hosp, uni, metro, train, tram, bus, school, mall, road.
- `check` prints which address the text matched.
- Street scenes in one video show the same project and share their map, so a `globe` cuts well to a `nearby`.

**`map/nearby`:** `show` (list of rail, uni, school, hosp, mall, bus, road; default rail, hosp, uni, road), `each` (1 or 2 of every kind), `within` (km, 0.3 to 10, default 5), `skip` (parts of names to leave out), `names` (`{"name on the map":"name to show"}`). At most 6 places, nearest first. Give the scene about 2.5 s plus 1 s for each place.

- `map/globe` Globe spins and stops on one place. 9.9 s
- `map/country` One country is highlighted. 5.8 s
- `map/pin` A pin drops on one place. 5.4 s
- `map/nearby` One project and the places around it, with distances (street level). about 8 s

### bg
Fields: `colors` (3: main, second, dark). Use as `bg` or as a layer.

`bg/bg_mood` Mood Lighting · `bg/bg_aurora` Aurora · `bg/bg_pastel` Pastel Gradient · `bg/bg_bokeh` Bokeh Lights · `bg/bg_rays` Cartoon Rays · `bg/bg_dots` Pop Dots · `bg/bg_stripes` Stripes · `bg/bg_hand` Hand Drawn · `bg/bg_glitch` Glitch · `bg/bg_vhs` VHS · `bg/bg_grid` Retro Grid · `bg/bg_grain` Grainy Gradient · `bg/bg_waves` Layered Waves · `bg/bg_marble` Liquid Marble · `bg/bg_rings` Ring Pulse · `bg/bg_shapes` Floating Shapes · `bg/bg_tech` Tech Grid

### overlay
Field: `amount` (0 to 100, default 60).

`overlay/ov_grain` Film Grain · `overlay/ov_dust` Dust & Hair · `overlay/ov_scratch` Film Scratches · `overlay/ov_grunge` Grunge Pulse · `overlay/ov_paper` Paper Texture · `overlay/ov_ink` Ink Bleed Edges · `overlay/ov_leak` Light Leak · `overlay/ov_vhs` VHS Tape · `overlay/ov_static` TV Static · `overlay/ov_anam` Anamorphic Flare · `overlay/ov_prism` Prism Light · `overlay/ov_bokeh` Bokeh Drift · `overlay/ov_rays` Light Rays · `overlay/ov_sparkle` Sparkle Glints · `overlay/ov_vignette` Vignette · `overlay/ov_letterbox` Cinema Bars · `overlay/ov_gate` Film Gate · `overlay/ov_rec` Viewfinder REC · `overlay/ov_motes` Floating Motes · `overlay/ov_tint` Color Glow

### fx: hand-drawn effects
Fields: `color`, `accent`.

`fx/fx_lightning` Electric 1.5 s · `fx/fx_bolt` Lightning Bolt 1.2 s · `fx/fx_arc` Energy Arc 1.1 s · `fx/fx_dash` Energy Dashes 1.2 s · `fx/fx_charge` Power Charge 1.7 s · `fx/fx_fire` Fire 4 s · `fx/fx_explosion` Explosion 1.8 s · `fx/fx_spark` Spark 1 s · `fx/fx_impact` Impact 1.2 s · `fx/fx_smoke` Smoke Puff 1.8 s · `fx/fx_dust` Dust Cloud 1.7 s · `fx/fx_splash` Liquid Splash 1.6 s · `fx/fx_slash` Slash 0.9 s

### band: scrolling line
Fields: `text`, `color`, `box`. Settings such as height and speed are in `info band/band_custom`.

`band/band_custom` Custom text

### image
`{"use":"image","src":"logo.png"}` with `fit` (cover, contain) and `radius` (px). It fades in. Make a logo small with `scale`.

### sfx
`shutter` 0.37 s · `shutter_burst` 1.22 s · `film_advance` 0.66 s · `ui_click` 0.19 s · `typewriter` 4.16 s · `type_bell` 1.6 s · `keyboard` 2.41 s · `bubbles` 0.92 s · `pop` 0.32 s · `boing` 1 s · `flute_rise` 1.68 s · `flute_flow` 2.25 s · `chime` 1.72 s · `sparkle` 1.34 s · `whoosh` 1.26 s · `swoosh_fast` 0.61 s · `riser` 2.78 s · `impact` 1.71 s · `glitch` 0.65 s
