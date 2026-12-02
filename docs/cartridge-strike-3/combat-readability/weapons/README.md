# Weapon presentation and sight verification

A complete MP5 path was rendered and inspected first at `097fcab`. The remaining six use the same local Three r180 renderer and shared weapon clock. Stable CS3 IDs continue to select the player's saved class, attachments, camo, hands and sleeves. The model factories, accessory shapes, camera distances, action keys and hand anchors derive from the vendored Riposte 5.6.0 source. The playable CS3 build loads the adapted modules. [Pinned references and approved mappings](../PLAN.md) · [MIT notice](../../../../licenses/riposte-MIT.txt) · [Shared authority and profiles](../rules/README.md)

## Floor 5

The final Floor 5 run used public source `f7715775` and build `06598edd`. Each family starts a fresh encounter so the next aim picture has a clear target. The main/candidate pairs use the same authored eight-metre opponent in Floor 5, map position, yaw, pitch, quality, zoom setting and CSS size. Chromium 156.0.8078.79 on the Raspberry Pi used ANGLE Broadcom V3D 7.1.10.2. Desktop was 1120 × 630 CSS with a 952 × 535 drawing buffer. The emulated touch surface was 844 × 390 CSS with a 658 × 304 buffer. The target stands behind the centred front sight or reticle in all seven cases. [Desktop before/after](floor5-desktop.jpg) · [Touch landscape before/after](floor5-phone.jpg)

The full-resolution crops show the actual front sight, visible opponent and receiver coverage for three previously obstructed families. [Pulse SMG](aim-smg.jpg) · [AR47](aim-ar47.jpg) · [Sidearm B](aim-p12.jpg)

The game captures use main `d161a12683beef50dd1e85b00eac786a95b000d9` and integrated candidate `f771577533ea642ff85006a9820d7aa4a52e88ac`, public build `06598eddeb5cc3d5a7f18a233b5305a0e0a154c52bcd49137ce50d2e17a9b2ba`. The controlled sight comparison was recorded after the eye-relief and aperture changes at `f173eb34`, then the final revision was captured again in Floor 5 for every family. The final tube insertion sequence is captured against the complete accepted action interval.

Every family spent one round and hit the authored opponent in both actual game views. After the target moved, the CR4 with red dot, holo and ACOG each applied 32 HP. The ACOG ocular mask was active and its full-aim viewmodel FOV was 10.40°. An intervening wall at 5.86 m blocked automatic targeting and left the enemy on 100 HP. L3 held while aiming works at zero forward input. Sustained hold exhausts the meter. On a browser-dispatched touch contact, the ordinary Run control becomes a reachable **STEADY** button even with the default joystick run profile. Releasing it restores normal scope sway. These tests use a standard gamepad API fixture and Chromium touch emulation with real DOM input and rendering. Physical controllers and individual phone browsers require a device test. [Touch hold in game](scope-held.jpg) · [Measurement records](observations.json)

## Controlled donor comparison

An independent WebGL canvas renders the same eight-metre head-aimed target in three runtimes with the same world projection, dimensions and pose selections. Each sample renders the world without a target, then with the target, then with the viewmodel. A target pixel must have changed between the first two passes. It counts as uncovered only when its final colour still matches the second pass within two levels per channel. This excludes weapon or glove pixels of similar colour. Transparent optics can change colours and the DOM scope is drawn during compositing, so bare ADS is the visibility comparison. [Hip](hip-comparison.jpg) · [Partial aim](transition-comparison.jpg) · [Full aim](ads-comparison.jpg) · [Tactical reload and shell insertion](reload-comparison.jpg)

Visible target area at full aim, expressed as a percentage of the target silhouette. Desktop uses 768 × 432 pixels. Low landscape uses 844 × 390 CSS at 0.55 scale with an actual 464 × 214 buffer. The 16 m column repeats main/candidate at that same low buffer. The scope row is inspected in the composited game images.

| CS3 / donor | 8 m desktop main / donor / candidate | 8 m low main / candidate | 16 m low main / candidate | Hip draw calls main / candidate | Hip triangles main / candidate |
| --- | ---: | ---: | ---: | ---: | ---: |
| smg / MP5 | 5.3 / 34.8 / 34.3 | 6.8 / 37.9 | 2.2 / 53.8 | 14 / 13 | 10,938 / 10,762 |
| cr4 / M4A1 | 16.9 / 46.9 / 45.1 | 16.8 / 43.4 | 11.0 / 53.8 | 17 / 12 | 30,284 / 16,044 |
| ar47 / AK-47 | 22.1 / 18.1 / 66.7 | 21.6 / 66.8 | 2.2 / 84.6 | 16 / 11 | 9,666 / 9,882 |
| p9 / M9 | 6.9 / 6.9 / 29.3 | 5.3 / 31.1 | 2.2 / 60.4 | 17 / 15 | 35,996 / 10,232 |
| p12 / USP | 6.9 / 7.5 / 31.6 | 5.3 / 33.7 | 2.2 / 60.4 | 17 / 17 | 35,996 / 11,922 |
| shotgun / M1014 | 7.2 / 16.0 / 16.0 | 8.4 / 16.8 | 4.4 / 31.9 | 15 / 10 | 8,858 / 11,362 |
| sniper / L96 | DOM scope | DOM scope | DOM scope | 14 / 14 | 8,646 / 15,266 |

The two pistols and AK use higher open rear sights and narrower front marks, based on the measured occlusion of the original donor shapes on the low buffer. The donor eye relief and centred front mark are retained. The other four use the donor sight geometry. First-person meshes are batched by finish, renderer order and animated part. Bare low-detail world meshes share template geometry across actors and drops. Fittings and custom finishes retain their own transform and material ownership. Construction time in the raw evidence is a single instrumented process sample. The separate loading report measures frame pacing.

## Weapon and action matrix

All families use a graded hip reticle, shared ADS transition, accepted recoil, interruptible equip/reload, Rush/slide offsets, actual muzzle and ejection sockets, authored sleeves and a low-detail world form. The magazine-fed families seat the replacement at 60% of the accepted interval. Reload and shot markers use absolute simulation time, including on an observer that receives an in-progress action. Every compatible external fitting changes the generated mesh. The red dot, holographic and magnified optics are individually rendered on each of their eligible base models. [Optic gallery](optics-comparison.jpg) · [Action gallery](actions-comparison.jpg) · [Accepted shot, reload and damage cases](../rules/README.md)

| CS3 ID | Presentation | Optics | Action and sound |
| --- | --- | --- | --- |
| smg | MP5 diopter and front guard | Red, holo, ACOG | Automatic, curved detachable magazine, empty catch and SMG recording family |
| cr4 | M4A1 rear aperture and protected post | Red, holo, ACOG | Automatic, rifle magazine, catch and rifle recordings |
| ar47 | AK-47 open notch and wood furniture | Red, holo, ACOG | Automatic, curved magazine, empty catch and AK recordings |
| p9 | M9 open rear with front mark | Red | Semi-auto, normal or slide-held empty reload and M9 recordings |
| p12 | USP open rear with front mark | Red | Semi-auto, normal or slide-held empty reload and USP `.45` recordings |
| shotgun | M1014 ghost ring and front post | Red, holo | Semi-auto, one shell per accepted interval, start/insert/end and immediate ejection on firing |
| sniper | L96 tube and composited reticle | Integral scope | Semi-auto bolt, magazine swap, replicated bolt movement and delayed ejection after a nonfinal shot |

The Cartridge launcher keeps its moving rocket, tube and launch effect. The saved knife uses its Cartridge hand socket and a three-beat swing based on the donor visual track. HE, smoke and flash share the existing Cartridge throw rig and separate effects. The mission bomb retains its two-handed plant/defuse presentation. All 13 held items pass the ready/Rush centre-clearance test. [Grip, interruptions and scope projections](../../../../src/fps/view-grips.test.mjs) · [Fittings and world ownership](../../../../src/fps/weapon-fittings.test.mjs)

Weapon-model code and keyframes carry the original MIT credit. Four additional processed `.45` POV/near takes are credited to the Free Firearm Sound Library contributors under CC0. Their source paths, SHA-256 values and byte sizes are recorded alongside the original ledger. [Added recordings](pistol45-recordings.json) · [Original recording credits](../../../../licenses/riposte-sfx-credits.json)

The focused integrated Node suite passed 71/71 with the Three test loader, covering view grips and arm shape, saved character appearance, authored world and fitted models, reload foley, shot banks, handling effects and Rush. Browser pages in both controlled and Floor 5 runs recorded zero runtime errors. The isolated first sighting bench does not measure continuous frame pacing or representative network latency. See the separate network, viewport and loading results.

## Reproduction

`tools/combat-weapon-capture.cjs` accepts `WEAPON_SOURCE=before|candidate|donor`, `WEAPON_ROOT`, `WEAPON_OUT`, `WEAPON_IDS`, `WEAPON_STATES`, `WEAPON_SIZE`, `WEAPON_DISTANCE` and `WEAPON_SCALE`. The donor mode loads the pinned standalone app only in the comparison browser. `tools/combat-weapon-match.cjs` takes `FPS_TEST_ORIGIN` and `WEAPON_OUT` to capture a running Floor 5 game. Both support `PLAYWRIGHT_CORE` and `CHROMIUM_PATH` for the installed Pi browser. On this host the native session used `XDG_RUNTIME_DIR=/run/user/1000` and `WAYLAND_DISPLAY=wayland-0`. [WebGL comparison harness](../../../../tools/combat-weapon-capture.cjs) · [Game and input harness](../../../../tools/combat-weapon-match.cjs)
