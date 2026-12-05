# Pi client measurement protocol

These limits were fixed before effect tuning. The comparison uses the Pi 5 V3D GPU, a fixed Floor 5 office camera, identical actors and render buffers, seeded Solo and two Chromium profiles. The candidate must preserve the baseline buffer size. Each profile starts a new browser process. The test stops the automatic loop after loading and drives the real game, event consumers, world, skinned viewmodel and HUD with a fixed simulation step. Stationary non-player inputs remove navigation/target-selection noise. The first run measures real cancellable spawn preparation before any measured attack. Events come from ordinary equipped-knife fire or Game.detonateGrenade at fixed visible positions.

| Measure | Gate or reporting method |
| --- | --- |
| Warm client rAF intervals | Single HE and single equipped-knife p95 at most 2 ms over baseline. Four simultaneous HEs at most 4 ms over baseline. Use the same profile, sample windows and percentile method. |
| Stalls | Report every interval over 50 ms and the maximum. No new effect-attributable frame over 50 ms. Use interleaved idle windows, repetition and GPU/resource diagnostics to investigate outliers. |
| Resources | No shader first-use growth for the prepared effect. No per-burst GPU allocations on the candidate. A bounded saturation run must return to the same idle retained resources and zero live effects. |
| Reference measures | Cold start and preparation, first live HE and knife, median/p95/p99/max wall-clock rAF, draw calls, WebGL program/texture/geometry counts, pool high water, audio voices, CSS viewport, actual WebGL buffer, camera FOV and quality. Timing excludes screenshot, encoding and readback. |

Capture clips separately from timing at fixed simulation intervals, preserving the original gameplay canvas and HUD. The clip cadence does not measure FPS. Baseline idle frames may exceed 50 ms on the Pi. This measures a rendered client, with no server tick, transport delay, phone GPU or physical touchscreen claim.
