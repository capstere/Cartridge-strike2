# Pi Floor 5 first-match stall

The published November 30 build `6e91b09c3366ce0291dffbb35bfde40a6f47f001ea35c373d2b5a0deb6566a8e` reproduced the cold stall in native Chromium 156 / V3D on a Raspberry Pi 5. The scenario used regular Solo Endless on Floor 5 with seed 42, the normal deployment countdown, live bots and real keyboard and mouse events. Screen and audio recording were disabled. The audit sampled animation-frame intervals, browser long tasks and live simulation timing. Model, rule, network and audio code stayed the same for every comparison.

## Cause

A browser CPU profile assigned about 3,072 ms of the reported cold pause to `getProgramInfoLog`, called from Three's first uniform access in the glass transmission render pass. An independent probe timed 35 native log calls over 30 ms in a single four-sample linear-sRGB render pass, totaling 3,159 ms. This pass draws through the walls, props, skinned operators and frosted glass. The renderer's neutral-lighting startup compiles the main canvas programs. The offscreen target requires a distinct shader variant. The simulation advanced about 50 ms across the 3.6-second browser gap.

| Run | Largest frame gap | Menu ready after navigation |
| --- | ---: | ---: |
| Fresh browser with the published source and CPU profiling | 3,673 ms | — |
| Next match in the same browser with CPU profiling | 143 ms | — |
| Paired baseline with byte-identical local response for the renderer module | 3,896 ms | 15.73 s |
| Prototype compiling the offscreen program variants | 1,991 ms | 18.48 s |
| Prototype also initializing the newly registered uniform handles up front | 1,917 ms | 18.71 s |

The maximum after pressing Start and waiting for input readiness remained in the 11.75–12.09 s range across the paired runs. The prototypes changed only one response inside the test browser. Both preserved Rush activation, ammo 30→29→30, and showed zero browser exceptions and zero HTTP errors. Both moved some of the cost into initial loading and still left a visible pause. They were rejected.

## Remaining work

In the last diagnostic run, the largest remaining contributions were the previously cold variants for two active skinned operator materials, the back of a DoubleSide frosted door pane and that pane's front in the canvas pass. A separate renderer attempt should warm these exact live variants with restored material and target state. Re-run matched fresh-browser trials with input, count frame gaps over 250 ms, compare menu and deployment readiness, and review the rendered pane, room and operators before proposing release. The results above are for this Pi and desktop input. Mobile emulation, physical-device results and other renderers are open.

[Machine-readable measurements](pi-first-match.json)
