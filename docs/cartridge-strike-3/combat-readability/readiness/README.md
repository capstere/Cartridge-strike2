# Deployment and mobile rendering on the Raspberry Pi

A fresh Chromium process on the Pi drew the required Floor 5 assets behind the loading screen. The largest cold frame interval after control fell from 4,883 ms to 116.7 ms. Control arrived 8.50 seconds later. The measurements compare main `d161a126` / build `0cd7940a` with public candidate `eb3f1b23` / build `355e2320`.

## Start to first action

| Revision and browser state | First text visible between sampled frames | Click to control | Post-control p95 | Largest gap | Gaps >250 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| Main, fresh process | 1–5,717 ms | 11.73 s | 83.3 ms | 4,883 ms | 1 |
| Final candidate, fresh process | 168–185 ms | 20.23 s | 66.6 ms | 116.7 ms | 0 |
| Main, warm | first frame–63 ms | 6.21 s | 50.0 ms | 200 ms | 0 |
| Final candidate, warm | 70–86 ms | 8.69 s | 50.0 ms | 100.0 ms | 0 |

Raspberry Pi 5 Model B Rev 1.1, Chromium 156.0.8078.79 on native Broadcom V3D 7.1.10.2. Floor 5 Solo Endless, seed 42, Assault, Low, 960 × 540 CSS pixels, DPR 0.75. Start followed full menu initialization. The ordinary six-second deployment countdown ran. Keyboard and mouse supplied movement, Rush, slide, ADS, fire, reload and slot switches. All four rifle runs went from 30 rounds to 29 and back to 30. Each revision ran cold once in a new browser process and once warm in the same process, without screen or audio recording. Individual frames, simulation times and stage timestamps are in the receipts. No conclusion about a longer match or the owner's phone follows from these limited windows. [Before samples](baseline-pi.json) · [Combined samples](after/timing.json)

The first two frame timestamps bound the first positive-opacity observation and the next paint opportunity. The main loading screen overlapped the first major stall. The final candidate presented each preparation stage before control. Its cold HUD appeared at 14.03 s. Control required the six-second countdown and a dismissed loading screen. The driver acquired its renderer reference before Start. An earlier diagnostic which acquired it during play induced a separate collection pause. Navigation to the ready menu took 18.13 s on main and 15.02 s on the final candidate. [Procedure](../../../../tools/combat-readiness-browser.mjs)

A readiness-only worktree at `05a8ad9` reached control in 18.94 s with a 167 ms maximum cold gap. It served main's generated contract. Integrated build `7ee1f015` measured 200 ms cold and 83.4 ms warm. A later integrated build `0b49fa15` measured 116.7 and 66.8 ms. The candidate submits actual transmission, world material/geometry, skinned characters and selected first-person draws, then waits for completed GPU work. [Early trial](readiness-only-pi.json) · [Earlier integrated trial](combined-76cf65ff-timing.json)

The separate recorded journeys cover Start, loading, first ADS, fire, reload and a switch to the sidearm. Capture and encoding affect frame pacing. [Before movie](before/journey.mp4) · [Combined movie](after/journey.mp4) · [Before loading](before/loading.jpg) · [Combined loading](after/loading.jpg)

The existing native browser gate also passed delayed engine loading, cancellation, duplicate Enter, timeout, retry with the saved Scout choice, a Classic purchase and return from match results. [Solo gate](../../../../tools/match-flow-browser.mjs)

## Windows software rendering

A cold Windows CI desktop using SwiftShader previously exhausted its 120-second seat reservation on Floor 5. The same full map, Low setting, 1280 × 720 window and 320 × 180 render buffer reproduced that failure on the Pi's CPU renderer. The integrated build prepares the real offered spawn, textures, skinned characters, glass and equipped weapons before admission. It uses the original full-map preparation on accelerated drivers.

The hosted Windows browser reached the game 88.29 s after the loading dialog opened. Mouse look, movement, firing, the reload HUD, fullscreen and leaving the other player in the room passed. Its first animation interval after mouse capture took 1.80 s. On the Pi CPU rasterizer, the integrated build took 96.46 s to admit the player. Its longest interval after mouse capture took 1.52 s, with 3 of 7 intervals above 250 ms. CPU rendering can still feel jerky. The two trials use separate machines and the Pi's hardware timings are recorded above. [Software-renderer measurements and build identities](software-lan.json) · [Windows job](https://github.com/capstere/Cartridge-strike2/actions/runs/46963083990/job/143756310579)

## Mobile projection and resolution

![The same canvas with its before and after projection](mobile-aspect.jpg)

The phone configuration used desktop Chromium touch and screen emulation on the same Pi GPU, 844 × 390 CSS pixels, DPR 2, Low. A controlled CSS change shrank the actual canvas to 844 × 327.59 while both layout and visual viewports remained 844 × 390. The old 658 × 304 backing and 2.164 camera aspects distorted a calibrated circle to 190 × 160 pixels. The combined build measured the actual surface, set both camera aspects to 2.576 and the backing to 658 × 255. The circle measured 158 × 161 pixels. Normal landscape measured 190 × 190, portrait 268 × 268, and rotation back, fullscreen and resumed landscape each measured 190 × 190 in both versions. This reproduces a controlled mismatch. The cause of the owner's observed physical-phone presentation remains unverified. [Before telemetry and frames](before/viewport.json) · [Combined telemetry and frames](after/viewport.json)

The capture includes browser-reported orientation, resize, visual-viewport and fullscreen changes and a CDP freeze/active request. Backgrounding a second headless tab left the document's visibility state visible. The WebGL loss extension invalidated the old renderer generation and a real restored context completed preparation on generation 1. Native iOS/Android browser chrome, physical screen rotation and genuine phone suspension remain unverified.

![Matched world detail at the three tested density settings](mobile-density.jpg)

| Adaptive scale under the mobile Low cap | Actual buffer | Edge variation | Mean FPS before / combined | Frame p95 before / combined |
| --- | --- | ---: | ---: | ---: |
| 0.55 | 362 × 167 | 0.548 CSS px | 39.7 / 41.0 | 33.4 / 33.4 ms |
| 0.70 | 460 × 212 | 0.483 CSS px | 38.4 / 36.7 | 33.4 / 33.4 ms |
| 1.00 | 658 × 304 | 0.420 CSS px | 31.5 / 33.2 | 33.4 / 33.4 ms |

The same fixed Floor 5 pose used a 0.78 mobile Low cap. Each run sampled 41 rendered intervals at 0.55, 0.70, 1.00, 0.70 and 0.55. Main's first 0.55 leg measured 844 × 303 with DPR 1 after the probing session detached. The final candidate kept its session attached and verified all five legs at 844 × 390, DPR 2. To pair the same legs, the table uses the last 0.55 sample, both 0.70 samples and the 1.00 sample on both builds. The diagnostic circle images cover all three densities. [Matched samples and exclusion](mobile-quality-comparison.json) · [Final browser telemetry](after/viewport.json)

Edge variation is radial RMS at a consistent magenta threshold within the middle 72% of the test radius. The calibrated circle's edge improved at higher density. The governor retains a 0.55 reserve for slower devices. The source and screenshots did not establish the settings or browser state of the owner's phone.

## Two family clients

Two real Chromium clients entered an isolated TLS family room on the Pi. The host interrupted a lobby Ready operation, reconnected with the same seat and could ready again. A map change lost a private kit reply. Reconnection requested a new serial (5 to 6) and received the correct new map and class. Classic used the server's own team anchor. [Server and browser observations](after/family/late-admission.json)

During a held TDM guest preparation the host rendered 86 frames and the authority advanced 75 ticks. The guest had no active actor and could not control a unit. During subsequent real preparation and admission the server ran 281 ticks over 4.68 seconds. Host frames had a p95 of 66.8 ms and a maximum of 200.0 ms. Server execution p95 was 6.56 ms and the maximum was 13.71 ms, and every sampled tick finished within 16.67 ms. The interval between ticks peaked at 40.97 ms. The guest received the prepared Scout primary, backup and position, recovered the same seat after another disconnect and left the room empty. Both clients and the authority shared this Pi. [Guest preparing](after/family/guest-preparing.jpg) · [Host playing](after/family/host-playing.jpg) · [Guest admitted](after/family/guest-playing.jpg) · [Driver](../../../../tools/combat-live-admission.mjs)
