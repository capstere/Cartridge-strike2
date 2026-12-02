# Movement audio recordings

[Listen to the final Floor 5 comparison (MP3)](final/floor5-comparison.mp3). The three passages begin at 0:00 (published #85), 0:08.3 (final #87) and 0:16.7 (pinned Riposte rendering). Each contains walk, Rush, stop, jump, landing and a return slide. This final native Pi run used gameplay revision `6d6bf761c4bb9febfe4fdd3d0f8bec275df80d2c`, build `5b4a5b97`, and the donor used its recorded movement times and impact speeds. The three source levels were −29.7, −29.3 and −28.2 LUFS. A constant gain per passage brings each to −28 LUFS. [Unadjusted final stereo game capture](final/final-floor5.ogg) · [Final build, levels and recording hashes](final/levels.json)

The narrow-layout revision `6c1b0f9d` (build `b352d7ca`) has another independent capture of this route. The project reviewer decoded its Ogg and MP3 and checked the stereo channels and peaks. [Earlier comparison](review/floor5-comparison.mp3) · [Earlier measurements](review/levels.json)

The five pairs below retain the original game output levels. The earlier complete matrix also has its own three-part Ogg comparison, recorded at revision `e591ac0c`. All movement, sound and sample files matched the final build. [Matrix comparison](level-matched-desktop.ogg) · [Matrix levels and hashes](comparison.json) · [Staged revision comparison](../../revision-comparison.json)

| Player and location | #85 | #87 |
| --- | --- | --- |
| Solo desktop, Floor 5 carpet | [Before](before-solo-desktop-carpet.ogg) | [After](after-solo-desktop-carpet.ogg) |
| Solo touch, Embruns concrete | [Before](before-solo-touch-concrete.ogg) | [After](after-solo-touch-concrete.ogg) |
| Solo touch, Embruns raised metal deck | [Before](before-solo-touch-metal.ogg) | [After](after-solo-touch-metal.ogg) |
| Family room, desktop runner on carpet | [Before](before-online-desktop-carpet.ogg) | [After](after-online-desktop-carpet.ogg) |
| Same room, nearby touch listener | [Before](before-online-desktop-carpet-observer.ogg) | [After](after-online-desktop-carpet-observer.ogg) |

## What the recordings contain

The ten game recordings tap the output that feeds the browser's audio destination during a live game on a Raspberry Pi. Chromium 156.0.8078.79 used ANGLE and Broadcom V3D 7.1.10.2. The master was 55%, room ambience was disabled, and starting announcement and menu music were muted. The final limiter was connected in parallel to a two-channel `MediaStreamDestination`. The resulting 48 kHz Opus stream was remuxed into Ogg without changing its samples. [Route settings, levels, hashes and authority results](measurements.json) and [timestamped sample, gain and pitch values](voices.csv) accompany the audio.

The #85 checkout was `6cbd53c5c26e612b333ffeea3ca22fcb98386263`, build `355e232001abe84010f9c115101e592852c37aae394bc9a764c047cf0ebc8f84`, protocol 24. All five candidate recordings used GitHub revision `e591ac0ceafa96cff256f8fbfdbe6c8f462a545b`, build `e1909f603acc4b4aaf3facabe4def1ecfb6917685a2ea9ca68b36d9cc7154407`, protocol 25. The ten game recordings contain 226 scheduled voices across both versions.

Desktop input used W, Shift, Space and Control at 960 × 540. Touch input used a real Chromium touch sequence on an 844 × 390 emulated coarse viewport. A moving finger used 38%, 86% and 134% stick radius. A second finger pressed jump or crouch. The capture fixture placed actors on measured clear routes, held the camera heading, and disabled unrelated bot fire. Controls, capsule collision, landing, sound selection, scheduling and spatial processing ran in the game. Both real room clients used the existing family connection and authority. The audio capture spaces their 3D draws to share the Pi GPU. Recorded distances and event times account for variations in accepted movement and frame timing.

* On Floor 5 the baseline scheduled gear on every normal step and none of its seven Rush steps. The candidate scheduled no normal-step gear and a separate gear take 15 ms after each of five Rush strikes. Its walk and Rush gains were 0.18 and 0.30, with 0.165 Rush gear gain. Sole and gear have independently sampled pitch. The room listener receives a positional footfall without the runner's personal gear layer.
* The slow-stick portion of the concrete route travelled 3.91 m before and 3.94 m after. It produced seven footfalls before and two after. Walking and Rush follow accepted ground travel. Jump and landing each have a separate sole contact, and each accepted slide has one slide voice. Floor 5 now uses donor dirt on carpet. On Embruns the actual 0.40 m support selected metal on the step, jump, landing and slide; the old slide event described the concrete below.
* The matched stationary jump landed at 5.10 m/s. Its principal landing gain was 0.21, compared with the previous fixed 0.42. Carpet selected the soft landing. The two Embruns routes selected the hard bank. The focused tests also cover 12.5 and 32 m/s landings, stationary/airborne/sliding movement, the original AI hearing clock and the inclusive listener radii. They use the same movement implementation as Solo and the server. [Movement tests](../../../../../src/fps/movement-foley.test.mjs)
* On the real Floor 5 collision model, the baseline and final game had identical position, vertical velocity, grounded state, height, Rush/slide and accepted-distance traces at all 330 ticks of a controlled human route and a bot route. Each produced 11 logical steps, one jump and one landing. The bot also produced five rustles in both versions. Hearing-event times, positions and the next seeded gameplay RNG draw matched exactly. The comparison hashes are in the measurements.
* On the final room route the runner and nearby listener each received and presented the same ten event IDs exactly once. The spatial listener scheduled one sole per strike, with measured blocked-path gain 0.0624 for normal steps and 0.0816 for Rush. The far-listener check waited for an ordered marker on each actual socket. At 51.09 m, the final observer received zero of the runner’s movement events while the runner received its own. Under #85 the observer received all four at 51.11 m. Refeeding event ID 62, a prior life, a prior control epoch and a one-second-old step on the final client produced zero additional voices. The age test incremented the stale counter once.
* All 50 donor movement takes decoded on desktop and emulated touch. No movement fallback ran on the recorded routes. The recorded observer channels differ as the runner crosses the listener's field. Relative gain after occlusion and every scheduled voice are in the CSV. These receipts verify emitted audio, stereo waveforms and timing. Human headphone listening and physical-phone playback remain unverified.

## Donor and Floor 5 carpet

[Play the pinned donor at the original 55% master](donor-floor5.ogg). This rendering uses the observed event times from desktop revision `e591ac0c`, modes, pre-impact velocity and donor dirt surface in Riposte's own step, jump, landing and slide functions. It uses the original gain chain, decoder alignment, take selection, both real impulse responses, indoor mix and stereo offline Web Audio technique from Riposte's development bench. Its movement functions were byte-compared with Riposte 5.6.0 at `31ca050d8ce59f4885c01a3237f68cdf186c9b60`. The game recordings use Cartridge's spatial chain. The reference is an offline rendering of the donor functions on the observed Cartridge route. The unadjusted desktop passages measured -29.7, -29.7 and -28.1 LUFS respectively. The combined comparison applies a fixed gain to each passage for −28 LUFS, preserving the dynamics within each route. [Functions, events and measured reference output](donor-floor5.json)

[Play twelve equal-energy carpet comparisons](carpet-bank-comparison.mp3). The groups are the original Kenney carpet, donor dirt, donor grass and donor snow, with three takes each. Median power-weighted centroid was 392, 586, 1,122 and 946 Hz respectively. Energy above 2.5 kHz was 2.0%, 3.4%, 8.6% and 6.7%. Dirt most closely matched the old carpet's low-frequency balance under these measurements. Carpet selects dirt for step and sole sounds and retains soft impact classification. These measurements and recorded material differences informed the choice.

The 50 donor takes have individual CC0 source records. Riposte code is © 2026 BenDBSS, MIT. The two impulse responses in the offline reference come from Conner's Impulse Response Library, © 2022 Conner, MIT. The `conner_ir` entry includes the complete notice. The original carpet is from Kenney Impact Sounds, CC0. [Recorded source and license notices](../../../../../licenses/riposte-sfx-credits.json), [Riposte MIT license](../../../../../licenses/riposte-MIT.txt)

## Reproduction

Run the checked-in capture driver against each prepared checkout using its matching server dependencies. Run one Chromium job at a time. `CHROMIUM_PATH` can select an installed Chromium binary or Pi V3D launcher. The driver needs `ffmpeg`, `ffprobe`, the repository's existing browser dependencies and a working local GPU. It writes the stereo streams, per-voice records and build identities to the chosen directory.

```
node tools/movement-audio-capture.mjs /path/to/checkout /tmp/movement/after desktop
node tools/movement-audio-capture.mjs /path/to/checkout /tmp/movement/after touch
node tools/movement-audio-capture.mjs /path/to/checkout /tmp/movement/after online
node tools/movement-audio-reference.mjs /path/to/checkout /tmp/movement
node tools/movement-hearing-trace.mjs /path/to/checkout
```

Use the #85 checkout and a `before` directory for the baseline. The optional `DONOR_SOURCE_DIR` points to the pinned upstream `src` directory and enables exact declaration comparisons for the reference render.
