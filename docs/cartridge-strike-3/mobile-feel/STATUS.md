# Mobile controls, movement sound and injury feedback

[Play the isolated Raspberry Pi preview](https://cool-msg-identified-organizing.trycloudflare.com/play/fps/) · [Owner brief and original reference images](README.md) · [Issue #87](https://github.com/capstere/Cartridge-strike2/issues/87)

The preview runs gameplay revision `6c1b0f9d2f3fdbfd7abe386c36b4e1953d46104f`, build `b352d7cae73412847dfee90d46212b4abf0908398935812f784b5c641d25b664`, protocol 25. The comparison uses the published #85 build `355e2320`. The branch starts at main `6cbd53c5`, which contains the production receipt. The preview has its own accounts, progression and family room. The quick tunnel is reachable while its Pi connector runs. [Published #85 receipt](../combat-readability/production.json)

| In play | Published #85 | #87 preview |
| --- | --- | --- |
| Touch controls | Several independent actions share MORE. The map opens from the drawer. GREN selects a cartridge and FIRE throws it. | The compact map stays on screen. MORE offers BUY, MAP and STATS plus team radio when available. Hold GREN. to prepare, release to throw, or tap for one throw after equip. TYPE cycles stocked cartridges. |
| Movement sound | Small stick travel can keep time with faster movement. Rush misses its sprint mix. Floor 5 uses the old carpet recording. | Footfalls follow grounded travel and surface. Rush adds timed gear movement. Jump, landing strength and slide use accepted movement. Floor 5 uses Riposte's soft dirt takes. |
| Damage | Smooth screen gradients and a direction arc. | An irregular red edge, desaturation and darkening cover the world and first-person weapon. Shock subsides after a hit, and the steady injury fades as health returns. Full, Reduced and Off respect the saved comfort settings. |

## Recorded comparisons

| #85, short landscape, MORE | #87, same viewport and scene |
| --- | --- |
| ![Published drawer with eight actions](evidence/controls/before/short-landscape-more.jpg) | ![Candidate drawer, compact map and direct grenade](evidence/controls/after/short-landscape-more.jpg) |

- Compare both mobile orientations, the compact and expanded map, the default drawer, optional controls and three simultaneous fingers. The health, ammunition and stock labels were read in the real renderer. [Controls and screenshots](evidence/controls/README.md)
- Hear the same Floor 5 route on #85, on the preview and in the Riposte reference at matched loudness. The ten raw recordings include a nearby second player and two emulated-touch surfaces. [Final stereo MP3](evidence/audio/review/floor5-comparison.mp3) · [Raw audio and measurements](evidence/audio/README.md)
- Compare the same Floor 5 scene at healthy, hit, critical and recovered health. The measurements include the held weapon, native rendering cost, loading, accessibility options and a network victim. [Damage screenshots and timings](injury/README.md)

The final short-screen check used 57 real Chromium touch presses around viewport and safe-area boundaries. At 568 × 320 the first team score starts 9 px beyond MORE. At 667 × 320 the TYPE control clears the sector score by 36.5 px, including while the full hit arc is on screen. The same build imported and exercised a saved version-1 Run button and its scoped STEADY action. [Short-screen before and after](evidence/controls/zone/README.md) · [Final injury, sightline and objective at 66 HP](injury/final-short.jpg)

## Shared rules and compatibility

Solo and the authority use the same cartridge state and fuse. The server validates the seat, life, match, round, map revision and control epoch before accepting a touch gesture. Both sockets observed exactly one throw and one stock decrement per completed cartridge. An unarmed cancellation, an empty inventory and an old-life command produced zero throws. Cancelling an armed HE dropped one grenade with its original expiry. The starting firearm kept its ammunition. A Classic carrier bought an HE, drew the mission bomb and had an armed gesture interrupted. Both seats saw one drop, the same expiry and the mission bomb drawn again. A separate shared-rule check covers losing the bomb during the gesture. [Classic carrier receipt](classic-carrier.json) [Two-client observations](grenade-authority.json)

The compact map reuses the established geometry cache, redraw cadence, team markers, pings, objectives and conditional UAV reveal. The version-1 touch layout importer retains the player's anchors, sizes and opacity. Controls options expose Sneak, Drop and Inspect individually. Carrier bomb drop, joystick Rush, optional Run and scoped STEADY retain their own actions. [Touch layout and input evidence](evidence/controls/README.md)

Locomotion and AI hearing retain their shared movement rules. Cosmetic step timing follows distance separately. The authority sends movement sounds to listeners within 28 metres for steps, jumps and landings and 30 metres for slides. A following spectator can listen through an eligible living teammate. Existing weapon sounds retain their spatial treatment. [Two-client observations](grenade-authority.json) · [Movement evidence](evidence/audio/README.md)

On the Pi, a rendered desktop and an emulated touch client shared Floor 5 with eight active bots. The authority observed simultaneous movement, a view change and an armed HE. Release spent one cartridge and the second client saw its projectile. From the same room, an ordinary desktop shot broke a pane on both screens. Both players heard exactly one firearm cue per scoped shot at the tested near and far distances. [Rendered room results](rendered-room.json)

## Rendering, access and scope

A healthy neutral pass changed zero display codes in the native rendering check. At 15 HP, 92.4% of sampled first-person weapon pixels changed. The average change near the reticle was 1.4/255. The isolated injury pass took 1.02 ms on the two Low mobile viewports. On a real Solo menu entry the candidate reached control in 21.23 seconds, versus 21.64 seconds in one matched #85 run. The injury program was prepared inside loading. [Images, readback timings and settings](injury/README.md)

The preview's normal and cache-busted HTTPS requests matched the deployed files for the entry, controls, shader, movement code and a donor sound. The family link entered the in-app panel. [Pi deployment and public hashes](preview-deployment.json)

The account journey covered registration, recovery and sign-in, Family play, Create and Join, Options → Back, and Leave → Main. It exercised the same document, tab and seat on desktop and two emulated mobile viewports. The final narrow-layout build also repeated the public landscape journey. The two-origin save test transferred a fitted character, compared the bytes, and selected the appearance in Solo. [Three-surface public account and room journey](preview-journey.json) · [Final landscape journey](preview-final-journey.json) · [Local save verification](saved-compatibility.json)

## Independent review

The project reviewer reproduced a Classic carrier losing the equipped mission bomb when an armed grenade was interrupted. The corrected shared rule restores the bomb when it is still carried. The reviewer also exercised the public Solo entry, saw one throw while moving and looking, and checked the trajectory label, team scores, directional arc and compact map against the rendered HUD. On the final public build a touch changed HE to SMOKE with 27.5 px between TYPE and the active sector card at 667 × 320. At 568 × 320 with a simulated cutout, MORE opened in the same tab and left 9 px to the Analysts score. [Independent verdict and evidence](independent/review.json) · [Public three-finger Solo run](independent/public-play.jpg) · [Public narrow landscape](independent/public-narrow.jpg) · [Public notched landscape](independent/public-notch.jpg)

## Differences from the reference

The compact map uses Cartridge's floor plan, team markers and visibility rules. The grenade controls use Cartridge's inventory and server fuse. Riposte has no carpet bank, so Floor 5 uses its dirt takes and retains the soft landing classification. Cartridge also keeps its own spatial mix and occlusion. The injury effect takes the shorter screen dimension as its reference in portrait. Its direction arc fits below a visible objective and its strength follows the player's comfort settings. The owner's reference image shows a different room, weapon and unknown hit time. [Originals](README.md#owner-reference-images) · [Material comparison](evidence/audio/README.md#donor-and-floor-5-carpet) · [Same-scene injury comparison](injury/README.md)

## Measurement revisions and hardware

The full mobile gestures, paired injury sequences, five candidate audio captures and two rendered players with eight bots ran on `e591ac0c` (build `e1909f60`). The final short-screen change adjusts the touch HUD stylesheet. Comparing staged builds found 857 matching project files out of 862. The other four differences were the entry fingerprint and generated build metadata. The final build `b352d7ca` was tested again for short-screen controls, the 667 × 320 injury and objective, the Floor 5 stereo route, two-client grenade authority and the public account journey. [Staged file comparison](revision-comparison.json)

The detailed GPU timings, cold entry, save transfer and two-client injury sequence were taken on `05d7faa5` (build `91b89061`). The injury renderer and spawn preparation measured there are the same in the preview. All local graphics and sound captures used the Raspberry Pi. Chromium emulated the phone viewports and touch contacts. Physical iPhone and Android input, controller feel, phone speaker playback and human headphone listening remain unverified.
