# Owner-supplied Riposte presentation references

These notes describe the two iPhone recordings supplied by the owner on 4 December 2026. They are **reference-media analysis, not a test of Cartridge-Strike 3**. The inspected files contain 1112 × 512 video at 30 recorded frames per second and stereo 44.1 kHz AAC audio. Audio was preserved as reference material but was not subjectively auditioned during this analysis. Recorded frame rate does not establish the game's rendering frame rate.

The recording build is unknown. The recordings must not be attributed to the currently published Riposte build or the downloadable source revision without separate evidence.

## Grenade: bright onset, shaped fire, lingering smoke

Source: `ScreenRecording_12-04-2026 20-10-54_1.mp4`.

![Full-frame grenade contact sheet](grenade-reference-contact.jpg)

| Recording time | Visible evidence | Useful presentation requirement |
| --- | --- | --- |
| 5.133 s | No explosion flash visible at the distant end of the walkway. | Use a definite event onset. |
| 5.167 s | First clearly visible white/yellow flash close to the ground. | A short, bright initial pulse. |
| About 5.267–5.800 s | Yellow/orange expansion separates into several irregular hot lobes. Dark puffs start to appear around and above them. | A shaped, expanding effect with depth and variation, rather than one persistent uniform ball. |
| About 5.867–6.333 s | Orange recedes; separated dark gray/black smoke puffs dominate and extend upward/outward. | Distinct fire-to-smoke transition; avoid deleting every component at the same instant. |
| 6.333–7.267 s | A dark smoke cluster remains visible in the same part of the world. | Smoke gives the event a readable aftermath. Its complete lifetime is not captured. |

The flash and fire are small in the frame because the detonation is distant. The recording supports the above sequence and silhouette. It does **not** establish exact particle counts, individual debris or sparks, a ground shockwave, a screen-distortion technique, a depth-buffer implementation, damage radius, damage timing, or whether camera movement was caused by feedback or finger input.

For Cartridge-Strike, translate this into a bounded improvement to the existing explosion presentation: event-aligned bright onset, a few irregular hot lobes and smoke puffs, then an orderly fade. Keep the existing damage/radius/fuse and authoritative event behavior. Source-code review and a matched before/after scene must determine implementation details and a suitable mobile budget. Do not copy the apparent lifetime as a new gameplay rule.

Representative full frames: [hot lobes at 5.533 s](grenade-hot-lobes.jpg), [smoke at 6.133 s](grenade-smoke.jpg).

## Knife: articulated quick melee with firearm recovery

Source: `ScreenRecording_12-04-2026 20-11-33_1.mp4`.

![Full-frame knife contact sheet](knife-reference-contact.jpg)

The first clearly inspected action begins while the player is aiming a shotgun. The shotgun lowers, a silver blade and black-gloved hand rise on the right, and the camouflage-clad forearm carries the blade in a broad diagonal sweep toward the lower left. The arm and blade exit low, leaving a short recovery interval, then the shotgun returns. The movement has a readable wrist/forearm orientation change; it is more than a blade sliding across the screen.

| Recording time | Observed phase |
| --- | --- |
| 1.500 s | Shotgun still aimed. |
| 1.533–1.600 s | Shotgun lowers out of aim. |
| 1.633–1.667 s | Blade and gloved hand rise on the right. |
| 1.700–1.867 s | Fast cross-body sweep and low-left follow-through. |
| 1.900–2.033 s | Foreground weapon is below the view during recovery. |
| 2.067 s onward | Shotgun starts returning; clear firearm view is restored shortly afterward. |

Later sequences repeat the same motion and show brief firearm recovery between attacks. Several later cycles occur approximately half a second apart in the recording. This is a visual observation, **not** a measurement of authoritative cooldown or proof of tap-versus-hold input semantics. No clear target impact is shown; the clips do not establish knife range, collision, damage, hitstop, kills, or hit feedback.

For Cartridge-Strike, preserve the equipped knife's existing immediate-hit gameplay and add a separate, bounded, authoritative `quickMelee` action that retains the selected firearm. Reuse CS3's existing knife damage of 45, range of 1.65 and cooldown of 0.6 seconds. A proposed initial contact delay of 142.8 ms (`0.42 × 0.34` seconds) comes from the source-code audit; it is an implementation starting point, not timing measured from this clip or a requirement to reproduce its frame timestamps exactly. Do not apply that delayed contact to the existing equipped knife. Shape the new presentation as anticipation on the right, a quick arc across the lower foreground, follow-through and a clean firearm return, with consistent glove/sleeve appearance and a readable world view. Expose it through the existing MORE menu and an optional remappable touch knife button disabled by default; keep the default HUD footprint and existing gesture meanings. The recording establishes the visual reference, while the separate source audit establishes which gameplay action must be added.

Representative full frames: [raised blade at 1.667 s](knife-raised.jpg), [cross-body sweep at 1.733 s](knife-cross-body.jpg).

## Reference handling

Keep the original image framing, gameplay order, speed and audio. Trim only the unrelated phone-control ending:

| Clip | Recommended publication interval | Exclusion reason |
| --- | --- | --- |
| Grenade | Start 0.000 s, exclusive end 7.300 s | Phone-control transition starts at 7.433 s. |
| Knife | Start 0.000 s, exclusive end 6.200 s | Phone-control transition starts at 6.300 s. |

These conservative cut points leave the grenade's fire-to-smoke progression and all displayed knife actions intact. They retain audio up to the cut; the grenade recording does not capture smoke fully disappearing. The publication contact sheets and representative frames contain gameplay only. Dense tail-boundary sheets used internally to choose the cuts must not be published.

Times refer to decoded video frames and are only precise to the 30 fps recording interval (approximately 33 ms). Frame numbers in `media-observations.json` are zero-based; decoded file numbers used during analysis began at one.

## Acceptance evidence suggested for Codex

1. Record matched before/after grenade views on the existing CS3 map, from both near and far, with original audio. Show bright onset, irregular fire, smoke transition and cleanup without changing damage, throw count, fuse or radius.
2. Record the new quick-melee action from hip and AIM, including rapid repeat requests and interruption by pause, death or weapon change. For an uninterrupted accepted action, show one authoritative contact attempt at the proposed action timing, clean recovery to the still-selected firearm, and no extra damage or shots. Cancellation cases follow the main action contract: suppress an unperformed contact and respect deliberate weapon selection. Separately compare the equipped knife before/after to establish that its immediate hit and existing gameplay remain unchanged. Judge the new arc and return against the recording; do not describe the proposed contact delay as a measured property of the clip.
3. Keep the lighter mobile HUD and touch hit areas from #97. Check movement, look and grenade/knife input together; do not make a larger permanent overlay to achieve the effect.
4. Provide mobile Low/High footage and performance measurements from the existing reference setup. A 30 fps owner recording is not performance validation for the implementation.
5. Keep automated checks and human visual/audio acceptance distinct. The requested feel must be judged from a playable preview on a physical phone before claiming the owner's reference has been matched.
