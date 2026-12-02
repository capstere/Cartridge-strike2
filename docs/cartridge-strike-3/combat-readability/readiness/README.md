# Deployment and mobile rendering on the Raspberry Pi

The combined browser build drew the Floor 5 spawn behind the loading screen. The largest cold frame interval after control fell from 4,883 ms to 117 ms. The player reached control 7.99 s later. Tested revisions are main `d161a126` / build `0cd7940a` and combined candidate `8ae00f52` / build `0b49fa15`.

## Start to first action

| Revision and browser state | First text visible between sampled frames | Click to control | Post-control p95 | Largest gap | Gaps >250 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| Main, fresh process | 1–5,717 ms | 11.73 s | 83.3 ms | 4,883 ms | 1 |
| Combined, fresh process | 132–165 ms | 20.85 s | 66.7 ms | 200 ms | 0 |
| Main, warm | first frame–63 ms | 6.21 s | 50.0 ms | 200 ms | 0 |
| Combined, warm | 84–101 ms | 8.70 s | 50.0 ms | 83.4 ms | 0 |

Raspberry Pi 5 Model B Rev 1.1, Chromium 156.0.8078.79 on native Broadcom V3D 7.1.10.2. Floor 5 Solo Endless, seed 42, Assault, Low, 960 × 540 CSS pixels, DPR 0.75. Start followed full menu initialization. The ordinary six-second deployment countdown ran. Keyboard and mouse supplied movement, Rush, slide, ADS, fire, reload and slot switches. All four rifle runs went from 30 rounds to 29 and back to 30. Each revision ran cold once in a new browser process and once warm in the same process, without screen or audio recording. Individual frames, simulation times and stage timestamps are in the receipts. No conclusion about a longer match or the owner's phone follows from these limited windows. [Before samples](baseline-pi.json) · [Combined samples](after/timing.json)

The browser-frame timestamps bound the first positive-opacity observation and the next paint opportunity. The pre-existing start screen allowed HUD and loading states to overlap the first major stall. The combined run showed Preparing characters, Preparing weapons, Preparing visuals and Ready to deploy. HUD entry was at 13.52 s cold. Control additionally required the countdown to expire and the loading screen to dismiss. The driver acquired its read-only renderer reference before Start. An earlier diagnostic version did so during play and induced a multi-second collection pause. Navigation to the ready menu took 18.13 s on main and 14.80 s on the combined build. [Procedure](../../../../tools/combat-readiness-browser.mjs)

A separate readiness-only run on source `05a8ad9` moved the maximum cold gap to 167 ms before the weapon changes were combined. Its cold click-to-control time was 18.94 s. A second integrated cold/warm pair on `76cf65ff` / `7ee1f015` measured 200/83.4 ms maxima and 20.85/8.70 s to control. [Earlier combined samples](combined-76cf65ff-timing.json) The served JavaScript came from that worktree with main's generated contract. The implementation submits actual transmission, world material/geometry, skinned characters and selected first-person draws, then waits for completed GPU work. Causality for the exact duration of each individual driver operation remains unknown. [Intermediate trial](readiness-only-pi.json)

The separate recorded journeys cover Start, loading, first ADS, fire, reload and a switch to the sidearm. Capture and encoding affect frame pacing. [Before movie](before/journey.mp4) · [Combined movie](after/journey.mp4) · [Before loading](before/loading.jpg) · [Combined loading](after/loading.jpg)

The existing native browser gate also passed delayed engine loading, cancellation, duplicate Enter, timeout, retry with the saved Scout choice, a Classic purchase and return from match results. [Solo gate](../../../../tools/match-flow-browser.mjs)

## Mobile projection and resolution

![The same canvas with its before and after projection](mobile-aspect.jpg)

The phone configuration used desktop Chromium touch and screen emulation on the same Pi GPU, 844 × 390 CSS pixels, DPR 2, Low. A controlled CSS change shrank the actual canvas to 844 × 327.59 while both layout and visual viewports remained 844 × 390. The old 658 × 304 backing and 2.164 camera aspects distorted a calibrated circle to 190 × 160 pixels. The combined build measured the actual surface, set both camera aspects to 2.576 and the backing to 658 × 255. The circle measured 158 × 161 pixels. Normal landscape measured 190 × 190, portrait 268 × 268, and rotation back, fullscreen and resumed landscape each measured 190 × 190 in both versions. This reproduces a controlled mismatch. The cause of the owner's observed physical-phone presentation remains unverified. [Before telemetry and frames](before/viewport.json) · [Combined telemetry and frames](after/viewport.json)

The capture includes browser-reported orientation, resize, visual-viewport and fullscreen changes and a CDP freeze/active request. Backgrounding a second headless tab left the document's visibility state visible. The WebGL loss extension invalidated the old renderer generation and a real restored context completed preparation on generation 1. Native iOS/Android browser chrome, physical screen rotation and genuine phone suspension remain unverified.

![Matched world detail at the three tested density settings](mobile-density.jpg)

| Adaptive scale under the mobile Low cap | Actual buffer | Edge variation | Mean FPS before / combined | Frame p95 before / combined |
| --- | --- | ---: | ---: | ---: |
| 0.55 | 362 × 167 | 0.548 CSS px | 39.7 / 43.9 | 33.4 / 33.4 ms |
| 0.70 | 460 × 212 | 0.483 CSS px | 38.4 / 38.7 | 33.4 / 33.4 ms |
| 1.00 | 658 × 304 | 0.420 CSS px | 31.5 / 33.2 | 33.4 / 33.4 ms |

The full resolution series used the same fixed Floor 5 pose and a 0.78 mobile Low cap. Tests sampled 41 rendered intervals per leg in this order: 0.55, 0.70, 1.00, 0.70, 0.55. Detaching the DevTools session briefly reset device emulation. In each series the first 0.55 leg measured 844 � 303, DPR 1 and a 362 � 129 buffer. The table uses the last matching 0.55 leg (41 frames), both 0.70 legs (82 frames) and the 1.00 leg (41 frames). The natural pictures shown here use the verified 0.70 and 1.00 surfaces. All three circle images have verified 844 � 390 geometry and DPR 2. Raw samples retain the first mismatched leg for inspection. The driver now holds the session and checks the viewport, rectangle, buffer, camera and DPR for each leg and capture. [Matched comparison with excluded leg details](mobile-quality-comparison.json)

Edge variation is radial RMS at a consistent magenta threshold within the middle 72% of the test radius. Raising the adaptive scale from 0.55 to 0.70 improved the measured edge and dropped measured throughput from 43.9 to 38.7 fps in the combined sample. The live governor retains its low reserve of 0.55 for slower devices. The mobile capture used checkout `2dbb3c6e`, which changed a separate HUD probe on top of `8ae00f52`. The served build was `0b49fa15` throughout. [Measurement driver](../../../../tools/combat-viewport-browser.mjs) � [Before images](before/) � [Combined images](after/)

## Independent family admission and reconnect

Two isolated Chromium touch contexts rendered the real family flow in the same tab, using a local TLS authority, disposable credentials and real sockets. The host selected Scout, lost its connection during a displayed Ready preparation, recovered its original seat, and used Ready again. It changed primary, switched to Classic and prepared the issued sidearm. On the change to Compact Arena the fixture withheld the new private offer and cut the socket. The same seat reconnected on world revision 2, replaced offer serial 5 with 6, and started TDM. The incoming Scout prepared the same sniper, sidearm and provisional spawn as the authority issued. Its guest camera at x 27.4, z 10.25 drew 317 material/geometry variants. The server independently rechecked the safe spawn when admitting it. [Full two-client receipt](after/family/late-admission.json)

During a deliberately held guest loading step the host rendered 86 world/view passes and the authority advanced 75 ticks in the same active match. The guest had no active actor during that step. During the subsequent real GPU preparation and admission, 280 simulation ticks elapsed in 4.67 s. The host browser measured 117 frame intervals, p95 83.4 ms and max 183.2 ms. Server execution p95 was 7.24 ms, max 19.12 ms, with 1 above 16.67 ms. Between-tick spacing p95 was 22.57 ms, max 32.54 ms, with 13 above 25 ms. The authority's last recorded loopback RTT was 0 ms. Both browsers and the authority shared this Pi. Internet path latency is unmeasured. The joiner recovered the same seat once more while active and the empty room closed. [Guest preparing](after/family/guest-preparing.jpg) · [Host playing](after/family/host-playing.jpg) · [Admitted guest](after/family/guest-playing.jpg) · [Driver](../../../../tools/combat-live-admission.mjs)
