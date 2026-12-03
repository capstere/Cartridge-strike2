# Issue #96 — lighter mobile gameplay HUD

**Merged and authorized for Pi publication:** PR #97 merged at `b010ddd6dd9c2d658db0dd4caea904c23da5c244`, with the exact reviewed tree and build `ee299eb2`, protocol 26. The independent follow-up review and 17 applicable final-head CI jobs passed. Jesper’s conditional publication instruction is now satisfied. **Activation remains pending:** follow the [release assignment](release-authorization.md), then record the production receipt. [Merge review](merge-review.json).

[Play the isolated preview](https://robots-thereby-appropriations-depends.trycloudflare.com/play/fps/) in **Play → Solo**. It runs `9836ae9cb867860f89dd2da2e69e564025e022f5`, build `ee299eb268f8894b1e8ec73fa595f9c234ed27c5811e924b33f5dd273600018c`, protocol 26, with its own authority, accounts, room settings and Cloudflare Tunnel. The temporary link lasts for the connector session. [Preview receipt](preview.json) · [Focused PR #97](https://github.com/capstere/Cartridge-strike2/pull/97)

| Actual game captures | Before | Preview |
| --- | --- | --- |
| Operations Office, Rush and a held zone | [Office before](evidence/office-before.webp) | [Office after](evidence/office-after.webp) |
| Darker Cargo Lift, critical health, AIM and ready UAV | [Lift before](evidence/lift-aim-before.webp) | [Lift after](evidence/lift-aim-after.webp) |
| Grenade preparation and active UAV | [Grenade before](evidence/grenade-before.webp) | [Grenade after](evidence/grenade-after.webp) |
| Short landscape with 25% larger HUD text | [Large text before](evidence/larger-text-before.webp) | [Large text after](evidence/larger-text-after.webp) |

At 844 × 390 CSS pixels the equivalent opaque area fell from **25.10% to 14.91%**. The held-zone panel went from 45 to 23.8 pixels high. The first locked bonus draws in 23.09 pixels and still has its original 44-pixel activation height when ready. The nine pictured actions retained their hit regions. The paired screenshots use identical Floor 5 scenes and timestamps. [Render settings, measurements and screenshots](evidence/README.md) · [Input measurements](input/receipt.json)

The independent reviewer reproduced a fresh WebKit tap that failed to activate a ready bonus, a grenade caption obscured by the bonus row and a kill feed obscured by TYPE and FIRE at the short viewport. All three corrections passed on this runtime. A new camera contact can begin over inactive bonus fields and retain ownership if a bonus becomes ready under the finger. A fresh tap can then activate that bonus. [Independent review and retests](review.json)

At the follow-up review’s public HTTP check, production still served #89. The original owner iPhone capture documents the earlier HUD. Physical iPhone/Android readability and touch feel remain unverified. Jesper has authorized publication after review; he has not reported a physical playtest of this implementation. [Production receipt for #89](../follow-up-89/production.json) · [Tracking issue](https://github.com/capstere/Cartridge-strike2/issues/96) · [Original assignment](CODEX_PROMPT.md)

## Owner feedback and approved direction

Jesper's feedback: every button has a function, but the iPhone gameplay view has become crowded again. Keep those functions and make the overlay lighter so more of the world remains visible. He approved the generated reference with **“Jag älskar den!”** and requested this as the next assignment.

### Before: the owner's physical iPhone capture

![Owner-supplied iPhone gameplay screenshot showing the current crowded HUD](reference/owner-iphone-gameplay.webp)

Original file preserved byte for byte: `IMG_8718.webp`, 1536 × 706. The owner identifies the device as an iPhone; model, browser, CSS viewport, selected HUD mode, saved touch profile and exact capture build are not established. This is actual device feedback, not a comprehensive physical-device test receipt.

### Approved visual reference: lighter presentation

![Owner-approved AI-generated concept with lighter controls, compact information and smaller bonus fields](reference/approved-hud-concept.png)

Original generated PNG preserved byte for byte, 1850 × 850. This is an **AI-generated HUD concept, not a screenshot of an implemented build**. Use its hierarchy, reduced panel coverage and approximate control placement as the visual direction. Preserve real game text, values, progress calculations and world rendering; do not copy reconstructed scene details, slight geometric differences or inaccurate decorative progress lengths. Do not stretch the canvas, change camera FOV or change the world to imitate the reference.

## First delivery: presentation with the existing controls

Improve the existing **mobile Clean** HUD. Record the actual baseline mode and layout first. Clean/Full already exist, touch styles are partly shared, and custom position/size/opacity settings already exist; respect their saved values and check Full for regressions.

| Area | Required change and retained meaning |
| --- | --- |
| Match header | Reduce height and heavy backing. Keep mode-relevant scores, time, alive counts and match identity readable. |
| Zone information | Use a shallow, compact presentation for location, control/contested/capture state, direction, distance, move timer and zone score. Keep changes noticeable. Match score and zone score are separate counters: the reference contains 81–11 and 140–16. |
| Touch actions | Keep existing action centres and effective hit regions initially. Reduce backing coverage and use consistent subtle outlines with legible labels/symbols and unmistakable held/selected/pressed states. Reduce background opacity rather than fading the whole label. |
| Joystick | Reduce the opaque base disk while retaining its movement range, thumb puck, active blue/gold feedback and Rush thresholds. Existing idle/active behaviour is not a new feature to invent. |
| Bonuses | Replace tall locked/spent cards with quiet, slender status fields. Preserve all three progress values and fixed activation locations. Ready and active states must be distinct, with direct activation when allowed and readable active time. |
| Weapon and ammunition | Visually align RELOAD, WEAPON and ammo with lighter backing, while keeping the existing separate actions and reachable targets. Keep the weapon identity, magazine and reserve values readable. |
| Health and armour | Retain strong readable values and meaningful bars with less panel coverage. Damage and critical-state feedback must remain legible. |
| Minimap and utilities | Keep the minimap visible and tactically readable; lighten its frame/location strip before considering any smaller map. Keep MORE, PAUSE and the killfeed readable with less backing. Preserve both existing map views and their access path. |

Do not add expensive full-screen blur, post-processing or a new HUD configuration system for this presentation change.

## Interaction contract

- Preserve all nine pictured controls: MORE, PAUSE, TYPE, direct grenade, AIM, JUMP, CROUCH, RELOAD and WEAPON. Keep every other enabled control available, including conditional FIRE in manual/weapon-specific configurations.
- Preserve simultaneous movement, camera drag and grenade preparation/release. Dragging AIM or the grenade continues to control the camera. Preserve grenade release versus cancel, aim hold/toggle behaviour and pause/resume cancellation; no ghost shots, throws or jumps.
- TYPE keeps its own action and existing availability rules. In Clean it is already conditional on multiple available grenade types. Long-press on the grenade is already preparation/cooking, so it cannot become a type selector.
- Keep JUMP and CROUCH separate and retain the published crouch-jump behaviour. Preserve manual reload and quick weapon switching.
- No combat action moves into MORE. No new swipes, long-press multiplexing or combined Weapon/ammo action in this first delivery. Those were optional later experiments, not part of the approved first pass.
- Keep hit regions non-overlapping and stable. A visually transparent control still receives input: it must not unexpectedly steal camera drags. Locked/spent bonus fields remain non-actionable; state changes must not introduce a new target under an already active pointer.
- Honour the actual CSS viewport, safe-area insets, Home indicator and saved custom touch profiles. Do not derive touch target size from the pixels of either reference image or shrink effective targets merely to match the concept.
- Preserve the existing same-tab/account/room navigation contract and the shared desktop behaviour.

## Verification and acceptance

Use relevant existing checks and the repository's applicable gates. Add targeted checks only for changed behaviour or a concrete regression risk. Capture actual rendered evidence from the final candidate and identify its commit, build and protocol.

- [x] Captured four matched before/after pairs. Camera, FOV, buffer scale, world and score inputs match within each pair. The unobstructed Office world matched pixel for pixel. [Frames and measurements](evidence/README.md)
- [x] Checked the bright office and darker lift, 844 × 390 and 667 × 320 CSS pixels, emulated landscape safe-area values, and 25% larger glyphs. [Render receipt](evidence/rendered.json)
- [x] Captured Rush, AIM, conditional FIRE, grenade preparation, ready and active bonuses and a contested zone. Match score 81–11, zone score 140–16 and locked progress 2/3, 2/5 and 2/8 came from the game. [Capture states](evidence/README.md)
- [x] Checked camera and movement with direct grenade preparation/release, cancellation, AIM dragging, crouch-jump, manual reload, weapon switching, bonus activation and pause/resume. Compared active hit-test routes across 89,232 sampled positions. [Input receipt](input/receipt.json)
- [x] Checked Clean, Full, saved custom controls and opacity, both minimap views and desktop play. [Input results](input/receipt.json) · [Full and desktop comparison](evidence/rendered.json)
- [x] Reviewed the final source and rendered candidate independently, corrected the reproduced findings and ran the repository checks. [Review receipt](review.json) · [Final PR checks](https://github.com/capstere/Cartridge-strike2/pull/97/checks)
- [x] Delivered one focused PR, an isolated playable preview, a public gameplay check and linked comparison images. [Public preview receipt](preview.json)
- [x] Updated the task and [handover](../../../HANDOVER.md) with the verified candidate and device limits.
- [x] Merge the independently reviewed candidate after all applicable final-head CI jobs pass. Merge: `b010ddd6`; reviewed head: `fdd3aa2d`.
- [ ] Complete the authorized Pi activation and publish its actual production receipt, preserving #89 as immediate rollback.
- [ ] Play the implementation on a physical iPhone to assess finger reach, glare, real insets and readability during play.

## Boundaries and delivery context

Development started at remote main `5ded87331f5f0caa01a519cf923eec4dcf8516d1`. The isolated candidate and production authority use separate ports, data and tunnels. Production serves #89 at `fd9c254d`, build `2c9cd768`, protocol 26, with #88 as its immediate recovery release. [Preview and production identities](preview.json)

The first pass covers HUD presentation and touch ownership. The original task defers outfit colours, bots, gameplay tuning and new gestures. Jesper’s later instruction authorizes production publication after a satisfactory review; that review has passed. The remaining release action is the [Pi activation and verification](release-authorization.md), with physical-device evidence still reported separately.

## Relevant implementation entry points

- [Mobile Clean appearance](../../../fps/hud.css), [touch layout](../../../fps/focus-hud.css) and [Clean/Full visibility](../../../src/fps/focus-hud.mjs).
- [Touch gestures](../../../src/fps/mobile-controls.mjs), [saved touch layout](../../../src/fps/mobile-layout.mjs) and [tactical actions](../../../src/fps/tactical-controls.mjs).
- [Bonuses](../../../src/fps/bonus-hud.mjs), [zone/combat HUD](../../../src/fps/combat-hud.mjs) and [main application](../../../src/fps/app.mjs).
