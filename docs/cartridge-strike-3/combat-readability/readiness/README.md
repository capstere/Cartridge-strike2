# Deployment and mobile rendering on the Raspberry Pi

The combined browser build drew the Floor 5 spawn behind the loading screen. The largest cold frame interval after control fell from 4,883 ms to 200 ms. The player reached control 9.11 s later. Tested revisions are main `d161a126` / build `0cd7940a` and combined candidate `76cf65ff` / build `7ee1f015`.

## Start to first action

| Revision and browser state | First text visible between sampled frames | Click to control | Post-control p95 | Largest gap | Gaps >250 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| Main, fresh process | 1–5,717 ms | 11.73 s | 83.3 ms | 4,883 ms | 1 |
| Combined, fresh process | 132–165 ms | 20.85 s | 66.7 ms | 200 ms | 0 |
| Main, warm | first frame–63 ms | 6.21 s | 50.0 ms | 200 ms | 0 |
| Combined, warm | 84–101 ms | 8.70 s | 50.0 ms | 83.4 ms | 0 |

Raspberry Pi 5 Model B Rev 1.1, Chromium 156.0.8078.79 on native Broadcom V3D 7.1.10.2. Floor 5 Solo Endless, seed 42, Assault, Low, 960 × 540 CSS pixels, DPR 0.75. Start followed full menu initialization. The ordinary six-second deployment countdown ran. Keyboard and mouse supplied movement, Rush, slide, ADS, fire, reload and slot switches. All four rifle runs went from 30 rounds to 29 and back to 30. Each revision ran cold once in a new browser process and once warm in the same process, without screen or audio recording. Individual frames, simulation times and stage timestamps are in the receipts. No conclusion about a longer match or the owner's phone follows from these limited windows. [Before samples](baseline-pi.json) · [Combined samples](after/timing.json)

The browser-frame timestamps bound the first positive-opacity observation and the next paint opportunity. The pre-existing start screen allowed HUD and loading states to overlap the first major stall. The combined run showed Preparing characters, Preparing weapons, Preparing visuals and Ready to deploy. HUD entry was at 14.63 s cold. Control additionally required the countdown to expire and the loading screen to dismiss. The driver acquired its read-only renderer reference before Start. An earlier diagnostic version did so during play and induced a multi-second collection pause. Navigation to the ready menu took 18.13 s on main and 15.47 s on the combined build. [Procedure](../../../../tools/combat-readiness-browser.mjs)

A separate readiness-only run on source `05a8ad9` moved the maximum cold gap to 167 ms before the weapon changes were combined. Its cold click-to-control time was 18.94 s. The served JavaScript came from that worktree with main's generated contract. The implementation submits actual transmission, world material/geometry, skinned characters and selected first-person draws, then waits for completed GPU work. Causality for the exact duration of each individual driver operation remains unknown. [Intermediate trial](readiness-only-pi.json)

The separate recorded journeys cover Start, loading, first ADS, fire, reload and a switch to the sidearm. Capture and encoding affect frame pacing. [Before movie](before/journey.mp4) · [Combined movie](after/journey.mp4) · [Before loading](before/loading.jpg) · [Combined loading](after/loading.jpg)

## Mobile projection and resolution

![The same canvas with its before and after projection](mobile-aspect.jpg)

The phone configuration used desktop Chromium touch and screen emulation on the same Pi GPU, 844 × 390 CSS pixels, DPR 2, Low. A controlled CSS change shrank the actual canvas to 844 × 327.59 while both layout and visual viewports remained 844 × 390. The old 658 × 304 backing and 2.164 camera aspects distorted a calibrated circle to 190 × 160 pixels. The combined build measured the actual surface, set both camera aspects to 2.576 and the backing to 658 × 255. The circle measured 158 × 161 pixels. Normal landscape measured 190 × 190, portrait 268 × 268, and rotation back, fullscreen and resumed landscape each measured 190 × 190 in both versions. This reproduces a controlled mismatch. The cause of the owner's observed physical-phone presentation remains unverified. [Before telemetry and frames](before/viewport.json) · [Combined telemetry and frames](after/viewport.json)

The capture includes browser-reported orientation, resize, visual-viewport and fullscreen changes and a CDP freeze/active request. Backgrounding a second headless tab left the document's visibility state visible. The WebGL loss extension invalidated the old renderer generation and a real restored context completed preparation on generation 1. Native iOS/Android browser chrome, physical screen rotation and genuine phone suspension remain unverified.

![Matched world detail at the three tested density settings](mobile-density.jpg)

| Adaptive scale under the mobile Low cap | Actual buffer | Edge variation | Mean FPS before / combined | Frame p95 before / combined |
| --- | --- | ---: | ---: | ---: |
| 0.55 | 362 × 167 | 0.548 CSS px | 38.7 / 39.4 | 33.4 / 33.4 ms |
| 0.70 | 460 × 212 | 0.483 CSS px | 38.4 / 39.7 | 33.4 / 33.4 ms |
| 1.00 | 658 × 304 | 0.420 CSS px | 31.5 / 32.8 | 33.4 / 33.4 ms |

The full resolution series used the same fixed Floor 5 pose and a 0.78 mobile Low cap. Tests sampled 41 rendered intervals per leg in the order 0.55, 0.70, 1.00, 0.70, 0.55. Means pool equal-scale legs. Edge variation is the radial RMS at a consistent magenta threshold within the middle 72% of the test radius. The 0.70 setting improved the measured edge with similar pacing in this scene. The low reserve of 0.55 remains available to the existing live governor on slower devices, and a scale of 1.00 still costs visible throughput on this Pi. [Measurement driver](../../../../tools/combat-viewport-browser.mjs) · [Before images](before/) · [Combined images](after/)

## Independent family admission and reconnect

Two isolated Chromium touch contexts rendered the real family flow in the same tab, using a local TLS authority, disposable credentials and real sockets. The host selected Scout, lost its connection during a displayed Ready preparation, recovered its original seat, and used Ready again. It changed primary, switched to Classic and prepared the issued sidearm, then switched map and started Compact Arena TDM. The incoming Scout prepared the same sniper, sidearm and provisional spawn as the authority issued. Its guest camera at x 27.4, z 10.25 drew 311 material/geometry variants. The server independently rechecked the safe spawn when admitting it. [Full two-client receipt](after/family/late-admission.json)

During a deliberately held guest loading step the host rendered 100 world/view passes and the authority advanced 75 ticks in the same active match. The guest had no active actor during that step. During the subsequent real GPU preparation and admission, 364 simulation ticks elapsed in 6.07 s. The host browser measured 153 frame intervals, p95 83.3 ms and max 166.6 ms. Server execution p95 was 6.93 ms, max 14.16 ms, with 0 above 16.67 ms. Between-tick spacing p95 was 19.35 ms, max 39.08 ms, with 12 above 25 ms. The authority's last recorded loopback RTT was 0 ms. Both browsers and the authority shared this Pi. Internet path latency is unmeasured. The joiner recovered the same seat once more while active and the empty room closed. [Guest preparing](after/family/guest-preparing.jpg) · [Host playing](after/family/host-playing.jpg) · [Admitted guest](after/family/guest-playing.jpg) · [Driver](../../../../tools/combat-live-admission.mjs)
