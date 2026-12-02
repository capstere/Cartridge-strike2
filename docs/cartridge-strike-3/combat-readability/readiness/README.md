# Match readiness on the Raspberry Pi

Floor 5 Solo Endless, seed 42, Assault, Low graphics, 960 × 540 CSS pixels, DPR 0.75. Both trials used local HTTP, a fresh Chromium process, one warm replay in the same process, the ordinary deployment countdown and trusted movement, Rush, slide, ADS, fire, reload and slot switches. Screen and audio recording were off. Raw frame intervals and observed phase transitions are in the linked receipts.

| Source | First loading text visible between frames | Start to control | Largest post-control gap | Post-control gaps above 250 ms |
| --- | --- | --- | --- | --- |
| #84 baseline, fresh | 1–5,717 ms | 11.73 s | 4,883 ms | 1 |
| Readiness changes, fresh | 145–161 ms | 18.94 s | 167 ms | 0 |
| #84 baseline, warm | first frame–63 ms | 6.21 s | 200 ms | 0 |
| Readiness changes, warm | 86–102 ms | 7.92 s | 100 ms | 0 |

The frame bracket starts at the first positive-opacity overlay observation and ends at the following animation frame. A browser-frame timestamp may precede the click within that same frame. The first CSS paint is bounded by these samples. Control requires a visible HUD, a dismissed loading dialog and an expired deployment countdown. In all four runs the rifle used one round and reloaded to 30. The shader trial drew the actual frosted pane, skinned characters and selected kit before admission. This readiness-only build added 7.21 seconds before cold control. The local renderer was Broadcom V3D 7.1.10.2. The browser's read-only CDP renderer lookup took place before Start.

[Original source d161a12 and raw samples](baseline-pi.json) · [Readiness commit 05a8ad9 and raw samples](readiness-only-pi.json)

Both source checkouts in this intermediate A/B still contained #82's generated contract. The source commit in each receipt identifies the JavaScript actually served by the local static server. Use the integrated evidence for the final build and the seven-weapon presentation.
