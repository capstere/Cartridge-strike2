# HE and equipped knife on Raspberry Pi 5

[Touch comparison sheet](touch-comparison.webp)

| Rendered Floor 5 Solo | Before | After |
| --- | --- | --- |
| Clean HUD, manual FIRE, touch emulation, Low | [Play original](before/touch-low.mp4) | [Play candidate](after/touch-low.mp4) |
| Desktop, Standard | [Play original](before/desktop-standard.mp4) | [Play candidate](after/desktop-standard.mp4) |

Before uses `3a512f123073408af24e5068d7860b3245424197`, build `ee299eb268f8894b1e8ec73fa595f9c234ed27c5811e924b33f5dd273600018c`. After uses `5469828b46036f45b99bb929ab2bc29bb0f8b1e1`, tree `2932923ec87dc5ffda951e9a0dbcd5cf01d22135`, build `a1a8f1be44f5c77e4d4c940685c2e646346e6f17141cccf5f948f29bcf7291d9`. The candidate commit `6c1b6998fb4d799af10317d277b9eed4615f6191` has the same Git tree. Both report protocol 26. The Pi ran Chromium 156.0.8078.79 with Broadcom V3D 7.1.10.2. The 844 × 390 touch viewport used a 658 × 304 WebGL buffer. The desktop viewport and buffer were both 960 × 540. The complete gameplay frame and original HUD are visible in each clip.

The videos run at 20 captured frames per simulation second. The accepted HE is first visible 0.45 s into the clip. WEAPON changes primary → pistol → knife at 2.75 and 3.30 s. Manual swings occur at 4.05 and 4.75 s. Each 5.5-second clip keeps the HUD and uses silent video. The separate timing run unlocks the ordinary audio path and counts active voices.

## Client timings

The [measurement plan](measurement-plan.md) fixes the gates before tuning. The matched scenario uses the actual Floor 5 office, ten stationary actors with non-player inputs disabled, a 76° field of view, a fixed render buffer and the real HUD/event consumers. The local Solo game generates accepted detonations at a controlled position 4.63 m ahead of the same view. Manual knife strikes run through the normal fire input. Source position, camera, fixed simulation step, settings and weapon selection match in both runs. The test recorded rAF between successive rendered frames. The CPU submission column records elapsed main-thread time in the input, simulation, HUD and rendering call, including any synchronous driver wait. The raw files retain every sample. Capture, encoding and pixel readback run separately.

| Profile | Window | Before p50 / p95 / p99 / max, ms | After p50 / p95 / p99 / max, ms | Frames >50 ms, before / after |
| --- | --- | --- | --- | --- |
| touch-low | Idle | 16.7 / 33.3 / 66.6 / 83.4 | 16.7 / 33.3 / 33.4 / 50 | 3 / 0 |
| touch-low | First HE | 16.7 / 33.3 / 66.7 / 66.7 | 16.7 / 33.4 / 66.7 / 66.7 | 1 / 1 |
| touch-low | Single HE | 16.7 / 33.3 / 33.4 / 33.4 | 16.7 / 16.8 / 33.4 / 33.4 | 0 / 0 |
| touch-low | Four simultaneous HEs | 16.7 / 33.3 / 49.9 / 50 | 16.7 / 33.3 / 33.4 / 33.4 | 0 / 0 |
| touch-low | First knife swing | 16.7 / 33.3 / 33.4 / 33.4 | 16.7 / 16.7 / 16.7 / 16.7 | 0 / 0 |
| touch-low | Knife swing | 16.7 / 16.7 / 16.8 / 33.4 | 16.7 / 16.7 / 33.3 / 33.3 | 0 / 0 |
| touch-low | Twelve HEs | 16.7 / 33.4 / 50 / 66.7 | 16.7 / 50 / 50.1 / 66.6 | 1 / 2 |
| desktop-standard | Idle | 33.4 / 50.1 / 50.1 / 66.7 | 33.4 / 50.1 / 50.1 / 66.7 | 16 / 19 |
| desktop-standard | First HE | 33.4 / 50 / 50.1 / 50.1 | 33.4 / 50.1 / 50.1 / 50.1 | 2 / 6 |
| desktop-standard | Single HE | 33.4 / 50 / 50.1 / 66.7 | 33.4 / 50.1 / 50.1 / 83.4 | 9 / 22 |
| desktop-standard | Four simultaneous HEs | 33.4 / 50.1 / 66.7 / 66.7 | 33.4 / 50.1 / 50.1 / 50.1 | 17 / 14 |
| desktop-standard | First knife swing | 33.4 / 50.1 / 50.1 / 50.1 | 33.4 / 50 / 50.1 / 50.1 | 2 / 1 |
| desktop-standard | Knife swing | 33.4 / 50.1 / 50.1 / 50.1 | 33.4 / 50.1 / 50.1 / 83.3 | 10 / 10 |
| desktop-standard | Twelve HEs | 33.5 / 50.1 / 83.4 / 99.9 | 33.4 / 50.1 / 50.1 / 50.1 | 15 / 11 |

| Profile | Cold navigation to ready hook, s | Cancellable deployment preparation, s | First HE rAF / CPU submission, ms | First swing rAF / CPU submission, ms |
| --- | --- | --- | --- | --- |
| touch-low | 14.49 → 15.31 | 11.27 → 11.99 | 33.2 / 30.4 → 16.7 / 21 | 16.7 / 14.2 → 16.7 / 14.4 |
| desktop-standard | 15.15 → 15.35 | 11.35 → 12.35 | 50 / 53 → 16.6 / 22.2 | 16.6 / 15.6 → 16.7 / 14.6 |

The fixed washout advances another 24 unmeasured simulation frames after each HE window. Each next window asserts zero active legacy, general-particle and HE instances. Quantization on the 60 Hz compositor can alternate 49.9, 50.0 and 50.1 ms. The raw >50 ms counts above include 50.1 ms values. [Paired distributions and gates](comparison.json) · [Baseline samples and resources](before/measurements.json) · [Candidate samples and resources](after/measurements.json)

The Standard client produced one 83.4 ms warm HE interval at smoke age 1.27 s. Its main-thread submission took 11.5 ms. The same frame in the other three warm HE windows took 33.3, 50.1 and 49.9 ms. One 83.3 ms knife interval occurred 0.77 s after input, after the 0.42 s swing had finished. Its submission took 12.9 ms. At first release of four HEs, every baseline repetition took 66.6–66.7 ms. The candidate's four onset intervals were 16.6, 49.9, 50.0 and 16.7 ms.

A separate run held the world and late-smoke age constant and alternated the HE mesh on/off in four matched pairs. Across 64 frames per condition, both had a 33.4 ms median and 50.1 ms p95. Visible/hidden maxima were 66.7/50.1 ms and main-thread p95 was 10.8/10.6 ms. The original 83.4 ms interval did not recur. Chromium exposed no hardware GPU timer. These samples identify no repeatable effect-induced stall over 50 ms. The individual scheduling/driver spike remains unattributed. [Paired late-smoke controls](after/late-smoke-control.json)

## Retained resources and visible phases

| Profile | Prepared → first HE programs, before / after | Four-HE peak draw calls, before / after | Twelve-HE peak draw calls, before / after | Twelve-HE audio voice high water, before / after | First knife selection max before / after, ms |
| --- | --- | --- | --- | --- | --- |
| touch-low | 134 → 135 / 139 → 139 | 397 / 301 | 589 / 301 | 48 / 48 | 233.3 / 33.2 |
| desktop-standard | 156 → 157 / 162 → 162 | 364 / 268 | 556 / 268 | 36 / 36 | 266.7 / 50.1 |

The candidate retained one prepared HE batch. Twelve same-tick detonations occupied at most four burst slots. The single, four-HE and saturation windows returned to their pre-action program, texture and geometry totals. After first knife selection, subsequent manual swings retained those counts. The selection row includes all model/fitting and scene work. The candidate also counts WebGL program links and buffer/texture creations directly after preparation. Every measured attack, first selection and swing was checked for new driver allocations. Three additional real Solo restarts each clear a saturated twelve-detonation presentation and return to zero live instances.

The separate landmark pass compares world pixels at the same camera and simulation time with the transient meshes enabled and hidden. Two hidden control draws must match byte for byte. It checks a bright office, dark room, a near-camera mid-air burst, Reduced flash and motion, a solid wall, the Meltem tavern roof and the covered space below it. A nonzero event and active instance count are required even for the two occluded sources. The coverage is the visible output above an 8/255 channel threshold. Hardware fragment-invocation counts were unavailable. [Baseline framebuffer results](before/landmarks.json) · [Candidate framebuffer results](after/landmarks.json)

| Candidate scene | Onset, % | 0.2 s, % | 0.6 s, % | 1.5 s, % | 2.4 s, % |
| --- | ---: | ---: | ---: | ---: | ---: |
| office | 0.71 | 1.48 | 0.62 | 0.70 | 0.00 |
| near | 1.39 | 5.98 | 3.07 | 1.26 | 0.00 |
| cargo-lift | 0.72 | 1.05 | 0.60 | 1.41 | 0.00 |
| reduced-flash-motion | 0.05 | 1.90 | 0.64 | 1.72 | 0.00 |
| behind-cover | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| tavern-roof | 0.77 | 1.93 | 1.10 | 1.25 | 0.00 |
| below-tavern-roof | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |

Each effect finished with zero active instances. The paired recordings and framebuffer measurements cover Pi Chromium. Physical iPhone/Android input, native handset GPU timing, controller feel, subjective listening and owner visual preference remain unmeasured.

## Reproduction

Serve the selected, built checkout with a loopback static server. Run the browser harnesses sequentially for each checkout, using its server origin and source root. The tools use the repository Playwright install or an explicit path to its `index.mjs`.

```sh
FPS_TEST_ORIGIN=http://127.0.0.1:8765 CS3_SOURCE_ROOT="$PWD" CS3_COMBAT_OUTPUT=/tmp/cs3-client node tools/combat-polish-client.mjs
FPS_TEST_ORIGIN=http://127.0.0.1:8765 CS3_COMBAT_OUTPUT=/tmp/cs3-landmarks node tools/combat-polish-landmarks.mjs
FPS_TEST_ORIGIN=http://127.0.0.1:8765 CS3_SOURCE_ROOT="$PWD" CS3_COMBAT_OUTPUT=/tmp/cs3-smoke-control CS3_COMBAT_PROFILE=desktop-standard node tools/combat-polish-client.mjs --late-smoke
```
