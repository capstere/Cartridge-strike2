# Next assignment: lighter mobile gameplay HUD

**Priority: next Codex implementation task.** Tracking issue: **[#96](https://github.com/capstere/Cartridge-strike2/issues/96)**. Jesper approved the concept below on 3 December 2026 and asked for his iPhone screenshot and the reference to be placed next in the work queue. This takes priority over the proposed outfit colour pilot. The task is queued; the lighter HUD is not implemented or published by this planning update.

[Codex launch prompt](CODEX_PROMPT.md) · [Current handover](../../../HANDOVER.md) · [Reference provenance](reference-manifest.json)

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

- [ ] Before/after captures use a matched scene and viewport; compare at the same displayed size. Show less opaque HUD coverage without reducing essential information or effective touch targets.
- [ ] Normal play and a darker scene both keep labels, scores, health/ammo and minimap readable. Check text scaling/overflow, actual landscape safe areas and a second supported viewport.
- [ ] Include states for active AIM, conditional FIRE, grenade preparation, a ready bonus, an active bonus and an occupied/contested zone. Retain each independent score and accurate bonus progress.
- [ ] Verify move + camera + grenade together, AIM dragging, crouch-jump, manual reload, weapon switching, bonus activation, cancel/pause and return. Verify no new pointer overlap or camera dead areas.
- [ ] Check Clean, Full, a saved custom layout, both minimap views and a desktop smoke test. Preserve all enabled actions and saved preferences.
- [ ] Run the applicable CI/review gates on the final candidate. An independent reviewer checks the source and final rendered evidence, including contrast and interaction boundaries.
- [ ] Deliver one focused implementation PR, an isolated playable preview and concise before/after evidence. Distinguish automated/emulated checks from physical iPhone testing. Use the real iPhone for final feel/readability when available; record any remaining hardware limitation honestly.
- [ ] Update this checklist and the handover with actual results. Do not mark implementation, physical-device acceptance or production activation complete based on the concept image or planning commit.

## Boundaries and delivery context

Start from current remote `main` in a focused branch/worktree and preserve concurrent work. The planning baseline was `44a3faa821fce542b1c6ca81d60b71a2f6fed351`; the last documented Pi release is #89 at `fd9c254da32a5a70ddb41cd178783083ba8278c6`, build `2c9cd768`, protocol 26. Recheck these when implementation begins.

This assignment does not include outfit/palette or character-model work, bot pathfinding, gameplay tuning, a new gesture system or a general menu redesign. The immediate deliverable is the reviewed playable HUD candidate. This request to queue the approved visual direction is not a record of production activation; use the current release authorization and existing recovery procedure for any later deployment.

## Relevant implementation entry points

- [Touch presentation](../../../fps/focus-hud.css) and [Clean/Full visibility](../../../src/fps/focus-hud.mjs).
- [Touch gestures](../../../src/fps/mobile-controls.mjs), [saved touch layout](../../../src/fps/mobile-layout.mjs) and [tactical actions](../../../src/fps/tactical-controls.mjs).
- [Bonuses](../../../src/fps/bonus-hud.mjs), [zone/combat HUD](../../../src/fps/combat-hud.mjs) and [main application](../../../src/fps/app.mjs).

Source pointers identify the current architecture; inspect the current implementation before selecting the smallest coherent change.
