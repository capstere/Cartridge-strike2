# Injury appearance and timing

The comparison uses the published #85 revision `65596ae1` with build `355e232001abe84010f9c115101e592852c37aae394bc9a764c047cf0ebc8f84` and the five-view capture build `e1909f603acc4b4aaf3facabe4def1ecfb6917685a2ea9ca68b36d9cc7154407` from `e591ac0ceafa96cff256f8fbfdbe6c8f462a545b`. The baseline checkout contains the [#85 release receipt](../../combat-readability/production.json) and uses the same runtime files as the published revision. Native Chromium 156.0.8078.79 rendered both builds on the Raspberry Pi with Broadcom V3D 7.1.10.2. The phone sizes use emulated touch. The five Solo views were captured at `e591ac0c`. The single-hit room and detailed GPU/readiness timings were measured on the preceding build `91b8906129f2242d0b699187f738c3bab5571f169187dd3a83a7d37997cc583c` at `05d7faa526fabf8129a68091f60e7dda6dfdea03`. The GPU compositor, injury state, view renderer and spawn-preparation files are byte-identical across those two revisions. [Measurements and settings per frame](observations.json)

## Short-landscape frame after the movement prediction update

On 3 December 2026 (Stockholm), native Pi Chromium captured revision `6d6bf761c4bb9febfe4fdd3d0f8bec275df80d2c`, build `5b4a5b97f35476dc078ee1ff69adc5fed311133dddc44d92ba1fdb12925f77e3`, with emulated touch at 667 × 320. Compared with `b352d7ca`, the gameplay changes cover Rush and slide during direct grenade input and the replay of that input during network movement prediction. The same Floor 5 shot reduced the player from 100 to 66 HP. The full 1.3× arc cleared the objective card by 4.0 CSS pixels. TYPE cleared the card by 27.5 pixels and its score by 36.5 pixels. Those measurements match the previous build. Every decoded RGB pixel matched the earlier capture. [Measured frame and image comparison](final-prediction-short.json)

![Confirmed hit with the zone, direction arc and grenade selector on the movement prediction build](final-prediction-short.jpg)

## Short-landscape frame before the movement prediction update

At `6c1b0f9d2f3fdbfd7abe386c36b4e1953d46104f` with build `b352d7cae73412847dfee90d46212b4abf0908398935812f784b5c641d25b664`, a fresh confirmed hit reduced the player from 100 to 66 HP in the same 667 × 320 Floor 5 sightline. The 1.3× arc cleared the visible objective card by 4.0 CSS pixels. The selectable TYPE button cleared the card by 27.5 pixels and its score text by 36.5 pixels. This frame used native Pi Chromium with emulated touch and full effects. [Frame and measured rectangles](final-short.json)

![Final short-landscape view with the objective, damage direction and grenade selector visible](final-short.jpg)

## Same opponent at eight metres

The three comparisons use the same seeded Floor 5 sightline, unarmored player, Pulse SMG (MP5), full blood, damage sequence, 76-degree field-of-view setting, device scale factor 1 and fixed render scale. The displayed viewports are 1120 × 630 on desktop, 844 × 390 in landscape and 390 × 844 in portrait. Each pair shows 15 HP half a second after the second hit. CS3 now shows the irregular dark-red boundary in the owner's Riposte screenshot. The effect extends across the weapon and leaves the target visible. The map, objective and touch controls retain their original colors above the scene. A full 1.3× hit arc originally crossed the objective card in short landscape. The final layout measures its available space above the reticle when the card is visible. The same fresh hit leaves 4.0 CSS pixels at 844 × 390 and 4.0 at 667 × 320. The unexpanded reduced-motion arc leaves 22.9 and 14.9 pixels respectively. The ring stays centered. Hiding the card restores the original donor diameter. The 667 × 320 capture at `e591ac0c` still shows the TYPE button overlapping the right edge of the card. The final short-landscape frame above shows its corrected position. [Zone-card correction](zone-arc.webp) The donor screenshot has a different room, weapon and HUD. Its hit age and exact health are unknown. [Original beside the candidate](reference.webp) · [Unedited original](../reference/riposte-damage.webp) · [Desktop comparison](desktop.webp) · [Portrait comparison](portrait.webp)

![Before and after on the same emulated landscape phone](landscape.webp)

## Health and comfort

The fixture places the actors and calls Solo's damage resolver. Two confirmed hits reduce HP from 100 to 66 and then 15. Natural regeneration takes it past 61.5 HP and back to 100. A lethal hit clears the injury. Skipping the death replay follows a living teammate with zero hurt or shock. The next life begins at full health. The sight check uses the visible opponent and the normal gameplay ray at the healthy and critical frames. [Solo driver](../../../../tools/injury-browser.mjs)

![Healthy, recently hit, critical, recovering, fully recovered, eliminated, spectating and respawned](health-sequence.webp)

Full blood uses the donor's two octaves of value noise, threshold, tint, peripheral darkening, desaturation, edge pulse and red hit transient. Each confirmed hit adds effective damage divided by 90, up to 0.8. Shock decays by 0.9 per second. Missing HP is smoothed at 14 per second while worsening and 2.2 while recovering. The signed incoming vector rotates a 1.6-second arc as the player turns. The Cartridge adaptation uses the shorter dimension to keep the center clear in portrait. Existing tone mapping and flash presentation remain in their normal positions in the rendering order. [Donor shader](../../../../frontline/source/src/01-core.js#L1036-L1047) · [Hit input](../../../../frontline/source/src/09-game.js#L32-L41) · [Direction and fade](../../../../frontline/source/src/09-game.js#L367-L379) · [Touch arc dimensions](../../../../frontline/source/shell.html#L2088) · [Recovery](../../../../frontline/source/src/09-game.js#L799-L804) · [MIT notice](../../../../licenses/riposte-MIT.txt)

Reduced blood pulls the irregular mask closer to the edges and lowers the tint. Off removes blood while retaining grayscale contrast and a light directional arc. Reduced flash lowers the hit transient and suppresses pulsing. Reduced motion and the OS setting suppress pulse and the arc's initial expansion. A real Solo flash detonation at 15 HP drew the existing flash above the injured image and its opacity returned to zero. [Settings and direction as rendered](preferences.webp)

## Multiplayer

At `05d7faa5`, an ordinary emulated-touch browser created a two-player room with no bots. A second SDK client selected a real sightline and fired one round. The authority emitted event 9 for 28 damage. Shooter and victim agreed on 72 HP. The victim rendered one direction and a single shock, then returned to 100 HP with zero shock or arcs. The room fixture sets the initial positions and armor. It uses the official input and transport paths for the shot. [Victim before, hit and recovered](room.webp) · [Two-client driver](../../../../tools/injury-room-browser.mjs)

## Rendering cost

The healthy renderer submits its original world and weapon directly to the display. An injured frame copies their completed display-space color once into one RGBA8 texture at the current drawing-buffer dimensions and draws one full-screen pass before the DOM HUD. A zero-intensity pass reproduced every sampled display channel exactly on all four surfaces. The non-neutral Classic facility also exercised its existing world ambient occlusion and independent held weapon. [Classic facility captures](classic.webp)

| Native view and quality | Rendered pixels | Full frame, direct / injured | Isolated injury pass | Changed weapon pixels | Edge / aim color difference |
| --- | --- | ---: | ---: | ---: | ---: |
| Floor 5 desktop, Standard | 1120 × 630 | 46.9 / 51.8 ms | 5.00 ms | 92.5% | 124.8 / 1.1 |
| Floor 5 touch landscape, Low | 658 × 304 | 17.5 / 18.5 ms | 1.02 ms | 92.4% | 128.3 / 1.4 |
| Floor 5 touch portrait, Low | 304 × 658 | 16.4 / 17.7 ms | 1.02 ms | 100.0% | 115.0 / 3.1 |
| Classic facility desktop, Standard | 896 × 504 | 75.1 / 77.4 ms | 3.24 ms | 92.6% | 111.8 / 3.3 |

The timings and pixel readbacks above were collected at `05d7faa5`. The full-frame entries are medians of eight interleaved direct/injured pairs at a fixed pose. Each path includes the same one-pixel CPU readback to observe completed GPU work. The isolated timing covers twelve successive injury draws and one readback. The GPU timer extension was unavailable in this run. Window-system and driver timing can vary. Weapon pixels were identified by rendering the same frame with and without the held model. The change threshold was a mean RGB difference over 3/255. The last column gives the mean per-channel difference in the outer world region and around the aiming point, on a 0–255 scale.

One separate ordinary menu-to-Solo trial in a fresh browser process and profile per build reached control in 21.64 s on #85 and 21.23 s at `05d7faa5`. Candidate shader preparation submitted in 86.10 ms inside the existing readiness fence. A linked injury program was present at healthy control, with zero injured draws. The OS and GPU driver caches were shared between runs. The total time to control includes the other #87 changes and run-to-run variation. [Ordinary Play route](../../../../tools/injury-readiness-browser.mjs)

State tests exercise two same-tick hits, duplicate IDs, stale epochs, death, spectating, map and round changes, and a delayed hit crossing replay exit. Reconnection restores steady current HP. The renderer never derives a shock from a historic hurt timestamp or looks up a hidden attacker's position. Physical phone performance and the original owner's display were unavailable.
