# Rendered mobile HUD comparison

These full frames come from the playable Floor 5 Solo game on Pi Chromium with emulated touch. Each row shows the same scene at the same scale. Select a frame to open it at full resolution.

| Fixed scene | Before | After |
| --- | --- | --- |
| Operations Office, holding the movement stick past Rush | [![Before view of office](office-before.webp)](office-before.webp) | [![After view of office](office-after.webp)](office-after.webp) |
| Cargo Lift, critical health, active AIM, manual FIRE, contested zone and ready UAV | [![Before view of lift aim](lift-aim-before.webp)](lift-aim-before.webp) | [![After view of lift aim](lift-aim-after.webp)](lift-aim-after.webp) |
| Direct grenade preparation and active UAV timer | [![Before view of grenade](grenade-before.webp)](grenade-before.webp) | [![After view of grenade](grenade-after.webp)](grenade-after.webp) |
| Short landscape viewport with 25% larger HUD glyphs | [![Before view of larger text](larger-text-before.webp)](larger-text-before.webp) | [![After view of larger text](larger-text-after.webp)](larger-text-after.webp) |

## Results

The baseline is `5ded8733`, build `2c9cd768`. The preview runtime is `9836ae9c`, build `ee299eb2`. Both use protocol 26. The Office match score reads 81–11, the separate zone score reads 140–16, the weapon holds 18 of 150 rounds and bonus progress reads 2/3, 2/5 and 2/8.

| At 844 × 390 CSS pixels | Before | After |
| --- | ---: | ---: |
| HUD equivalent opaque share of the viewport | 25.10% | 14.91% |
| Pixels above 80% effective opacity | 24.27% | 4.43% |
| Match header height | 39.89 px | 35.89 px |
| Owned-zone panel height | 45 px | 23.8 px |
| First locked bonus field height | 44 px | 23.09 px |
| First bonus touch target height | 44 px | 44 px |
| Minimap canvas | 108 × 76.17 px | 108 × 76.17 px |

All nine default action buttons retained their bounds. The Rush rim and thumb retained their original gold colours. The underlying Office world matched across all 1,316,640 captured pixels. The desktop scene also matched pixel for pixel. Switching to Full preserved panel and control rectangles and all values. The Full pair differed in 3,683 pixels in the two killfeed text rows with 1,312,957 pixels equal.

The 25% larger labels still fit the short screen. The expanded zone score wraps to a second line. Both killfeed rows clear TYPE, manual FIRE and the zone. Direct grenade preparation leaves four CSS pixels between its trajectory caption and the entire bonus target row. The twelve candidate glyph samples ranged from 11.6 to 18.0 on the bright scene and from 12.6 to 18.5 on the darker scene using the contrast method below. Physical iPhone readability and touch feel await testing.

## Capture method

A seeded ten-operator Endless Action match uses the shipping renderer, fonts, touch controls and HUD presenter. The capture driver places the player in two walkable Floor 5 locations and sets a reproducible snapshot of inventory, score, health, armour and clock. Paired frames share the same world pose, actors, aim, weapon, time, FOV and render buffer. Two controlled kill events go through the normal feed. Real touch events operate the floating stick, AIM, grenade and UAV. Placing an operator from each team in Technical Storage makes the game report the contested zone. Dedicated input replays cover simultaneous actions and cancellation.

The main pictures are 1688 × 780 device pixels at 844 × 390 CSS pixels and DPR 2. A Chromium safe-area override reaches the actual CSS `env()` values of 47 px on both sides and 21 px at the bottom. The 667 × 320 CSS-pixel surface uses top/right/bottom/left insets of 14/24/15/26 px. Its text-size stress case enlarges all visible HUD text runs by 25% while leaving viewport and touch coordinates fixed. Native iOS Dynamic Type remains untested.

For effective opacity, the driver renders the same stationary HUD over separate white and black canvas mattes. For each device pixel, effective opacity is one minus the mean RGB difference divided by 255. Averaging over the entire frame measures an equivalent fully opaque percentage of the viewport. The diagnostic mattes are used for measurement only. All linked frames use the real, unaltered world. The lossless WebP exports retain every captured RGB pixel.

A second compositor sample removes only label glyph fill while retaining each label's text shadow and real background. The receipt gives the 90th percentile of observed relative-luminance contrast among changed pixels in twelve text runs on each backdrop. This measures the rendered interiors of the glyphs in these two scenes. Colour perception, glare and hand-held readability still need a device playtest.

The [machine-readable measurements](rendered.json) include the source commit, full build ID, protocol, browser/GPU, controls, score and state text, bonus fields, target rectangles, safe-area values, text fitting and raw image fingerprints. The [capture driver](../../../../tools/mobile-clean-render.mjs) can run against either checkout after installing the locked browser tooling. Serve the checkout on localhost and set `FPS_TEST_ORIGIN`, `CS3_HUD_OUTPUT`, `CS3_HUD_REVISION` and `CS3_HUD_BUILD` before running `node tools/mobile-clean-render.mjs`. Set `CS3_HUD_BASELINE=1` when measuring the older version.
