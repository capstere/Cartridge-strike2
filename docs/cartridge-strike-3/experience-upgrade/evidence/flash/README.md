# Flash grenade gameplay evidence

Native Raspberry Pi Chromium recorded continuous game frames for protocol 23 build `dc06083c8fcdcdeefe6d1e615d7aa70764ebd0a1abe0ea92c23659b33ab650fd`. The layout was 960 × 540 desktop or 844 × 390 touch-emulated landscape at device scale .75. The capture driver placed a live grenade within the fully exposed range. Normal grenade detonation, line of sight, facing, simulation time and browser presentation still decided the result. The multiplayer fixture used two independent browser clients connected to one isolated authority. The distant peer remained at opacity zero in both runs.

| Case | Exact white pixels at the peak | Recording |
| --- | --- | --- |
| Solo desktop | 291,600 of 291,600 | [Video](solo-desktop.mp4) · [Uncompressed peak](solo-desktop-peak.png) |
| Multiplayer desktop | 291,600 of 291,600 | [Video](online-desktop.mp4) · [Uncompressed peak](online-desktop-peak.png) |
| Multiplayer emulated touch | 185,469 of 185,469 | [Video](online-touch.mp4) · [Uncompressed peak](online-touch-peak.png) |
| Solo emulated touch with Reduced flash | Partial image at opacity .45. The world remains visible. | [Video](solo-touch-reduced.mp4) · [Uncompressed peak](solo-touch-reduced-peak.png) |

The [recording receipt](flash.json) preserves the sampled frame timestamps, simulation-time recovery readings and media digests. Recovery samples decreased monotonically from peak to zero and included intermediate vision in every case. The video segments preserve the compositor's frame timing and are silent. [Audio evidence](../../AUDIO.md) measures the linked detonation transient, direction-independent hearing attenuation, Reduced flash, and the decay independently using browser PCM. Physical phone/display and speaker onset have not been measured.

## Flash and sound in the same run

The later protocol 23 build `28160d4f84e94a6ba557086345cb37a7a8ee3cf616eb95eb5badd1670211f91b` recorded rendered frames alongside the running game's mix before the limiter. It logged one blast and one ringing voice per exposed player. The recorded visual opacity began 53–87 ms after the sound handler on this Pi under capture load. These are browser timestamps. The native desktop Solo capture had a 3.85 s compositor gap during a concurrent peak screenshot. The two live network recordings had maximum gaps of .32 s and .22 s. Use sampled simulation time for the authored recovery curve.

- [Solo desktop with sound](with-audio/solo-desktop.mp4)
- [Multiplayer desktop with sound](with-audio/online-desktop.mp4)
- [Multiplayer emulated touch with sound](with-audio/online-touch.mp4)
- [Solo emulated touch with Reduced flash and sound](with-audio/solo-touch-reduced.mp4)
- [Event, compositor and audio recording receipt](with-audio/capture.json)

Reproduce the parallel audio and compositor capture with `CS3X_FLASH_CAPTURE_AUDIO=1 node tools/experience-flash-browser.mjs`. The driver reports the version, simulation and capture clocks, the affected player and the other player's rendered exposure. The separate PCM test checks the magnitude of the Reduced flash reduction without mixing in unrelated match sounds.

## Exact candidate recapture

Candidate `0447b56fb5b6306547b2ddcd1f56e3d7dd662f44`, build `6e91b09c3366ce0291dffbb35bfde40a6f47f001ea35c373d2b5a0deb6566a8e`, repeated all four scenarios. The three full exposures were completely white. Reduced flash peaked at .45 and preserved the scene. Both distant peers remained at zero opacity, and each affected player triggered one blast and one ringing voice.

- [Before, peak, recovery and recovered frames](with-audio-0447/recovery-sequence.jpg)
- [Solo desktop](with-audio-0447/solo-desktop.mp4) · [Multiplayer desktop](with-audio-0447/online-desktop.mp4)
- [Multiplayer emulated touch](with-audio-0447/online-touch.mp4) · [Solo emulated touch with Reduced flash](with-audio-0447/solo-touch-reduced.mp4)
- [Exact candidate recording timestamps and digests](with-audio-0447/capture.json)
