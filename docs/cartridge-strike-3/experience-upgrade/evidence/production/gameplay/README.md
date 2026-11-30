# Continuous first-person gameplay on published Pages

[Play or download the single-take gameplay recording with sound](continuous-gameplay.mp4) · [Rendered frame sheet](rendered-sequence.jpg) · [Timeline and audio receipt](receipt.json)

The live Pages release from PR #79 served build `6e91b09c3366ce0291dffbb35bfde40a6f47f001ea35c373d2b5a0deb6566a8e`. Native Pi Chromium 156 with V3D played Solo Endless on Floor 5 as Assault with the ARC Rifle. Real keyboard and mouse inputs drove walking, Rush, slide, aim, fire and reload. The capture route skipped the deployment countdown. The harness set an unobstructed starting position, parked unrelated bots and triggered a live opponent's weapon inside the running game tick. The real shots passed through weapon cadence, collision, injury and death. Recovery and respawn ran through normal simulation without manual steps or pauses. The video is a single take with stereo from the browser's game-audio graph and no music or ADR added in editing.

## Playback index and recording interruptions

| Video time | Observed event |
| --- | --- |
| 0.59–0.84 s | Walking and release |
| 3.28–3.65 s | Rush then slide |
| 4.60–5.12 s | Second Rush, release into aim, one shot |
| 5.29–8.31 s | Reload with magazine sound and 30 rounds restored |
| 8.58–10.02 s | Pistol damage and red periphery at 36.2 HP in the simulation |
| 14.42–15.84 s | Health rises, then returns to 100 and the periphery clears |
| 19.30–22.46 s | Elimination, replay and automatic return to first-person on a new life |

The 23.15-second MP4 preserves the full take and holds the preceding frame over capture gaps. The largest holds were 1.92 s from 0.88 s before Rush, 0.82 s from 7.03 s during reload, and 0.97 s from 19.27 s at elimination and replay entry. The synchronized game state and audio receipts distinguish the actions through those points. A control without screen or audio recording reproduced 1.78 s before Rush and 0.94 s during reload with the same fixture. An ordinary run with native input, the production countdown and no test flag or fixture separately confirmed a **3.53 s first-match frame stall** just after walking began. Chromium reported a 3.55 s main-thread task at that point. In a second match in the same browser, the largest measured gap was 134 ms. The first-match stall therefore occurs without recording in the tested Pi Chromium/V3D configuration. The ordinary route did not reproduce a comparable reload stall or exercise replay entry. The cause of the stall and the impact on other devices are unmeasured. Use simulation times to judge damage and recovery timing. [Frame probe without recording](frame-control.json)

## Reference comparison

The reference code is pinned to upstream Riposte 5.6.0 `31ca050d8ce59f4885c01a3237f68cdf186c9b60`; the vendored rebrand says 5.6.1. The supplied captures include a 5.20.1 menu. Gameplay clips V2, V4 and V5 carry no readable version stamp of their own. [Source and version evidence](../../../../SOURCE_REVIEW.md#evidence-and-version) · [Original captures and time index](../../../../RECORDING_REVIEW.md)

| Checked against | Observation and limit |
| --- | --- |
| V4 at 1.250–3.500 s | Neutral walk, the long gun lowered and rolled away from the center in Rush, and the gun and reticle returned on release. The published build reproduced that visible progression, including the open center and transition back to an aimed shot. Camera amplitude and footstep intervals vary by weapon, map, and take. |
| V2 at 7.918–12.753 s | The donor showed a hit wash and red at the periphery, with the scene readable through its center. The published sequence showed the same presentation pattern and gradual clearing to zero. In CS3 the observed healing began 4.52 s in simulation after the last nonlethal hit and returned from 36.2 to 100 HP at about 45 HP/s. V2 ends with red still present, so full recovery was verified in CS3 and compared with the donor's source rules. |
| V5 at 0.750–7.668 s | The donor showed elimination, a separate scoped killcam and then a first-person respawn. The CS3 take showed elimination, its own replay and a new first-person life. The camera angle, replay duration and spawn-protection appearance differ. |
| V6 at 0.333–1.000 s and 4.835–7.668 s | The donor showed firing and ammunition feedback. The CS3 shot lowered ammo from 30 to 29 and normal reload restored 30. V6 does not show a complete reload of the same weapon. |
| Pinned source | The controller's grounded Rush and slide, readiness on exit, and buffered fire informed the sequence. The player and HUD code specify a 4.5 s wait, 45 HP/s recovery and damage intensity tied to missing HP. The receipt measures the CS3 timeline. The uploaded clips leave slide, the combined Rush-to-ADS shot, a matching full reload and full recovery unverified as visual or timing parity. [Controller](../../../../../../frontline/source/src/07c-controller.js#L41) · [Player](../../../../../../frontline/source/src/08-player.js#L426) · [HUD](../../../../../../frontline/source/src/09-game.js#L800) |

The captured graph contained equipment movement, soft slide, firearm reports, magazine handling, hurt and down cues. The soft-slide, hurt and down recordings reuse byte-identical donor takes. The browser master bus was recorded before its device limiter and aligned to compositor timestamps for the MP4. This comparison covers the audible presence and event association of those cues. Physical speaker or display latency and a level-matched comparison of the full mix remain outside this evidence. [Audio implementation and limits](../../../AUDIO.md)
