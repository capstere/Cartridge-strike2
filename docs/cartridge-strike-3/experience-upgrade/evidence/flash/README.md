# Flash grenade gameplay evidence

Native Raspberry Pi Chromium recorded continuous game frames for protocol 23 build `dc06083c8fcdcdeefe6d1e615d7aa70764ebd0a1abe0ea92c23659b33ab650fd`. The layout was 960 × 540 desktop or 844 × 390 touch-emulated landscape at device scale .75. The capture driver placed a live grenade within the fully exposed range. Normal grenade detonation, line of sight, facing, simulation time and browser presentation still decided the result. The multiplayer fixture used two independent browser clients connected to one isolated authority. The distant peer remained at opacity zero in both runs.

| Case | Exact white pixels at the peak | Recording |
| --- | --- | --- |
| Solo desktop | 291,600 of 291,600 | [Video](solo-desktop.mp4) · [Uncompressed peak](solo-desktop-peak.png) |
| Multiplayer desktop | 291,600 of 291,600 | [Video](online-desktop.mp4) · [Uncompressed peak](online-desktop-peak.png) |
| Multiplayer emulated touch | 185,469 of 185,469 | [Video](online-touch.mp4) · [Uncompressed peak](online-touch-peak.png) |
| Solo emulated touch with Reduced flash | Partial image at opacity .45. The world remains visible. | [Video](solo-touch-reduced.mp4) · [Uncompressed peak](solo-touch-reduced-peak.png) |

The [recording receipt](flash.json) preserves the sampled frame timestamps, simulation-time recovery readings and media digests. Recovery samples decreased monotonically from peak to zero and included intermediate vision in every case. The video segments preserve the compositor's frame timing and are silent. [Audio evidence](../../AUDIO.md) measures the linked detonation transient, direction-independent hearing attenuation, Reduced flash, and the decay independently using browser PCM. Physical phone/display and speaker onset have not been measured.
