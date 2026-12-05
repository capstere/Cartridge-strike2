# Contextual USE and touch HUD preview

[Open the playable preview](https://cables-glory-criterion-circus.trycloudflare.com/play/fps/) · [Draft PR #101](https://github.com/capstere/Cartridge-strike2/pull/101) · [Five phone checks](../IPHONE_TEST.md)

| Environment | Git revision | Client and authority build | Protocol |
| --- | --- | --- | --- |
| #99 phone preview | `bb9408e6462bc4e142c80baa559e7f3fe0588d32` | `aef71ddef4e7b60e874b2a725cdec0233080c19edb77ec53747a8e381c245a1f` | 27 |
| #98 Pi production and comparison baseline | `a6bbb9e221e081625929794ac116c6c9d4ad71a4` | `a1a8f1be44f5c77e4d4c940685c2e646346e6f17141cccf5f948f29bcf7291d9` | 26 |

The candidate serves an original icon atlas, a visible right-hand attack button and contextual USE in both Clean and Full. New profiles start in manual mode. Choosing a knife through WEAPON changes the existing attack icon. The action remains available in empty space. A valid touch USE carries its original target across client and server ticks, including when a second player takes the intended pickup first. The optional target identifier accounts for the preview’s protocol change. The authority still checks the current action, team, phase and range. [Shared inputs and objective regressions](https://github.com/capstere/Cartridge-strike2/tree/bb9408e6462bc4e142c80baa559e7f3fe0588d32/server/test)

## Matched rendered evidence

[Four before/after scenes at original pixels](comparison.webp) · [Moving gameplay before](moving-before.mp4) · [Moving gameplay after](moving-after.mp4)

| Sharp game frame at 844 × 390 CSS pixels | Production | Preview |
| --- | --- | --- |
| Bright office, default firing preference | [Before](bright-before.webp) | [After](bright-after.webp) |
| White wall, depleted grenade | [Before](white-wall-before.webp) | [After](white-wall-after.webp) |
| Low health and ready UAV in Cargo Lift | [Before](dark-ready-before.webp) | [After](dark-ready-after.webp) |
| Manual FIRE pressed with a moving left stick | [Before](pressed-before.webp) | [After](pressed-after.webp) |
| Equipped knife, active UAV | [Before](knife-active-before.webp) | [After](knife-active-after.webp) |
| Full HUD with knife, active UAV and empty grenade | [Before](full-before.webp) | [After](full-after.webp) |

Both sets use the same Pi, Chromium GPU renderer, seed 99, Floor 5, Low graphics, render buffer, clock, camera and health/armor at each capture. The default FIRE preference is deliberately different in the first pair. All other stills use manual FIRE for both. The clips contain 48 rendered gameplay frames over 2.4 seconds of simulated play. Low-health feedback is part of the game scene. The Cargo Lift has dark foreground operators and floor beneath the controls. [Before measurements](before-render.json) · [After measurements](after-render.json)

The pixel probe compares the glyph ink with the same rendered frame with that ink suppressed. In the white-wall and Cargo Lift samples the P90 ratios for FIRE, crosshair, health, armor and ammo were **8.03 / 11.17 / 17.77 / 16.5 / 17.65** and **9.48 / 6.33 / 14.67 / 16.32 / 17.89** respectively. The bonus ring also shows earned fractions, a readiness label or remaining active seconds. [All samples and method](contrast.json)

## Interaction and layout checks

- The D04 automatic door opens normally in Solo and the online simulation. USE stays hidden in Clean and Full without a manual action. Two actual room clients exercised weapon pickup and Classic objectives. New fixed-step regressions cover 120 Hz short taps, 30 Hz catch-up and a second client taking the intended item before the authority ticks. [Door comparison](../evidence/use-door.json) · [Final door run](final-door.json) · [Final room observations](final-room-interactions.json)
- The same native FIRE touch could steer beyond its control and across GRENADE while the other finger moved. Release cleared ownership. An interrupted or cancelled gesture released the trigger. When USE, a bonus or grenade became available under an existing look finger, a new press was required. An intentional grenade drag released one grenade. With optional auto-fire, manual knife and automatic attacks respected normal cadence. [Touch captures](fresh-press.json) · [Hit regions and gesture tests](hit-targets.json) · [Two rendered clients in TDM and Classic](pi-online-fire-modes.json)
- Chromium 156.0.8078.79 exercised notch/Home-indicator insets and heights from 320 to 390 CSS pixels. Linux WebKit 26.6 exercised the same live viewport sizes and portrait/landscape transition with its actual zero hardware insets. The default FIRE measured 66.3 CSS pixels at 844 × 390 and 58 at 667 × 320. Both game sessions paused in portrait and then resumed in landscape. The instrumented Chromium rotation started with a captured FIRE finger. [Chromium](chromium-viewport.json) · [WebKit](webkit-viewport.json)
- The same v1 profile retained its positions, sizes, opacity and explicit auto-fire setting after reload and its supported import/export cycle. Reset took effect on Save. An opacity-only edit on v2 preserved the adaptive AIM and FIRE hit areas at both measured safe-area sizes, including after export/import. [v1 on production](before-saved-layout.json) · [Old and new profiles on the preview](after-saved-layout.json) · [Example export](../example-v1-layout.json)

The opt-in browser probes are in the [preview source tree](https://github.com/capstere/Cartridge-strike2/tree/bb9408e6462bc4e142c80baa559e7f3fe0588d32/tools). Serve each checkout from its root and run `icon-hud-browser.mjs` using `FPS_TEST_ORIGIN`, `CS3_HUD_OUTPUT`, `CS3_HUD_REVISION` and `CS3_HUD_BUILD` for that checkout. Capture the old game with `--baseline --film` and the preview with `--film`. The two output directories contain the paired glyph and surround PNGs used by [the pixel comparison](contrast.py).

## Public service and review

Two clients joined the public preview over HTTPS/WSS, moved, fired, reloaded and left. A returning preview-only account played Solo and navigated Family, Create and Join. Options and Back kept the same authoritative seat and socket. Leave returned to the signed-in main menu in the same tab. Guest touch play also selected the equipped knife through WEAPON, swung it and used a grenade. The public sprite and HUD bytes matched the staged release. [Network game](two-client.json) · [Navigation](navigation.json) · [Public touch](public-touch.json) · [Public client and authority identity](public-identity.json) · [Canonical #98 service during the phone preview](production-during-preview.json)

The pinned Pi build passed 34 focused source tests. [Focused test names](focused-tests.json)

GitHub completed 17 applicable checks and recorded 3 conditional skips on the preview head. The hosted two-browser gameplay job passed on an unchanged-head rerun after its first mobile Chromium lost touch emulation. The independent review covers the same final Git revision and build. [CI](ci.json) · [Independent review](independent-review.json) · [PR checks](https://github.com/capstere/Cartridge-strike2/pull/101/checks)

## Operating the phone preview

Open **Play → Solo → Start match** as Guest. For a second player, use **Play → With friends → Create room**, enter the preview server invite and share the new room invitation. Both devices use this preview origin. The owner has the private preview access file on the Pi.

The isolated authority listens on loopback port 33799 and uses its own SQLite database, family settings and invite. User services `cs3-night99-authority.service` and `cs3-night99-connector.service` are enabled. The quick-tunnel URL is valid while its connector retains the session. On the Pi, use `systemctl --user status cs3-night99-{authority,connector}.service`. If either is stopped, start the connector first, then the authority. After a connector restart, read `~/.local/state/cs3-night-preview-99/origin`, append `/play/fps/`, check the menu and update the phone link on PR #101 if the address changes.

All five physical iPhone checks await Jesper. Real Safari bars, the hardware notch/Home indicator, finger reach, aiming feel and perceived readability need that device. The issue and PR stay open for stage 3. Stage 4 begins after the owner’s report.
