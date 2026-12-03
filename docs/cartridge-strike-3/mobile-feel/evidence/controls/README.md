# Mobile HUD and touch verification

The screenshots show Floor 5 in Solo with the Clean HUD, Low graphics and the same camera pose, seed and starting SMG. The controlled inventory contained one HE, one smoke and one flash grenade. Chromium ran on a Raspberry Pi with native Broadcom V3D graphics. Touch contacts and screen dimensions were emulated. Portrait used the game's “Continue in portrait” control.

| #85 MORE, 844 × 328 | #87 MORE, 844 × 328 |
| --- | --- |
| [![Previous MORE drawer](before/short-landscape-more.jpg)](before/short-landscape-more.jpg) | [![Compact map and three-action MORE drawer](after/short-landscape-more.jpg)](after/short-landscape-more.jpg) |

| View | #85 | #87 |
| --- | --- | --- |
| 844 × 328 gameplay | [Before](before/short-landscape-hud.jpg) | [After](after/short-landscape-hud.jpg) |
| 844 × 328 MORE | [Before](before/short-landscape-more.jpg) | [After](after/short-landscape-more.jpg) |
| 844 × 328 tactical map | [Before](before/short-landscape-map.jpg) | [After](after/short-landscape-map.jpg) |
| 390 × 844 gameplay | [Before](before/portrait-hud.jpg) | [After](after/portrait-hud.jpg) |
| 390 × 844 MORE | [Before](before/portrait-more.jpg) | [After](after/portrait-more.jpg) |
| 390 × 844 tactical map | [Before](before/portrait-map.jpg) | [After](after/portrait-map.jpg) |

The old drawer exposed eight actions. The new Solo drawer exposes BUY, MAP and STATS while the selected grenade and its stock remain visible during play. MAP expands the existing floor plan. “Sector K” identifies the current location on the compact map.

## Direct grenade use

| Three simultaneous touch contacts | Travel while holding SMOKE | Turn | Compact map canvas | Expanded map canvas |
| --- | ---: | ---: | ---: | ---: |
| [390 × 844](after/portrait-moving-look-grenade.jpg) | 0.817 m | 5.96° | 62 × 44 CSS px | 344 × 243 CSS px |
| [844 × 328](after/short-landscape-moving-look-grenade.jpg) | 1.010 m | 5.96° | 108 × 76 CSS px | 238 × 168 CSS px |

In both viewports the stick, look surface and grenade button kept three distinct pointer IDs. A held SMOKE, a FLASH press and release between two simulation ticks, and a held HE each created one new projectile. Each spent one unit of the selected type and returned to the starting SMG with its magazine intact. Empty input and early cancellation created zero projectiles. Cancelling an armed HE created one stationary drop with its original fuse deadline. The longest type and stock labels had 7.59 CSS px of space on either side. The entire “ENDLESS ACTION ∞” label fit inside its 85 px portrait slot. [#85 measurements](before/measurements.json) · [#87 gestures, inventory, map and inset measurements](after/measurements.json)

The portrait trajectory line reads “TRAJECTORY · SMOKE · 6.0 m” in full during the three-finger hold. Its panel ends at y = 574 CSS px. GREN. starts at y = 582 and TYPE at y = 588, leaving vertical gaps of 8 and 14 px respectively. [Held grenade and trajectory](after/portrait-moving-look-grenade.jpg)

## Saved controls and scope

A version-1 profile was imported through Pause → Options → Controls → Edit touch layout. Its Run anchor, size and opacity were preserved at x = 27%, 49 px and 0.7. The imported reload entry retained its 46 px size and 0.8 opacity. Enabling Sneak, Drop and Inspect exposed all three controls. Tapping Run and moving the stick produced a Rush weight of 0.799. Holding the same control while scoped displayed STEADY and reduced the breath gauge from 1.00 to 0.95. After releasing it the hold cleared. With the optional Drop setting off, the Classic bomb carrier could still tap DROP BOMB and keep the P12 equipped. [Optional controls](after/short-landscape-optional-controls.jpg) · [Held STEADY](after/short-landscape-scope-steady.jpg) · [Profile, bomb and safe-area measurements](after/measurements.json)

## Revision and reproduction

| Source | Playable revision | Build | Protocol |
| --- | --- | --- | --- |
| #85 baseline | `65596ae1f38c38c414d46aae42d735334f8bdbbe` | `355e232001abe84010f9c115101e592852c37aae394bc9a764c047cf0ebc8f84` | 24 |
| #87 candidate | `e591ac0ceafa96cff256f8fbfdbe6c8f462a545b` | `e1909f603acc4b4aaf3facabe4def1ecfb6917685a2ea9ca68b36d9cc7154407` | 25 |

The final candidate also passed 29 focused Node checks for touch ownership, saved profiles, installation controls, service-worker cache isolation and offline fallback. The safe-area checks used Chromium’s emulated display insets. No physical phone, installed mobile PWA or hardware gamepad was used for these captures.

The release-receipt checkout used to serve the baseline differs from the #85 production revision only in documentation. Both served builds identify themselves in the measurements. The candidate was a frozen checkout of the recorded revision.

The [browser driver](../../../../../tools/mobile-feel-browser.mjs) accepts a local FPS origin and output directory. With the game served at that origin, run the command below. Set `CS3_MOBILE_BASELINE=1` when serving #85. The test starts the game with a known camera and inventory, advances the existing Solo simulation at 60 Hz and sends touchscreen events through Chromium. It records game state, canvas dimensions and unedited screenshots.

```sh
flock /tmp/cs3-87-heavy.lock env FPS_TEST_ORIGIN=http://127.0.0.1:8765 \
  CHROMIUM_PATH=/usr/bin/chromium CS3_MOBILE_EVIDENCE=/tmp/mobile-hud \
  node tools/mobile-feel-browser.mjs
```
